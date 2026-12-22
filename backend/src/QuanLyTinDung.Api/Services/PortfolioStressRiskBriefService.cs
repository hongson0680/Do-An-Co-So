using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Serialization;
using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Api.Services;

public interface IPortfolioStressRiskBriefService
{
    Task<PortfolioStressRiskBriefResult> GenerateAsync(
        PortfolioStressResult stressResult,
        CancellationToken cancellationToken = default);
}

/// <summary>
/// Gemini chỉ viết bản tóm tắt quản trị từ kết quả stress test đã được backend tính.
/// Không dùng Gemini để tính lại chỉ số, thay đổi kết quả hoặc ghi dữ liệu nghiệp vụ.
/// </summary>
public sealed class PortfolioStressRiskBriefService : IPortfolioStressRiskBriefService
{
    private readonly ICreditExplanationProvider _explanationProvider;
    private readonly IAiGovernanceTelemetry? _telemetry;
    private readonly ILogger<PortfolioStressRiskBriefService> _logger;

    public PortfolioStressRiskBriefService(
        ICreditExplanationProvider explanationProvider,
        ILogger<PortfolioStressRiskBriefService> logger,
        IAiGovernanceTelemetry? telemetry = null)
    {
        _explanationProvider = explanationProvider;
        _logger = logger;
        _telemetry = telemetry;
    }

    public async Task<PortfolioStressRiskBriefResult> GenerateAsync(
        PortfolioStressResult stressResult,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(stressResult);
        var stopwatch = Stopwatch.StartNew();
        var fallback = BuildFallback(stressResult);

        if (!_explanationProvider.IsConfigured)
        {
            _telemetry?.RecordFallback();
            return WithMetadata(fallback, stopwatch.ElapsedMilliseconds, "Gemini không được cấu hình.");
        }

        try
        {
            _telemetry?.RecordGeminiRequest();
            var response = await _explanationProvider.ExplainAsync(BuildPrompt(stressResult), cancellationToken);
            var parsed = ParseResponse(response, stressResult);
            if (parsed == null)
            {
                _telemetry?.RecordGeminiFailure(stopwatch.ElapsedMilliseconds, false, true);
                _telemetry?.RecordFallback();
                return WithMetadata(fallback, stopwatch.ElapsedMilliseconds, "Gemini trả về phản hồi không hợp lệ.");
            }

            _telemetry?.RecordGeminiSuccess(stopwatch.ElapsedMilliseconds);
            return WithMetadata(parsed, stopwatch.ElapsedMilliseconds, null);
        }
        catch (Exception ex)
        {
            _logger.LogWarning("Portfolio stress risk brief provider unavailable ({Reason}); using deterministic fallback", ex.GetType().Name);
            var isTimeout = ex is TimeoutException or OperationCanceledException;
            _telemetry?.RecordGeminiFailure(stopwatch.ElapsedMilliseconds, isTimeout, false);
            _telemetry?.RecordFallback();
            return WithMetadata(fallback, stopwatch.ElapsedMilliseconds, GeminiFailureReason.From(ex));
        }
    }

    private static PortfolioStressRiskBriefResult WithMetadata(
        PortfolioStressRiskBriefResult result,
        long elapsedMs,
        string? fallbackReason)
    {
        result.Metadata.ProcessingTimeMs = elapsedMs;
        result.Metadata.FallbackUsed = fallbackReason != null;
        result.Metadata.FallbackReason = fallbackReason;
        return result;
    }

    private static string BuildPrompt(PortfolioStressResult result)
    {
        var payload = new
        {
            task = "Viết bản tóm tắt quản trị rủi ro danh mục từ kết quả stress test đã kiểm chứng.",
            rules = new[]
            {
                "Chỉ sử dụng các số liệu trong payload.",
                "Không tự tính lại hoặc thay đổi số liệu.",
                "Không gọi đây là xác suất vỡ nợ hay dự báo chắc chắn.",
                "Không đề xuất tự động sửa hồ sơ hoặc thay đổi chính sách.",
                "Nêu rõ đây là phân tích độ nhạy và cần con người rà soát."
            },
            scenario = new
            {
                type = result.KichBan,
                name = result.TenKichBan,
                percent = result.MucDoPhanTram
            },
            aggregates = new
            {
                analyzed_loans = result.TongHoSoPhanTich,
                complete_data_loans = result.SoHoSoDuDuLieu,
                affected_loans = result.SoHoSoBiAnhHuong,
                analyzed_outstanding = result.TongDuNoPhanTich,
                affected_outstanding = result.TongDuNoBiAnhHuong,
                dti_before = result.DtiTrungBinhTruoc,
                dti_after = result.DtiTrungBinhSau,
                ltv_before = result.LtvTrungBinhTruoc,
                ltv_after = result.LtvTrungBinhSau
            },
            affected_branches = result.TheoChiNhanh.Select(branch => new
            {
                branch = branch.ChiNhanh,
                affected_loans = branch.SoHoSoBiAnhHuong,
                affected_outstanding = branch.DuNoBiAnhHuong
            }),
            affected_loan_samples = result.HoSoBiAnhHuong.Take(10).Select(loan => new
            {
                reference = loan.MaHoSoHienThi,
                branch = loan.ChiNhanh,
                metric = loan.ChiSo,
                before = loan.GiaTriTruoc,
                after = loan.GiaTriSau,
                severity = loan.MucDo,
                reason = loan.LyDo
            }),
            output_schema = new
            {
                summary = "string",
                priorities = "array of short strings",
                branch_insights = "array of { branch, insight, severity }",
                management_questions = "array of short strings"
            }
        };

        return "Bạn là chuyên gia quản trị rủi ro tín dụng. Trả về đúng một JSON object, không markdown.\n\n"
            + JsonSerializer.Serialize(payload);
    }

    private static PortfolioStressRiskBriefResult? ParseResponse(string response, PortfolioStressResult stressResult)
    {
        var json = ExtractJsonObject(response);
        if (string.IsNullOrWhiteSpace(json)) return null;

        try
        {
            var model = JsonSerializer.Deserialize<ModelOutput>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });
            if (model == null || string.IsNullOrWhiteSpace(model.Summary)) return null;

            return new PortfolioStressRiskBriefResult
            {
                KichBan = stressResult.KichBan,
                TenKichBan = stressResult.TenKichBan,
                MucDoPhanTram = stressResult.MucDoPhanTram,
                NguonPhanTich = "GEMINI_HYBRID",
                AiEnabled = true,
                TomTat = model.Summary.Trim(),
                UuTienRasoat = model.Priorities?.Where(x => !string.IsNullOrWhiteSpace(x)).Take(5).ToList() ?? new(),
                ChiNhanhCanChuY = (model.BranchInsights ?? model.BranchInsightsCamelCase)?.Where(x => !string.IsNullOrWhiteSpace(x.Branch))
                    .Take(5)
                    .Select(x => new PortfolioStressRiskBriefBranch
                    {
                        ChiNhanh = x.Branch.Trim(),
                        NhanDinh = x.Insight?.Trim() ?? string.Empty,
                        MucDo = x.Severity?.Trim() ?? "CAN_XEM_XET"
                    }).ToList() ?? new(),
                CauHoiQuanTri = (model.ManagementQuestions ?? model.ManagementQuestionsCamelCase)?.Where(x => !string.IsNullOrWhiteSpace(x)).Take(5).ToList() ?? new(),
                Metadata = new CreditAnalysisMetadata
                {
                    Source = "GEMINI_HYBRID",
                    Provider = "GEMINI",
                    ModelVersion = "gemini-3.5-flash-lite",
                    RuleVersion = "portfolio-stress-testing-v1",
                    PromptVersion = "portfolio-risk-brief-v1",
                    IsReadOnly = true,
                    RequiresHumanReview = true,
                    Limitations = new()
                    {
                        "Gemini chỉ diễn giải kết quả stress test do backend tính.",
                        "Đây là phân tích độ nhạy, không phải dự báo xác suất vỡ nợ."
                    }
                }
            };
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static string? ExtractJsonObject(string response)
    {
        if (string.IsNullOrWhiteSpace(response)) return null;

        var text = response.Trim();
        var fencedStart = text.IndexOf("```", StringComparison.Ordinal);
        if (fencedStart >= 0)
        {
            var contentStart = text.IndexOf('{', fencedStart);
            var fencedEnd = text.IndexOf("```", contentStart >= 0 ? contentStart : fencedStart + 3, StringComparison.Ordinal);
            if (contentStart >= 0 && fencedEnd > contentStart)
                text = text[contentStart..fencedEnd].Trim();
        }

        var start = text.IndexOf('{');
        if (start < 0) return null;

        var depth = 0;
        var inString = false;
        var escaped = false;
        for (var index = start; index < text.Length; index++)
        {
            var character = text[index];
            if (inString)
            {
                if (escaped) escaped = false;
                else if (character == '\\') escaped = true;
                else if (character == '"') inString = false;
                continue;
            }

            if (character == '"')
            {
                inString = true;
                continue;
            }

            if (character == '{') depth++;
            else if (character == '}' && --depth == 0)
                return text[start..(index + 1)].Trim();
        }

        return null;
    }

    private static PortfolioStressRiskBriefResult BuildFallback(PortfolioStressResult result)
    {
        var affectedShare = result.TongDuNoPhanTich <= 0
            ? 0m
            : Math.Round(result.TongDuNoBiAnhHuong / result.TongDuNoPhanTich * 100m, 1);
        var topBranch = result.TheoChiNhanh.FirstOrDefault();
        var summary = result.SoHoSoBiAnhHuong == 0
            ? $"Kịch bản {result.TenKichBan.ToLowerInvariant()} {result.MucDoPhanTram:0.#}% chưa ghi nhận hồ sơ vượt ngưỡng trong {result.SoHoSoDuDuLieu} hồ sơ đủ dữ liệu."
            : $"Kịch bản {result.TenKichBan.ToLowerInvariant()} {result.MucDoPhanTram:0.#}% ảnh hưởng {result.SoHoSoBiAnhHuong} hồ sơ, tương đương {affectedShare:0.#}% dư nợ trong phạm vi phân tích. Cần cán bộ rà soát các hồ sơ bị ảnh hưởng trước khi sử dụng kết quả cho quản trị.";

        var priorities = new List<string>();
        if (topBranch != null)
            priorities.Add($"Ưu tiên rà soát chi nhánh {topBranch.ChiNhanh} với {topBranch.SoHoSoBiAnhHuong} hồ sơ và dư nợ ảnh hưởng {topBranch.DuNoBiAnhHuong:N0}.");
        if (result.SoHoSoDuDuLieu < result.TongHoSoPhanTich)
            priorities.Add($"Bổ sung dữ liệu cho {result.TongHoSoPhanTich - result.SoHoSoDuDuLieu} hồ sơ chưa đủ điều kiện phân tích.");
        priorities.Add("Đối chiếu các hồ sơ bị ảnh hưởng với bằng chứng thẩm định và tài sản bảo đảm.");

        return new PortfolioStressRiskBriefResult
        {
            KichBan = result.KichBan,
            TenKichBan = result.TenKichBan,
            MucDoPhanTram = result.MucDoPhanTram,
            NguonPhanTich = "RULE_ENGINE_FALLBACK",
            AiEnabled = false,
            TomTat = summary,
            UuTienRasoat = priorities,
            ChiNhanhCanChuY = result.TheoChiNhanh.Take(5).Select(branch => new PortfolioStressRiskBriefBranch
            {
                ChiNhanh = branch.ChiNhanh,
                NhanDinh = $"{branch.SoHoSoBiAnhHuong} hồ sơ, dư nợ ảnh hưởng {branch.DuNoBiAnhHuong:N0}.",
                MucDo = "CAN_XEM_XET"
            }).ToList(),
            CauHoiQuanTri = new()
            {
                "Những hồ sơ nào cần rà soát bằng chứng trước tiên?",
                "Dữ liệu nào còn thiếu để kết luận đầy đủ hơn?",
                "Kết quả stress test có cần được đưa vào cuộc họp quản trị rủi ro không?"
            },
            Metadata = new CreditAnalysisMetadata
            {
                Source = "RULE_ENGINE_FALLBACK",
                Provider = "INTERNAL",
                ModelVersion = "portfolio-stress-testing-v1",
                RuleVersion = "portfolio-stress-testing-v1",
                PromptVersion = "portfolio-risk-brief-v1",
                IsReadOnly = true,
                RequiresHumanReview = true,
                Limitations = new()
                {
                    "Gemini không khả dụng; bản tóm tắt được tạo từ kết quả nội bộ.",
                    "Đây là phân tích độ nhạy, không phải dự báo xác suất vỡ nợ."
                }
            }
        };
    }

    private sealed class ModelOutput
    {
        public string Summary { get; set; } = string.Empty;
        public List<string>? Priorities { get; set; }
        [JsonPropertyName("branch_insights")]
        public List<BranchInsight>? BranchInsights { get; set; }
        [JsonPropertyName("branchInsights")]
        public List<BranchInsight>? BranchInsightsCamelCase { get; set; }
        [JsonPropertyName("management_questions")]
        public List<string>? ManagementQuestions { get; set; }
        [JsonPropertyName("managementQuestions")]
        public List<string>? ManagementQuestionsCamelCase { get; set; }
    }

    private sealed class BranchInsight
    {
        [JsonPropertyName("branch")]
        public string Branch { get; set; } = string.Empty;
        [JsonPropertyName("insight")]
        public string? Insight { get; set; }
        [JsonPropertyName("severity")]
        public string? Severity { get; set; }
    }
}
