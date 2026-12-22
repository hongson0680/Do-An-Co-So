using Microsoft.Extensions.Logging.Abstractions;
using QuanLyTinDung.Api.Services;
using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Tests;

public sealed class PortfolioStressRiskBriefTests
{
    [Fact]
    public async Task DisabledProvider_ReturnsReadOnlyDeterministicFallback()
    {
        var provider = new FakeExplanationProvider { IsConfiguredValue = false };
        var service = new PortfolioStressRiskBriefService(provider, NullLogger<PortfolioStressRiskBriefService>.Instance);

        var result = await service.GenerateAsync(CreateResult());

        Assert.Equal("RULE_ENGINE_FALLBACK", result.NguonPhanTich);
        Assert.False(result.AiEnabled);
        Assert.True(result.Metadata.IsReadOnly);
        Assert.True(result.Metadata.RequiresHumanReview);
        Assert.Contains("không được cấu hình", result.Metadata.FallbackReason, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(0, provider.CallCount);
    }

    [Fact]
    public async Task ValidProviderResponse_OnlyAddsExplanationAndPreservesScenarioMetadata()
    {
        var provider = new FakeExplanationProvider
        {
            IsConfiguredValue = true,
            Response = "{\"summary\":\"Danh mục cần ưu tiên rà soát.\",\"priorities\":[\"Rà soát nhóm DTI cao.\"],\"branch_insights\":[{\"branch\":\"Chi nhánh A\",\"insight\":\"Dư nợ chịu ảnh hưởng lớn.\",\"severity\":\"CAO\"}],\"management_questions\":[\"Có cần họp rà soát không?\"]}"
        };
        var service = new PortfolioStressRiskBriefService(provider, NullLogger<PortfolioStressRiskBriefService>.Instance);

        var result = await service.GenerateAsync(CreateResult());

        Assert.Equal("GEMINI_HYBRID", result.NguonPhanTich);
        Assert.True(result.AiEnabled);
        Assert.Equal("Danh mục cần ưu tiên rà soát.", result.TomTat);
        Assert.Equal("THU_NHAP_GIAM", result.KichBan);
        Assert.Equal(20m, result.MucDoPhanTram);
        Assert.True(result.Metadata.IsReadOnly);
        Assert.True(result.Metadata.RequiresHumanReview);
        Assert.Equal("gemini-3.5-flash-lite", result.Metadata.ModelVersion);
        Assert.Single(result.ChiNhanhCanChuY);
        Assert.Equal(1, provider.CallCount);
        Assert.NotNull(provider.LastPrompt);
        Assert.Contains("stress test", provider.LastPrompt!, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task MarkdownWrappedResponse_IsExtractedAndParsed()
    {
        var provider = new FakeExplanationProvider
        {
            IsConfiguredValue = true,
            Response = "Đây là báo cáo:\n```json\n{\"summary\":\"Tóm tắt có Markdown.\",\"priorities\":[],\"branchInsights\":[{\"branch\":\"Chi nhánh B\",\"insight\":\"Cần rà soát.\",\"severity\":\"TRUNG_BINH\"}],\"managementQuestions\":[]}\n```\n"
        };
        var service = new PortfolioStressRiskBriefService(provider, NullLogger<PortfolioStressRiskBriefService>.Instance);

        var result = await service.GenerateAsync(CreateResult());

        Assert.Equal("GEMINI_HYBRID", result.NguonPhanTich);
        Assert.Equal("Tóm tắt có Markdown.", result.TomTat);
        Assert.Single(result.ChiNhanhCanChuY);
        Assert.Equal("Chi nhánh B", result.ChiNhanhCanChuY[0].ChiNhanh);
    }

    [Fact]
    public async Task InvalidProviderResponse_ReturnsFallbackWithoutChangingStressScenario()
    {
        var provider = new FakeExplanationProvider { IsConfiguredValue = true, Response = "not-json" };
        var service = new PortfolioStressRiskBriefService(provider, NullLogger<PortfolioStressRiskBriefService>.Instance);

        var result = await service.GenerateAsync(CreateResult());

        Assert.Equal("RULE_ENGINE_FALLBACK", result.NguonPhanTich);
        Assert.False(result.AiEnabled);
        Assert.Equal("THU_NHAP_GIAM", result.KichBan);
        Assert.Equal(20m, result.MucDoPhanTram);
        Assert.Contains("không hợp lệ", result.Metadata.FallbackReason, StringComparison.OrdinalIgnoreCase);
    }

    private static PortfolioStressResult CreateResult() => new()
    {
        KichBan = "THU_NHAP_GIAM",
        TenKichBan = "Thu nhập giảm",
        MucDoPhanTram = 20m,
        TongHoSoPhanTich = 10,
        SoHoSoDuDuLieu = 8,
        SoHoSoBiAnhHuong = 2,
        TongDuNoPhanTich = 1_000_000_000m,
        TongDuNoBiAnhHuong = 250_000_000m,
        DtiTrungBinhTruoc = 0.35m,
        DtiTrungBinhSau = 0.48m,
        TheoChiNhanh = new()
        {
            new PortfolioStressBranch
            {
                ChiNhanh = "Chi nhánh A",
                SoHoSoBiAnhHuong = 2,
                DuNoBiAnhHuong = 250_000_000m
            }
        }
    };

    private sealed class FakeExplanationProvider : ICreditExplanationProvider
    {
        public bool IsConfiguredValue { get; init; }
        public string Response { get; init; } = string.Empty;
        public int CallCount { get; private set; }
        public string? LastPrompt { get; private set; }
        public bool IsConfigured => IsConfiguredValue;

        public Task<string> ExplainAsync(string prompt, CancellationToken cancellationToken = default)
        {
            CallCount++;
            LastPrompt = prompt;
            return Task.FromResult(Response);
        }
    }
}
