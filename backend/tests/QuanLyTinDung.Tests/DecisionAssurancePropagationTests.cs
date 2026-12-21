using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Api.Services;
using QuanLyTinDung.Application.DTOs;
using QuanLyTinDung.Application.Services;
using QuanLyTinDung.Domain.Entities;
using QuanLyTinDung.Infrastructure.Data;

namespace QuanLyTinDung.Tests;

public sealed class DecisionAssurancePropagationTests : IDisposable
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _configuration;
    private readonly ApprovalAdvisorService _advisor;
    private readonly ApprovalPolicyService _policy;
    private readonly CreditEvidenceContextService _evidenceContext;

    public DecisionAssurancePropagationTests()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"decision-assurance-propagation-{Guid.NewGuid():N}")
            .Options;

        _db = new AppDbContext(options);
        _configuration = new ConfigurationBuilder().Build();
        _advisor = new ApprovalAdvisorService();
        _policy = new ApprovalPolicyService(_configuration);
        _evidenceContext = new CreditEvidenceContextService(_db, _advisor, _policy);
        SeedLoan();
    }

    [Fact]
    public async Task Context_Copilot_AndIntegrityGate_ExposeTheSameDecisionAssurance()
    {
        var user = TestUser(Roles.ApproverL2, 1);
        var provider = new FakeExplanationProvider { IsConfiguredValue = false };
        var copilot = CreateCopilot(provider);
        var integrity = CreateIntegrityGate(provider);

        var context = await _evidenceContext.BuildAsync(user, 101);
        var copilotResult = await copilot.AnalyzeAsync(user, 101);
        var integrityResult = await integrity.AnalyzeAsync(user, 101);

        Assert.NotNull(context);
        Assert.NotNull(copilotResult);
        Assert.NotNull(integrityResult);
        AssertDecisionAssuranceEqual(context.DecisionAssurance, copilotResult.DecisionAssurance);
        AssertDecisionAssuranceEqual(context.DecisionAssurance, integrityResult.DecisionAssurance);
        Assert.Equal("RULE_ENGINE_FALLBACK", copilotResult.NguonPhanTich);
        Assert.Equal("RULE_ENGINE_FALLBACK", integrityResult.NguonPhanTich);
    }

    [Fact]
    public async Task MissingAppraisal_PropagatesTheSameNotReadyDecisionAcrossModules()
    {
        var user = TestUser(Roles.ApproverL2, 1);
        var provider = new FakeExplanationProvider { IsConfiguredValue = false };
        var copilot = CreateCopilot(provider);
        var integrity = CreateIntegrityGate(provider);

        var context = await _evidenceContext.BuildAsync(user, 101);
        var copilotResult = await copilot.AnalyzeAsync(user, 101);
        var integrityResult = await integrity.AnalyzeAsync(user, 101);

        Assert.NotNull(context);
        Assert.NotNull(copilotResult);
        Assert.NotNull(integrityResult);
        Assert.Equal("CHUA_DU_DU_LIEU", context.DecisionAssurance.TrangThai);
        Assert.False(context.DecisionAssurance.CoTheChotQuyetDinh);
        AssertDecisionAssuranceEqual(context.DecisionAssurance, copilotResult.DecisionAssurance);
        AssertDecisionAssuranceEqual(context.DecisionAssurance, integrityResult.DecisionAssurance);
        Assert.Contains(context.DecisionAssurance.KhoangTrongBangChung, gap =>
            gap.Contains("thẩm định", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task GeminiExplanation_CannotOverrideDecisionAssuranceInEitherModule()
    {
        var user = TestUser(Roles.ApproverL2, 1);
        var provider = new FakeExplanationProvider
        {
            IsConfiguredValue = true,
            Response = "{\"summary\":\"Gemini explanation\",\"strengths\":[],\"concerns\":[],\"actions\":[\"Rà soát hồ sơ gốc\"],\"evidence_gaps\":[],\"confidence_note\":\"review\",\"reviewer_note\":\"review\"}"
        };
        var copilot = CreateCopilot(provider);
        var integrity = CreateIntegrityGate(provider);

        var context = await _evidenceContext.BuildAsync(user, 101);
        var copilotResult = await copilot.AnalyzeAsync(user, 101);
        var integrityResult = await integrity.AnalyzeAsync(user, 101);

        Assert.NotNull(context);
        Assert.NotNull(copilotResult);
        Assert.NotNull(integrityResult);
        Assert.Equal("GEMINI_HYBRID", copilotResult.NguonPhanTich);
        Assert.Equal("GEMINI_HYBRID", integrityResult.NguonPhanTich);
        AssertDecisionAssuranceEqual(context.DecisionAssurance, copilotResult.DecisionAssurance);
        AssertDecisionAssuranceEqual(context.DecisionAssurance, integrityResult.DecisionAssurance);
        Assert.Equal("Gemini explanation", copilotResult.TomTat);
        Assert.Equal("Gemini explanation", integrityResult.TomTat);
    }

    [Fact]
    public async Task CreditOfficerOutsideBranch_CannotPropagateDecisionAssuranceOrReadEitherModule()
    {
        var user = TestUser(Roles.CreditOfficer, 2);
        var provider = new FakeExplanationProvider { IsConfiguredValue = false };
        var copilot = CreateCopilot(provider);
        var integrity = CreateIntegrityGate(provider);

        var context = await _evidenceContext.BuildAsync(user, 101);
        var copilotResult = await copilot.AnalyzeAsync(user, 101);
        var integrityResult = await integrity.AnalyzeAsync(user, 101);

        Assert.Null(context);
        Assert.Null(copilotResult);
        Assert.Null(integrityResult);
        Assert.Equal(0, provider.CallCount);
    }

    private CreditCopilotService CreateCopilot(ICreditExplanationProvider provider)
        => new(
            _db,
            _advisor,
            _policy,
            _configuration,
            NullLogger<CreditCopilotService>.Instance,
            new RiskScoringModelService(),
            provider,
            _evidenceContext);

    private CreditFileIntegrityService CreateIntegrityGate(ICreditExplanationProvider provider)
        => new(
            _evidenceContext,
            provider,
            NullLogger<CreditFileIntegrityService>.Instance);

    private void SeedLoan()
    {
        var branch = new ChiNhanh
        {
            MaChiNhanh = 1,
            MaChiNhanhHienThi = "CN01",
            TenChiNhanh = "Chi nhánh 1"
        };
        var role = new VaiTro
        {
            MaVaiTro = 1,
            MaVaiTroHienThi = Roles.CreditOfficer,
            TenVaiTro = "Cán bộ tín dụng"
        };
        var officer = new NguoiDung
        {
            MaNguoiDung = 11,
            TenDangNhap = "officer-1",
            HoTen = "Officer 1",
            MaVaiTro = 1,
            MaChiNhanh = 1,
            VaiTro = role,
            ChiNhanh = branch
        };
        var customer = new KhachHang
        {
            MaKhachHang = 1,
            HoTen = "Customer 1",
            SoGiayTo = "001",
            MucDoRuiRo = QuanLyTinDung.Domain.Enums.MucDoRuiRo.TrungBinh
        };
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
            YeuCauTsdb = false
        };
        var loan = new HoSoVay
        {
            MaHoSo = 101,
            MaHoSoHienThi = "HS-CN01",
            MaKhachHang = 1,
            MaSanPham = 301,
            MaCanBo = 11,
            SoTienDeNghi = 100_000_000,
            KyHanThang = 12,
            MucDich = "Test propagation",
            KhachHang = customer,
            CanBo = officer,
            SanPhamVay = product
        };

        _db.ChiNhanhs.Add(branch);
        _db.VaiTros.Add(role);
        _db.NguoiDungs.Add(officer);
        _db.KhachHangs.Add(customer);
        _db.SanPhamVays.Add(product);
        _db.HoSoVays.Add(loan);
        _db.SaveChanges();
    }

    private static ClaimsPrincipal TestUser(string role, long branchId) => new(
        new ClaimsIdentity(
            [
                new Claim(ClaimTypes.Role, role),
                new Claim("branch", branchId.ToString())
            ],
            "Test"));

    private static void AssertDecisionAssuranceEqual(
        DecisionAssuranceResult expected,
        DecisionAssuranceResult actual)
    {
        Assert.Equal(expected.TrangThai, actual.TrangThai);
        Assert.Equal(expected.Nhan, actual.Nhan);
        Assert.Equal(expected.MucDo, actual.MucDo);
        Assert.Equal(expected.CoTheChotQuyetDinh, actual.CoTheChotQuyetDinh);
        Assert.Equal(expected.CanEscalate, actual.CanEscalate);
        Assert.Equal(expected.ViPham, actual.ViPham);
        Assert.Equal(expected.KhoangTrongBangChung, actual.KhoangTrongBangChung);
        Assert.Equal(expected.CauHoiCanLamRo, actual.CauHoiCanLamRo);
    }

    public void Dispose() => _db.Dispose();

    private sealed class FakeExplanationProvider : ICreditExplanationProvider
    {
        public bool IsConfiguredValue { get; init; }
        public string Response { get; init; } = string.Empty;
        public int CallCount { get; private set; }

        public bool IsConfigured => IsConfiguredValue;

        public Task<string> ExplainAsync(string prompt, CancellationToken cancellationToken = default)
        {
            CallCount++;
            return Task.FromResult(Response);
        }
    }
}
