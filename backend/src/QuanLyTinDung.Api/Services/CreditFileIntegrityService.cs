using System.Diagnostics;
using System.Security.Claims;
using System.Text.Json;
using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Api.Services;

public interface ICreditFileIntegrityService
{
    Task<CreditFileIntegrityResult?> AnalyzeAsync(ClaimsPrincipal user, long hoSoId, CancellationToken cancellationToken = default);
}

/// <summary>
/// Read-only integrity gate. Rules decide deterministic metadata checks; Gemini only explains
/// the minimized, structured result and cannot modify a loan or document.
/// </summary>
public sealed class CreditFileIntegrityService : ICreditFileIntegrityService
{
    private static readonly string[] RequiredDocumentTypes = ["CCCD"];
    private readonly ICreditEvidenceContextService _evidenceContext;
    private readonly ICreditExplanationProvider _explanationProvider;
    private readonly ILogger<CreditFileIntegrityService> _logger;
    private readonly IAiGovernanceTelemetry? _telemetry;

    public CreditFileIntegrityService(
        ICreditEvidenceContextService evidenceContext,
        ICreditExplanationProvider explanationProvider,
        ILogger<CreditFileIntegrityService> logger,
        IAiGovernanceTelemetry? telemetry = null)
    {
        _evidenceContext = evidenceContext;
        _explanationProvider = explanationProvider;
        _logger = logger;
        _telemetry = telemetry;
    }

    public async Task<CreditFileIntegrityResult?> AnalyzeAsync(ClaimsPrincipal user, long hoSoId, CancellationToken cancellationToken = default)
    {
        var stopwatch = Stopwatch.StartNew();
        var evidence = await _evidenceContext.BuildAsync(user, hoSoId, cancellationToken: cancellationToken);
        if (evidence == null) return null;

        var documents = evidence.TaiLieu;

        var checks = new List<IntegrityCheck>();
        var issues = new List<IntegrityIssue>();
        var actions = new List<string>();

        var hasDocuments = documents.Count > 0;
        checks.Add(new IntegrityCheck
        {
            Ma = "DOCUMENT_PRESENCE",
            Nhan = "Có tài liệu liên kết",
            TrangThai = hasDocuments ? "PASS" : "FAIL",
            ChiTiet = hasDocuments ? $"Đã liên kết {documents.Count} tài liệu." : "Hồ sơ chưa có tài liệu tín dụng nào."
        });
        if (!hasDocuments)
        {
            issues.Add(new IntegrityIssue { Ma = "MISSING_DOCUMENTS", TieuDe = "Chưa có tài liệu hồ sơ", ChiTiet = "Chưa thể xác minh danh tính hoặc nguồn thu từ metadata tài liệu.", MucDo = "FAIL", HanhDong = "Bổ sung tài liệu bắt buộc trước khi chuyển bước." });
            actions.Add("Bổ sung ít nhất tài liệu định danh và kiểm tra lại hồ sơ.");
        }

        foreach (var type in RequiredDocumentTypes)
        {
            var matching = documents.Where(x => string.Equals(x.LoaiTaiLieu, type, StringComparison.OrdinalIgnoreCase)).ToList();
            var passed = matching.Any(x => x.TrangThaiXacMinh == "DA_XAC_MINH");
            checks.Add(new IntegrityCheck
            {
                Ma = $"REQUIRED_{type}",
                Nhan = type == "CCCD" ? "Tài liệu định danh" : $"Tài liệu {type}",
                TrangThai = passed ? "PASS" : matching.Count > 0 ? "WARN" : "FAIL",
                ChiTiet = passed ? "Đã có tài liệu định danh được xác minh." : matching.Count > 0 ? "Có tài liệu định danh nhưng chưa được xác minh." : "Thiếu tài liệu định danh."
            });
            if (!passed)
            {
                issues.Add(new IntegrityIssue { Ma = $"REQUIRED_{type}", TieuDe = "Thiếu xác minh tài liệu định danh", ChiTiet = matching.Count > 0 ? "Tài liệu đang chờ kiểm tra hoặc đã bị từ chối." : "Chưa có tài liệu CCCD/CMND liên kết.", MucDo = matching.Count > 0 ? "WARN" : "FAIL", HanhDong = "Kiểm tra trạng thái xác minh và đối chiếu bản gốc." });
                actions.Add("Kiểm tra và xác minh tài liệu định danh.");
            }
        }

        var invalidPaths = documents.Where(x => !x.CoDuongDanTapTin || string.IsNullOrWhiteSpace(x.TenTapTin)).ToList();
        checks.Add(new IntegrityCheck
        {
            Ma = "DOCUMENT_METADATA",
            Nhan = "Metadata tài liệu đầy đủ",
            TrangThai = invalidPaths.Count == 0 && hasDocuments ? "PASS" : "WARN",
            ChiTiet = invalidPaths.Count == 0 && hasDocuments ? "Tên tệp và đường dẫn đã có cho mọi tài liệu." : $"Có {invalidPaths.Count} tài liệu thiếu tên tệp hoặc đường dẫn."
        });
        foreach (var document in invalidPaths)
        {
            issues.Add(new IntegrityIssue { Ma = "INVALID_METADATA", TieuDe = $"Metadata tài liệu #{document.MaTaiLieu} chưa đầy đủ", ChiTiet = "Hệ thống chưa có nội dung tệp để đối chiếu an toàn.", MucDo = "WARN", HanhDong = "Bổ sung đường dẫn hoặc cập nhật metadata tài liệu." });
        }
        if (invalidPaths.Count > 0) actions.Add("Bổ sung metadata còn thiếu của tài liệu.");

        var duplicateTypes = documents.GroupBy(x => x.LoaiTaiLieu).Where(g => g.Count() > 1).ToList();
        checks.Add(new IntegrityCheck
        {
            Ma = "DOCUMENT_VERSIONS",
            Nhan = "Không có bản ghi tài liệu trùng bất thường",
            TrangThai = duplicateTypes.Count == 0 ? "PASS" : "WARN",
            ChiTiet = duplicateTypes.Count == 0 ? "Không phát hiện nhiều bản ghi cùng loại." : $"Có {duplicateTypes.Count} loại tài liệu có nhiều bản ghi, cần kiểm tra phiên bản."
        });
        if (duplicateTypes.Count > 0)
        {
            issues.Add(new IntegrityIssue { Ma = "DUPLICATE_DOCUMENT_TYPES", TieuDe = "Có nhiều bản ghi cùng loại tài liệu", ChiTiet = string.Join(", ", duplicateTypes.Select(x => x.Key)), MucDo = "WARN", HanhDong = "Đối chiếu phiên bản và giữ lại bản hợp lệ mới nhất." });
            actions.Add("Đối chiếu các phiên bản tài liệu trùng loại.");
        }

        var missingStructuredData = new List<string>();
        if (string.IsNullOrWhiteSpace(evidence.TenKhachHang)) missingStructuredData.Add("họ tên khách hàng");
        if (string.IsNullOrWhiteSpace(evidence.SoGiayTo)) missingStructuredData.Add("số giấy tờ");
        if (evidence.SoTienDeNghi <= 0) missingStructuredData.Add("số tiền đề nghị");
        if (evidence.KyHanThang <= 0) missingStructuredData.Add("kỳ hạn");
        checks.Add(new IntegrityCheck
        {
            Ma = "LOAN_FIELDS",
            Nhan = "Dữ liệu hồ sơ cơ bản đầy đủ",
            TrangThai = missingStructuredData.Count == 0 ? "PASS" : "FAIL",
            ChiTiet = missingStructuredData.Count == 0 ? "Các trường cốt lõi của hồ sơ đã có dữ liệu." : $"Thiếu: {string.Join(", ", missingStructuredData)}."
        });
        if (missingStructuredData.Count > 0)
        {
            issues.Add(new IntegrityIssue { Ma = "MISSING_LOAN_FIELDS", TieuDe = "Hồ sơ thiếu dữ liệu cốt lõi", ChiTiet = string.Join(", ", missingStructuredData), MucDo = "FAIL", HanhDong = "Bổ sung dữ liệu hồ sơ trước khi thẩm định." });
            actions.Add("Bổ sung các trường dữ liệu bắt buộc của hồ sơ vay.");
        }

        var failCount = checks.Count(x => x.TrangThai == "FAIL");
        var warnCount = checks.Count(x => x.TrangThai == "WARN");
        var score = Math.Clamp(100 - (failCount * 28) - (warnCount * 12), 0, 100);
        var result = new CreditFileIntegrityResult
        {
            MaHoSo = evidence.MaHoSo,
            MaHoSoHienThi = evidence.MaHoSoHienThi,
            TenKhachHang = string.IsNullOrWhiteSpace(evidence.TenKhachHang) ? "Chưa có tên khách hàng" : evidence.TenKhachHang,
            DiemSanSang = score,
            TrangThai = failCount > 0 ? "CAN_BO_SUNG" : warnCount > 0 ? "CAN_RASOAT" : "SAN_SANG_THAM_DINH",
            NguonPhanTich = "RULE_ENGINE_FALLBACK",
            GeminiEnabled = _explanationProvider.IsConfigured,
            Metadata = new CreditAnalysisMetadata
            {
                Source = "RULE_ENGINE_FALLBACK",
                Provider = "INTERNAL",
                ModelVersion = "approval-advisor-v1",
                RuleVersion = "approval-advisor-v1",
                PromptVersion = "credit-integrity-explanation-v1",
                IsReadOnly = true,
                RequiresHumanReview = true,
                FallbackUsed = true,
                FallbackReason = _explanationProvider.IsConfigured ? "Đang chờ Gemini diễn giải." : "Gemini không được cấu hình.",
                Limitations = new() { "Chỉ kiểm tra metadata và dữ liệu cấu trúc; chưa đọc nội dung tệp." }
            },
            DecisionAssurance = evidence.DecisionAssurance,
            TomTat = failCount > 0 ? "Hồ sơ chưa sẵn sàng để chuyển bước vì còn thiếu dữ liệu hoặc tài liệu cần xử lý." : warnCount > 0 ? "Hồ sơ có thể tiếp tục nhưng cần cán bộ rà soát các cảnh báo." : "Metadata hồ sơ và tài liệu đạt các kiểm tra cơ bản.",
            KiemTra = checks,
            VanDe = issues,
            HanhDongDeXuat = actions.Distinct().ToList(),
            TaiLieu = documents.Select(x => new IntegrityDocument { MaTaiLieu = x.MaTaiLieu, LoaiTaiLieu = x.LoaiTaiLieu, TenTapTin = x.TenTapTin, PhienBan = x.PhienBan, TrangThaiXacMinh = x.TrangThaiXacMinh, DuongDanHopLe = x.CoDuongDanTapTin }).ToList(),
            NguonDuLieu = evidence.NguonDuLieu.ToList(),
            GeneratedAt = DateTime.UtcNow
        };

        _telemetry?.RecordDecisionAssurance(!result.DecisionAssurance.CoTheChotQuyetDinh);
        if (!_explanationProvider.IsConfigured)
        {
            _telemetry?.RecordFallback();
            result.Metadata.ProcessingTimeMs = stopwatch.ElapsedMilliseconds;
            return result;
        }
        try
        {
            _telemetry?.RecordGeminiRequest();
            var response = await _explanationProvider.ExplainAsync(BuildPrompt(result), cancellationToken);
            var analyzed = ApplyGemini(result, response);
            analyzed.Metadata.ProcessingTimeMs = stopwatch.ElapsedMilliseconds;
            if (analyzed.NguonPhanTich == "GEMINI_HYBRID")
            {
                _telemetry?.RecordGeminiSuccess(stopwatch.ElapsedMilliseconds);
                analyzed.Metadata.Source = "GEMINI_HYBRID";
                analyzed.Metadata.Provider = "GEMINI";
                analyzed.Metadata.ModelVersion = "gemini-3.5-flash-lite";
                analyzed.Metadata.PromptVersion = "credit-integrity-explanation-v1";
                analyzed.Metadata.FallbackUsed = false;
                analyzed.Metadata.FallbackReason = null;
            }
            else
            {
                _telemetry?.RecordGeminiFailure(stopwatch.ElapsedMilliseconds, false, true);
                _telemetry?.RecordFallback();
                analyzed.Metadata.FallbackUsed = true;
                analyzed.Metadata.FallbackReason = "Gemini trả về phản hồi không hợp lệ.";
            }
            return analyzed;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Integrity Gate Gemini unavailable for loan {LoanId}; using deterministic result", hoSoId);
            _telemetry?.RecordGeminiFailure(stopwatch.ElapsedMilliseconds, ex is TimeoutException or OperationCanceledException, false);
            _telemetry?.RecordFallback();
            result.Metadata.ProcessingTimeMs = stopwatch.ElapsedMilliseconds;
            result.Metadata.FallbackUsed = true;
            result.Metadata.FallbackReason = GeminiFailureReason.From(ex);
            return result;
        }
    }

    private static string BuildPrompt(CreditFileIntegrityResult result)
    {
        var payload = new
        {
            instruction = "Giải thích báo cáo kiểm tra hồ sơ tín dụng. Không được tự suy đoán nội dung file, không thay đổi trạng thái, không phê duyệt/từ chối. Trả đúng JSON object.",
            report = new { result.MaHoSoHienThi, result.TenKhachHang, result.DiemSanSang, result.TrangThai, checks = result.KiemTra, issues = result.VanDe, actions = result.HanhDongDeXuat, documents = result.TaiLieu.Select(x => new { x.LoaiTaiLieu, x.TenTapTin, x.PhienBan, x.TrangThaiXacMinh }) },
            output_schema = new { summary = "string", actions = "array of short strings", reviewer_note = "string" }
        };
        return JsonSerializer.Serialize(payload);
    }

    private static CreditFileIntegrityResult ApplyGemini(CreditFileIntegrityResult result, string response)
    {
        var json = response.Trim();
        if (json.StartsWith("```") && json.EndsWith("```"))
        {
            var end = json.IndexOf('\n');
            json = end >= 0 ? json[(end + 1)..^3].Trim() : string.Empty;
        }
        try
        {
            var output = JsonSerializer.Deserialize<GeminiOutput>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
            if (output == null || string.IsNullOrWhiteSpace(output.Summary)) return result;
            result.NguonPhanTich = "GEMINI_HYBRID";
            result.TomTat = output.Summary;
            result.HanhDongDeXuat = (output.Actions ?? result.HanhDongDeXuat).Distinct().ToList();
            result.GeminiEnabled = true;
            return result;
        }
        catch (JsonException)
        {
            return result;
        }
    }

    private sealed class GeminiOutput
    {
        public string Summary { get; set; } = string.Empty;
        public List<string>? Actions { get; set; }
        public string? ReviewerNote { get; set; }
    }
}
