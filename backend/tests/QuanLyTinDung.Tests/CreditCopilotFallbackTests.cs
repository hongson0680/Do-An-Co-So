using System.Security.Claims;
using System.Security.Principal;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using QuanLyTinDung.Api.Services;
using QuanLyTinDung.Application.DTOs;
using QuanLyTinDung.Application.Services;
using QuanLyTinDung.Domain.Entities;
using QuanLyTinDung.Infrastructure.Data;

namespace QuanLyTinDung.Tests;

public sealed class CreditCopilotFallbackTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _configuration;

    public CreditCopilotFallbackTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"copilot-fallback-{Guid.NewGuid():N}")
            .Options;
        _db = new AppDbContext(options);
        _configuration = new ConfigurationBuilder().Build();
        SeedLoan();
    }

    [Fact]
    public async Task ProviderDisabled_ReturnsDeterministicFallbackWithoutCallingProvider()
    {
        var provider = new FakeExplanationProvider { IsConfiguredValue = false };
        var service = CreateService(provider);

        var result = await service.AnalyzeAsync(TestUser(), 101);

        Assert.NotNull(result);
        Assert.Equal("RULE_ENGINE_FALLBACK", result.NguonPhanTich);
        Assert.False(result.AiEnabled);
        Assert.Equal(0, provider.CallCount);
        Assert.Equal("TU_CHOI", result.KetLuanRule);
    }

    [Fact]
    public async Task ProviderFailure_ReturnsFallbackAndKeepsRuleVerdict()
    {
        var provider = new FakeExplanationProvider
        {
            IsConfiguredValue = true,
            ExceptionToThrow = new InvalidOperationException("provider unavailable")
        };
        var service = CreateService(provider);

        var result = await service.AnalyzeAsync(TestUser(), 101);

        Assert.NotNull(result);
        Assert.Equal("RULE_ENGINE_FALLBACK", result.NguonPhanTich);
        Assert.False(result.AiEnabled);
        Assert.Equal("TU_CHOI", result.KetLuanRule);
        Assert.Equal(1, provider.CallCount);
    }

    [Fact]
    public async Task EmptyProviderResponse_ReturnsFallback()
    {
        var provider = new FakeExplanationProvider { IsConfiguredValue = true, Response = "   " };
        var service = CreateService(provider);

        var result = await service.AnalyzeAsync(TestUser(), 101);

        Assert.NotNull(result);
        Assert.Equal("RULE_ENGINE_FALLBACK", result.NguonPhanTich);
        Assert.False(result.AiEnabled);
    }

    [Fact]
    public async Task InvalidJsonProviderResponse_ReturnsFallback()
    {
        var provider = new FakeExplanationProvider { IsConfiguredValue = true, Response = "not-json" };
        var service = CreateService(provider);

        var result = await service.AnalyzeAsync(TestUser(), 101);

        Assert.NotNull(result);
        Assert.Equal("RULE_ENGINE_FALLBACK", result.NguonPhanTich);
        Assert.False(result.AiEnabled);
    }

    [Fact]
    public async Task ValidProviderResponse_IsOnlyExplanationAndCannotChangeRuleVerdict()
    {
        var provider = new FakeExplanationProvider
        {
            IsConfiguredValue = true,
            Response = "{\"summary\":\"Gemini explanation\",\"strengths\":[],\"concerns\":[],\"actions\":[],\"evidence_gaps\":[],\"confidence_note\":\"review\"}"
        };
        var service = CreateService(provider);

        var result = await service.AnalyzeAsync(TestUser(), 101);

        Assert.NotNull(result);
        Assert.Equal("GEMINI_HYBRID", result.NguonPhanTich);
        Assert.True(result.AiEnabled);
        Assert.Equal("Gemini explanation", result.TomTat);
        Assert.Equal("TU_CHOI", result.KetLuanRule);
        Assert.True(result.CanNguoiDungXemXet);
    }

    private static ClaimsPrincipal TestUser() => new(
        new ClaimsIdentity(
            new[]
            {
                new Claim(ClaimTypes.Role, "APPROVER_L2"),
                new Claim("branch", "1")
            },
            "Test"));

    private CreditCopilotService CreateService(FakeExplanationProvider provider)
    {
        var advisor = new ApprovalAdvisorService();
        var policy = new ApprovalPolicyService(_configuration);
        var evidenceContext = new CreditEvidenceContextService(_db, advisor, policy);
        return new CreditCopilotService(
            _db,
            advisor,
            policy,
            _configuration,
            NullLogger<CreditCopilotService>.Instance,
            new RiskScoringModelService(),
            provider,
            evidenceContext);
    }

    private void SeedLoan()
    {
        var product = new SanPhamVay
        {
            MaSanPham = 301,
            MaSanPhamVay = "SP-TEST",
            TenSanPham = "Sản phẩm kiểm thử",
            TrangThai = "HOAT_DONG",
            HanMucToiThieu = 1,
            HanMucToiDa = 1_000_000_000,
            KyHanToiThieu = 1,
            KyHanToiDa = 120,
            LaiSuat = 0.12m,
            YeuCauTsdb = true
        };
        var customer = new KhachHang
        {
            MaKhachHang = 1,
            HoTen = "Khách hàng kiểm thử",
            SoGiayTo = "001",
            MucDoRuiRo = QuanLyTinDung.Domain.Enums.MucDoRuiRo.TrungBinh
        };
        _db.SanPhamVays.Add(product);
        _db.KhachHangs.Add(customer);
        _db.HoSoVays.Add(new HoSoVay
        {
            MaHoSo = 101,
            MaHoSoHienThi = "HS-TEST-101",
            MaKhachHang = customer.MaKhachHang,
            MaSanPham = product.MaSanPham,
            SoTienDeNghi = 200_000_000,
            KyHanThang = 24,
            MucDich = "Kiểm thử fallback",
            KhachHang = customer,
            SanPhamVay = product
        });
        _db.SaveChanges();
    }

    public void Dispose() => _db.Dispose();

    private sealed class FakeExplanationProvider : ICreditExplanationProvider
    {
        public bool IsConfiguredValue { get; init; }
        public string Response { get; init; } = string.Empty;
        public Exception? ExceptionToThrow { get; init; }
        public int CallCount { get; private set; }

        public bool IsConfigured => IsConfiguredValue;

        public Task<string> ExplainAsync(string prompt, CancellationToken cancellationToken = default)
        {
            CallCount++;
            if (ExceptionToThrow != null) throw ExceptionToThrow;
            return Task.FromResult(Response);
        }
    }
}
