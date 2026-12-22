using System.Diagnostics;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Api.Helpers;
using QuanLyTinDung.Application.DTOs;
using QuanLyTinDung.Application.Services;
using QuanLyTinDung.Infrastructure.Data;
using QuanLyTinDung.Domain.Entities;

namespace QuanLyTinDung.Api.Services;

public interface ICreditCopilotService
{
    Task<CreditCopilotResult?> AnalyzeAsync(ClaimsPrincipal user, long hoSoId, CancellationToken cancellationToken = default);
}

/// <summary>
/// Hybrid Copilot: rule engine là nguồn sự thật; Gemini chỉ diễn giải và đề xuất.
/// Service này chỉ đọc dữ liệu, không SaveChanges, không ghi audit và không tự ra quyết định.
/// </summary>
public sealed class CreditCopilotService : ICreditCopilotService
{
    private readonly AppDbContext _context;
    private readonly IApprovalAdvisorService _advisor;
    private readonly IApprovalPolicyService _approvalPolicy;
    private readonly IConfiguration _configuration;
    private readonly ILogger<CreditCopilotService> _logger;
    private readonly IRiskScoringModelService _riskModelService;
    private readonly ICreditExplanationProvider _explanationProvider;
    private readonly ICreditEvidenceContextService _evidenceContext;
    private readonly IAiGovernanceTelemetry? _telemetry;

    public CreditCopilotService(
        AppDbContext context,
        IApprovalAdvisorService advisor,
        IApprovalPolicyService approvalPolicy,
        IConfiguration configuration,
        ILogger<CreditCopilotService> logger,
        IRiskScoringModelService riskModelService,
        ICreditExplanationProvider explanationProvider,
        ICreditEvidenceContextService evidenceContext,
        IAiGovernanceTelemetry? telemetry = null)
    {
        _context = context;
        _advisor = advisor;
        _approvalPolicy = approvalPolicy;
        _configuration = configuration;
        _logger = logger;
        _riskModelService = riskModelService;
        _explanationProvider = explanationProvider;
        _evidenceContext = evidenceContext;
        _telemetry = telemetry;
    }

    public async Task<CreditCopilotResult?> AnalyzeAsync(ClaimsPrincipal user, long hoSoId, CancellationToken cancellationToken = default)
    {
        var stopwatch = Stopwatch.StartNew();
        var evidence = await _evidenceContext.BuildAsync(user, hoSoId, cancellationToken: cancellationToken);
        if (evidence == null) return null;
        var record = await BuildRecordAsync(evidence, cancellationToken);

        var training = await BuildTrainingRecordsAsync(user, cancellationToken);
        var trainingResult = _riskModelService.Train(training);
        record.RiskPrediction = trainingResult.Model == null
            ? new RiskModelPrediction
            {
                Available = false,
                TrainingSamples = trainingResult.TrainingSamples,
                PositiveSamples = trainingResult.PositiveSamples,
                NegativeSamples = trainingResult.NegativeSamples,
                TrainingAccuracy = trainingResult.Accuracy,
                Evaluation = trainingResult.Evaluation,
                Message = trainingResult.Message
            }
            : _riskModelService.Predict(trainingResult.Model, ToRiskRecord(record));

        var fallback = BuildFallback(record);
        _telemetry?.RecordDecisionAssurance(!record.RuleResult.DecisionAssurance.CoTheChotQuyetDinh);
        if (!IsAiConfigured())
        {
            _telemetry?.RecordFallback();
            return WithProcessingMetadata(fallback, stopwatch.ElapsedMilliseconds, "Gemini không được cấu hình.");
        }

        try
        {
            _telemetry?.RecordGeminiRequest();
            var response = await AskGeminiAsync(record, cancellationToken);
            var parsed = ParseModelResponse(response, record);
            if (parsed == null)
            {
                _telemetry?.RecordGeminiFailure(stopwatch.ElapsedMilliseconds, false, true);
                _telemetry?.RecordFallback();
                return WithProcessingMetadata(fallback, stopwatch.ElapsedMilliseconds, "Gemini trả về phản hồi không hợp lệ.");
            }
            _telemetry?.RecordGeminiSuccess(stopwatch.ElapsedMilliseconds);
            return WithProcessingMetadata(parsed, stopwatch.ElapsedMilliseconds, null);
        }
        catch (Exception ex)
        {
            // Không để lỗi/network/quota của Gemini làm gián đoạn nghiệp vụ.
            // Không ghi prompt, response hoặc API key vào log.
            _logger.LogWarning("Credit Copilot provider unavailable for loan {LoanId} ({Reason}); using deterministic fallback", hoSoId, ex.GetType().Name);
            var isTimeout = ex is TimeoutException or OperationCanceledException;
            _telemetry?.RecordGeminiFailure(stopwatch.ElapsedMilliseconds, isTimeout, false);
            _telemetry?.RecordFallback();
            return WithProcessingMetadata(fallback, stopwatch.ElapsedMilliseconds, GeminiFailureReason.From(ex));
        }
    }

    private bool IsAiConfigured()
    {
        return _explanationProvider.IsConfigured;
    }

    private static CreditCopilotResult WithProcessingMetadata(CreditCopilotResult result, long elapsedMs, string? fallbackReason)
    {
        result.Metadata.ProcessingTimeMs = elapsedMs;
        result.Metadata.FallbackUsed = fallbackReason != null;
        result.Metadata.FallbackReason = fallbackReason;
        return result;
    }

    private Task<CreditRecord> BuildRecordAsync(CreditEvidenceContext evidence, CancellationToken cancellationToken)
    {
        var appraisal = evidence.ThamDinh == null ? null : new ThamDinhTinDung
        {
            DiemRuiRo = evidence.ThamDinh.DiemRuiRo ?? 0m,
            TyLeNoThuNhap = evidence.ThamDinh.TyLeNoThuNhap ?? 0m,
            ThuNhapXacMinh = evidence.ThamDinh.ThuNhapXacMinh ?? 0m,
            ChiPhiHangThang = evidence.ThamDinh.ChiPhiHangThang ?? 0m,
            KhuyenNgh = evidence.ThamDinh.KhuyenNgh,
            NgayThamDinh = evidence.ThamDinh.NgayThamDinh ?? DateTime.MinValue
        };
        var input = evidence.RuleInput;
        var collateral = evidence.TaiSanBaoDam == null ? null : new TaiSanDamBao
        {
            GiaTriUocTinh = evidence.TaiSanBaoDam.GiaTriUocTinh ?? 0m,
            TyLeVayGiaTriTS = evidence.TaiSanBaoDam.TyLeVayGiaTriTS ?? 0m
        };
        return Task.FromResult(new CreditRecord
        {
            LoanId = evidence.MaHoSo,
            DisplayId = evidence.MaHoSoHienThi,
            Amount = evidence.SoTienDeNghi,
            TermMonths = evidence.KyHanThang,
            Purpose = evidence.MucDich,
            ProductName = evidence.TenSanPham,
            CustomerRisk = evidence.MucDoRuiRoKhachHang,
            Appraisal = appraisal,
            Collateral = collateral,
            Input = input,
            RuleResult = evidence.RuleResult
        });
    }

    private Task<string> AskGeminiAsync(CreditRecord record, CancellationToken cancellationToken)
    {
        var prompt = "Bạn là AI Credit Copilot trong hệ thống quản lý tín dụng. Chỉ giải thích dữ liệu được cung cấp; không tự phê duyệt, từ chối, sửa dữ liệu hoặc suy đoán số liệu thiếu. Kết luận nghiệp vụ phải bám theo rule_result. Trả về đúng một JSON object, không markdown.\\n\\n" + BuildPrompt(record);
        return _explanationProvider.ExplainAsync(prompt, cancellationToken);
    }

    private static string BuildPrompt(CreditRecord record)
    {
        var payload = new
        {
            loan = new
            {
                id = record.DisplayId,
                amount = record.Amount,
                term_months = record.TermMonths,
                purpose = record.Purpose,
                product = record.ProductName,
                customer_risk_level = record.CustomerRisk
            },
            verified_metrics = new
            {
                risk_score = record.Input.DiemRuiRo,
                dti = record.Input.TyLeNoThuNhap,
                verified_income = record.Input.ThuNhapXacMinh,
                monthly_cost = record.Input.ChiPhiHangThang,
                collateral_value = record.Input.GiaTriTaiSanBaoDam,
                ltv = record.Input.TyLeVayGiaTriTS,
                appraisal_completed = record.Input.DaThamDinh,
                collateral_available = record.Input.CoTaiSanBaoDam,
                insurance_valid = record.Input.BaoHiemConHieuLuc,
                waiting_days = record.Input.SoNgayCho
            },
            rule_result = new
            {
                verdict = record.RuleResult.KhangKhuyenDinh,
                confidence = record.RuleResult.DiemTinDong,
                summary = record.RuleResult.TomTat,
                checks = record.RuleResult.KiemTra.Select(c => new { c.Ma, c.Nhan, c.TrangThai, c.ChiTiet })
            },
            trained_risk_model = new
            {
                available = record.RiskPrediction.Available,
                probability_of_default = record.RiskPrediction.ProbabilityOfDefault,
                risk_score = record.RiskPrediction.DefaultRiskScore,
                risk_band = record.RiskPrediction.RiskBand,
                training_samples = record.RiskPrediction.TrainingSamples,
                training_accuracy = record.RiskPrediction.TrainingAccuracy,
                label_definition = record.RiskPrediction.TrainingLabelDefinition
            },
            output_schema = new
            {
                summary = "string",
                strengths = "array of { code, title, detail, severity }",
                concerns = "array of { code, title, detail, severity }",
                actions = "array of short strings",
                evidence_gaps = "array of short strings",
                confidence_note = "string"
            }
        };
        return JsonSerializer.Serialize(payload);
    }

    private static CreditCopilotResult? ParseModelResponse(string response, CreditRecord record)
    {
        var json = response.Trim();
        if (json.StartsWith("```") && json.EndsWith("```"))
        {
            var firstLineEnd = json.IndexOf('\n');
            json = firstLineEnd >= 0 ? json[(firstLineEnd + 1)..^3].Trim() : string.Empty;
        }

        try
        {
            var model = JsonSerializer.Deserialize<ModelOutput>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
            if (model == null || string.IsNullOrWhiteSpace(model.Summary)) return null;
            if (!TryNormalizeModelOutput(model, out var normalized)) return null;

            return new CreditCopilotResult
            {
                MaHoSoHienThi = record.DisplayId,
                NguonPhanTich = "GEMINI_HYBRID",
                AiEnabled = true,
                Metadata = new CreditAnalysisMetadata
                {
                    Source = "GEMINI_HYBRID",
                    Provider = "GEMINI",
                    ModelVersion = "gemini-3.5-flash-lite",
                    RuleVersion = "approval-advisor-v1",
                    PromptVersion = "credit-explanation-v1",
                    IsReadOnly = true,
                    RequiresHumanReview = true,
                    Limitations = new() { "Gemini chỉ diễn giải evidence packet đã được backend kiểm chứng." }
                },
                TomTat = normalized.Summary,
                KetLuanRule = record.RuleResult.KhangKhuyenDinh,
                DiemTinCay = record.RuleResult.DiemTinDong,
                CanNguoiDungXemXet = true,
                DecisionAssurance = record.RuleResult.DecisionAssurance,
                DiemTichCuc = normalized.Strengths,
                DiemCanLuuY = normalized.Concerns,
                HanhDongDeXuat = normalized.Actions,
                KhoangTrongDuLieu = normalized.EvidenceGaps.Count > 0 ? normalized.EvidenceGaps : MissingEvidence(record),
                NguonDuLieu = Sources(record),
                KiemTraQuyTac = record.RuleResult.KiemTra,
                MoHinhRuiRo = record.RiskPrediction,
                GeneratedAt = DateTime.UtcNow
            };
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static bool TryNormalizeModelOutput(ModelOutput model, out NormalizedModelOutput normalized)
    {
        normalized = new NormalizedModelOutput
        {
            Summary = model.Summary.Trim(),
            Strengths = NormalizeEvidence(model.Strengths),
            Concerns = NormalizeEvidence(model.Concerns),
            Actions = NormalizeStrings(model.Actions),
            EvidenceGaps = NormalizeStrings(model.EvidenceGaps)
        };

        return normalized.Summary.Length <= 2000
            && normalized.Strengths.Count <= 20
            && normalized.Concerns.Count <= 20
            && normalized.Actions.Count <= 20
            && normalized.EvidenceGaps.Count <= 20;
    }

    private static List<CreditCopilotEvidence> NormalizeEvidence(IEnumerable<CreditCopilotEvidence>? items)
        => (items ?? Enumerable.Empty<CreditCopilotEvidence>())
            .Where(x => !string.IsNullOrWhiteSpace(x.TieuDe) && !string.IsNullOrWhiteSpace(x.ChiTiet))
            .Take(20)
            .Select(x => new CreditCopilotEvidence
            {
                Ma = Trim(x.Ma, 80),
                TieuDe = Trim(x.TieuDe, 240),
                ChiTiet = Trim(x.ChiTiet, 600),
                MucDo = x.MucDo is "PASS" or "WARN" or "FAIL" ? x.MucDo : "WARN"
            })
            .ToList();

    private static List<string> NormalizeStrings(IEnumerable<string>? items)
        => (items ?? Enumerable.Empty<string>())
            .Where(x => !string.IsNullOrWhiteSpace(x))
            .Take(20)
            .Select(x => Trim(x, 400))
            .ToList();

    private static string Trim(string value, int maxLength)
        => value.Trim().Length <= maxLength ? value.Trim() : value.Trim()[..maxLength];

    private sealed class NormalizedModelOutput
    {
        public string Summary { get; init; } = string.Empty;
        public List<CreditCopilotEvidence> Strengths { get; init; } = new();
        public List<CreditCopilotEvidence> Concerns { get; init; } = new();
        public List<string> Actions { get; init; } = new();
        public List<string> EvidenceGaps { get; init; } = new();
    }

    private static CreditCopilotResult BuildFallback(CreditRecord record)
    {
        var strengths = record.RuleResult.KiemTra
            .Where(c => c.TrangThai == "PASS")
            .Select(c => new CreditCopilotEvidence { Ma = c.Ma, TieuDe = c.Nhan, ChiTiet = c.ChiTiet, MucDo = "PASS" })
            .ToList();
        var concerns = record.RuleResult.KiemTra
            .Where(c => c.TrangThai != "PASS")
            .Select(c => new CreditCopilotEvidence { Ma = c.Ma, TieuDe = c.Nhan, ChiTiet = c.ChiTiet, MucDo = c.TrangThai })
            .ToList();
        var actions = concerns.Count == 0
            ? new List<string> { "Đối chiếu hồ sơ gốc và thực hiện quy trình phê duyệt theo thẩm quyền." }
            : concerns.Select(c => c.TieuDe switch
            {
                var title when title.Contains("DTI", StringComparison.OrdinalIgnoreCase) => "Rà soát lại dòng tiền và khả năng trả nợ.",
                var title when title.Contains("LTV", StringComparison.OrdinalIgnoreCase) => "Rà soát giá trị tài sản hoặc giảm số tiền đề nghị.",
                var title when title.Contains("thẩm định", StringComparison.OrdinalIgnoreCase) => "Hoàn tất thẩm định trước khi ra quyết định.",
                _ => $"Xử lý điểm cần lưu ý: {c.TieuDe}."
            }).Distinct().ToList();

        return new CreditCopilotResult
        {
            MaHoSoHienThi = record.DisplayId,
            NguonPhanTich = "RULE_ENGINE_FALLBACK",
            AiEnabled = false,
            Metadata = new CreditAnalysisMetadata
            {
                Source = "RULE_ENGINE_FALLBACK",
                Provider = "INTERNAL",
                ModelVersion = "approval-advisor-v1",
                RuleVersion = "approval-advisor-v1",
                PromptVersion = "credit-explanation-v1",
                IsReadOnly = true,
                RequiresHumanReview = true,
                Limitations = new() { "Gemini không khả dụng; kết quả chỉ dùng kiểm tra deterministic nội bộ." }
            },
            TomTat = $"Phân tích theo rule engine: {record.RuleResult.TomTat}",
            KetLuanRule = record.RuleResult.KhangKhuyenDinh,
            DiemTinCay = record.RuleResult.DiemTinDong,
            CanNguoiDungXemXet = true,
            DecisionAssurance = record.RuleResult.DecisionAssurance,
            DiemTichCuc = strengths,
            DiemCanLuuY = concerns,
            HanhDongDeXuat = actions,
            KhoangTrongDuLieu = MissingEvidence(record),
            NguonDuLieu = Sources(record),
            KiemTraQuyTac = record.RuleResult.KiemTra,
            MoHinhRuiRo = record.RiskPrediction,
            GeneratedAt = DateTime.UtcNow
        };
    }

    private static List<string> MissingEvidence(CreditRecord record)
    {
        var missing = new List<string>();
        if (record.Appraisal == null) missing.Add("Chưa có kết quả thẩm định tín dụng.");
        if (!record.Input.DiemRuiRo.HasValue) missing.Add("Chưa có điểm rủi ro.");
        if (!record.Input.TyLeNoThuNhap.HasValue) missing.Add("Chưa có tỷ lệ nợ/thu nhập (DTI).");
        if (record.Input.YeuCauTaiSanBaoDam && record.Collateral == null) missing.Add("Sản phẩm yêu cầu tài sản bảo đảm nhưng chưa có dữ liệu tài sản.");
        if (record.Collateral != null && !record.Input.TyLeVayGiaTriTS.HasValue) missing.Add("Chưa có tỷ lệ LTV của tài sản bảo đảm.");
        return missing;
    }

    private static List<CreditCopilotSource> Sources(CreditRecord record) =>
    [
        new() { Loai = "HỒ_SƠ_VAY", MoTa = $"Hồ sơ {record.DisplayId}: số tiền, kỳ hạn, mục đích và sản phẩm vay." },
        new() { Loai = "THẨM_ĐỊNH", MoTa = record.Appraisal == null ? "Chưa có bản ghi thẩm định." : "Kết quả thẩm định mới nhất." },
        new() { Loai = "TÀI_SẢN_BẢO_ĐẢM", MoTa = record.Collateral == null ? "Chưa có tài sản bảo đảm." : "Tài sản bảo đảm mới nhất." },
        new() { Loai = "RULE_ENGINE", MoTa = "ApprovalAdvisorService với các ngưỡng DTI, LTV, điểm rủi ro và hạn mức phê duyệt." }
    ];

    private sealed class CreditRecord
    {
        public long LoanId { get; init; }
        public string DisplayId { get; init; } = string.Empty;
        public decimal Amount { get; init; }
        public int TermMonths { get; init; }
        public string Purpose { get; init; } = string.Empty;
        public string? ProductName { get; init; }
        public string? CustomerRisk { get; init; }
        public ThamDinhTinDung? Appraisal { get; init; }
        public TaiSanDamBao? Collateral { get; init; }
        public ApprovalAdvisorInput Input { get; init; } = new();
        public ApprovalAdvisorResult RuleResult { get; init; } = new();
        public RiskModelPrediction RiskPrediction { get; set; } = new();
    }

    private async Task<List<RiskTrainingRecord>> BuildTrainingRecordsAsync(ClaimsPrincipal user, CancellationToken cancellationToken)
    {
        var scopedLoanIds = _context.HoSoVays
            .ScopeToBranch(user)
            .Select(h => h.MaHoSo);
        var contracts = await _context.HopDongVays
            .AsNoTracking()
            .Where(c => scopedLoanIds.Contains(c.MaHoSo))
            .Include(c => c.HoSoVay)
            .ThenInclude(h => h!.KhachHang)
            .Include(c => c.HoSoVay)
            .ThenInclude(h => h!.SanPhamVay)
            .ToListAsync(cancellationToken);
        var appraisals = await _context.ThamDinhTinDungs
            .AsNoTracking()
            .ToDictionaryAsync(x => x.MaHoSo, cancellationToken);
        // Materialize before grouping so the same read-only path works with SQL
        // Server and the in-memory provider used by fallback tests.
        var collateralRows = await _context.TaiSanDamBaos
            .AsNoTracking()
            .ToListAsync(cancellationToken);
        var collateral = collateralRows
            .GroupBy(x => x.MaHoSo)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.MaTaiSan).First());

        return contracts.Select(contract =>
        {
            var loan = contract.HoSoVay;
            var appraisal = loan == null ? null : appraisals.GetValueOrDefault(loan.MaHoSo);
            var asset = loan == null ? null : collateral.GetValueOrDefault(loan.MaHoSo);
            return new RiskTrainingRecord
            {
                RiskScore = appraisal?.DiemRuiRo,
                Dti = appraisal?.TyLeNoThuNhap,
                Ltv = asset?.GiaTriUocTinh > 0 ? (loan!.SoTienDeNghi / asset.GiaTriUocTinh) : null,
                Amount = loan?.SoTienDeNghi ?? contract.TienGoc,
                TermMonths = loan?.KyHanThang ?? 0,
                HasCollateral = asset != null,
                CustomerRiskLevel = loan?.KhachHang?.MucDoRuiRo switch
                {
                    Domain.Enums.MucDoRuiRo.Cao => 2,
                    Domain.Enums.MucDoRuiRo.TrungBinh => 1,
                    _ => 0
                },
                IsDefault = contract.TrangThai is "QUA_HAN" or "QUA_HAN_30" or "QUA_HAN_60"
            };
        }).ToList();
    }

    private static RiskTrainingRecord ToRiskRecord(CreditRecord record) => new()
    {
        RiskScore = record.Input.DiemRuiRo,
        Dti = record.Input.TyLeNoThuNhap,
        Ltv = record.Input.GiaTriTaiSanBaoDam > 0 ? record.Input.SoTienDeNghi / record.Input.GiaTriTaiSanBaoDam : null,
        Amount = record.Amount,
        TermMonths = record.TermMonths,
        HasCollateral = record.Input.CoTaiSanBaoDam == true,
        CustomerRiskLevel = record.CustomerRisk switch
        {
            "Cao" => 2,
            "TrungBinh" => 1,
            _ => 0
        }
    };

    private sealed class ModelOutput
    {
        public string Summary { get; set; } = string.Empty;
        public List<CreditCopilotEvidence>? Strengths { get; set; }
        public List<CreditCopilotEvidence>? Concerns { get; set; }
        public List<string>? Actions { get; set; }
        public List<string>? EvidenceGaps { get; set; }
        public string? ConfidenceNote { get; set; }
    }
}
