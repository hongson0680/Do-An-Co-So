using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Application.DTOs;
using QuanLyTinDung.Application.Services;
using QuanLyTinDung.Infrastructure.Data;
using QuanLyTinDung.Domain.Entities;

namespace QuanLyTinDung.Api.Services;

public interface ICreditCopilotService
{
    Task<CreditCopilotResult?> AnalyzeAsync(long hoSoId, string role, CancellationToken cancellationToken = default);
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

    public CreditCopilotService(
        AppDbContext context,
        IApprovalAdvisorService advisor,
        IApprovalPolicyService approvalPolicy,
        IConfiguration configuration,
        ILogger<CreditCopilotService> logger,
        IRiskScoringModelService riskModelService,
        ICreditExplanationProvider explanationProvider)
    {
        _context = context;
        _advisor = advisor;
        _approvalPolicy = approvalPolicy;
        _configuration = configuration;
        _logger = logger;
        _riskModelService = riskModelService;
        _explanationProvider = explanationProvider;
    }

    public async Task<CreditCopilotResult?> AnalyzeAsync(long hoSoId, string role, CancellationToken cancellationToken = default)
    {
        var record = await BuildRecordAsync(hoSoId, role, cancellationToken);
        if (record == null) return null;

        var training = await BuildTrainingRecordsAsync(cancellationToken);
        var trainingResult = _riskModelService.Train(training);
        record.RiskPrediction = trainingResult.Model == null
            ? new RiskModelPrediction
            {
                Available = false,
                TrainingSamples = trainingResult.TrainingSamples,
                PositiveSamples = trainingResult.PositiveSamples,
                NegativeSamples = trainingResult.NegativeSamples,
                TrainingAccuracy = trainingResult.Accuracy,
                Message = trainingResult.Message
            }
            : _riskModelService.Predict(trainingResult.Model, ToRiskRecord(record));

        var fallback = BuildFallback(record);
        if (!IsAiConfigured()) return fallback;

        try
        {
            var response = await AskGeminiAsync(record, cancellationToken);
            var parsed = ParseModelResponse(response, record);
            return parsed ?? fallback;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Credit Copilot unavailable for loan {LoanId}; using deterministic fallback", hoSoId);
            return fallback;
        }
    }

    private bool IsAiConfigured()
    {
        return _explanationProvider.IsConfigured;
    }

    private async Task<CreditRecord?> BuildRecordAsync(long hoSoId, string role, CancellationToken cancellationToken)
    {
        var loan = await _context.HoSoVays
            .AsNoTracking()
            .Include(h => h.SanPhamVay)
            .Include(h => h.KhachHang)
            .FirstOrDefaultAsync(h => h.MaHoSo == hoSoId, cancellationToken);
        if (loan == null) return null;

        var appraisal = await _context.ThamDinhTinDungs
            .AsNoTracking()
            .Where(t => t.MaHoSo == hoSoId)
            .OrderByDescending(t => t.NgayThamDinh)
            .FirstOrDefaultAsync(cancellationToken);
        var collateral = await _context.TaiSanDamBaos
            .AsNoTracking()
            .Where(t => t.MaHoSo == hoSoId)
            .OrderByDescending(t => t.MaTaiSan)
            .FirstOrDefaultAsync(cancellationToken);

        var input = new ApprovalAdvisorInput
        {
            SoTienDeNghi = loan.SoTienDeNghi,
            KyHanThang = loan.KyHanThang,
            DaThamDinh = appraisal != null,
            DiemRuiRo = appraisal?.DiemRuiRo,
            TyLeNoThuNhap = appraisal?.TyLeNoThuNhap,
            ThuNhapXacMinh = appraisal?.ThuNhapXacMinh,
            ChiPhiHangThang = appraisal?.ChiPhiHangThang,
            KhuyenNgh = appraisal?.KhuyenNgh,
            CoTaiSanBaoDam = collateral != null,
            GiaTriTaiSanBaoDam = collateral?.GiaTriUocTinh,
            TyLeVayGiaTriTS = collateral?.TyLeVayGiaTriTS,
            BaoHiemConHieuLuc = collateral == null ? null : collateral.NgayHetHanBaoHiem == null || collateral.NgayHetHanBaoHiem >= DateTime.Now,
            YeuCauTaiSanBaoDam = loan.SanPhamVay?.YeuCauTsdb ?? false,
            HanMucToiDa = loan.SanPhamVay?.HanMucToiDa,
            KyHanToiThieu = loan.SanPhamVay?.KyHanToiThieu,
            KyHanToiDa = loan.SanPhamVay?.KyHanToiDa,
            LaiSuatSanPham = loan.SanPhamVay?.LaiSuat,
            MucDoRuiRoKhachHang = loan.KhachHang?.MucDoRuiRo.ToString(),
            HanMucPheDuyet = _approvalPolicy.GetLimit(role),
            SoNgayCho = Math.Max(0, (int)(DateTime.Now - loan.NgayTao).TotalDays)
        };

        return new CreditRecord
        {
            LoanId = loan.MaHoSo,
            DisplayId = loan.MaHoSoHienThi,
            Amount = loan.SoTienDeNghi,
            TermMonths = loan.KyHanThang,
            Purpose = loan.MucDich,
            ProductName = loan.SanPhamVay?.TenSanPham,
            CustomerRisk = loan.KhachHang?.MucDoRuiRo.ToString(),
            Appraisal = appraisal,
            Collateral = collateral,
            Input = input,
            RuleResult = _advisor.Advise(input)
        };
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
            return new CreditCopilotResult
            {
                MaHoSoHienThi = record.DisplayId,
                NguonPhanTich = "GEMINI_HYBRID",
                AiEnabled = true,
                TomTat = model.Summary,
                KetLuanRule = record.RuleResult.KhangKhuyenDinh,
                DiemTinCay = record.RuleResult.DiemTinDong,
                CanNguoiDungXemXet = true,
                DiemTichCuc = model.Strengths ?? new(),
                DiemCanLuuY = model.Concerns ?? new(),
                HanhDongDeXuat = model.Actions ?? new(),
                KhoangTrongDuLieu = model.EvidenceGaps ?? MissingEvidence(record),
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
            TomTat = $"Phân tích theo rule engine: {record.RuleResult.TomTat}",
            KetLuanRule = record.RuleResult.KhangKhuyenDinh,
            DiemTinCay = record.RuleResult.DiemTinDong,
            CanNguoiDungXemXet = true,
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

    private async Task<List<RiskTrainingRecord>> BuildTrainingRecordsAsync(CancellationToken cancellationToken)
    {
        var contracts = await _context.HopDongVays
            .AsNoTracking()
            .Include(c => c.HoSoVay)
            .ThenInclude(h => h!.KhachHang)
            .Include(c => c.HoSoVay)
            .ThenInclude(h => h!.SanPhamVay)
            .ToListAsync(cancellationToken);
        var appraisals = await _context.ThamDinhTinDungs.AsNoTracking().ToDictionaryAsync(x => x.MaHoSo, cancellationToken);
        var collateral = await _context.TaiSanDamBaos.AsNoTracking().GroupBy(x => x.MaHoSo).ToDictionaryAsync(g => g.Key, g => g.OrderByDescending(x => x.MaTaiSan).First(), cancellationToken);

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
