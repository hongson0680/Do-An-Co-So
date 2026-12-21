namespace QuanLyTinDung.Application.DTOs;

public class CreditCopilotResult
{
    public string MaHoSoHienThi { get; set; } = string.Empty;
    public string NguonPhanTich { get; set; } = "RULE_ENGINE_FALLBACK";
    public bool AiEnabled { get; set; }
    public CreditAnalysisMetadata Metadata { get; set; } = new();
    public string TomTat { get; set; } = string.Empty;
    public string KetLuanRule { get; set; } = string.Empty;
    public int DiemTinCay { get; set; }
    public bool CanNguoiDungXemXet { get; set; } = true;
    public DecisionAssuranceResult DecisionAssurance { get; set; } = new();
    public List<CreditCopilotEvidence> DiemTichCuc { get; set; } = new();
    public List<CreditCopilotEvidence> DiemCanLuuY { get; set; } = new();
    public List<string> HanhDongDeXuat { get; set; } = new();
    public List<string> KhoangTrongDuLieu { get; set; } = new();
    public List<CreditCopilotSource> NguonDuLieu { get; set; } = new();
    public List<ApprovalAdvisorCheck> KiemTraQuyTac { get; set; } = new();
    public RiskModelPrediction MoHinhRuiRo { get; set; } = new();
    public DateTime GeneratedAt { get; set; }
}

public class CreditAnalysisMetadata
{
    public string Source { get; set; } = "RULE_ENGINE";
    public string Provider { get; set; } = "INTERNAL";
    public string ModelVersion { get; set; } = "approval-advisor-v1";
    public string RuleVersion { get; set; } = "approval-advisor-v1";
    public string PromptVersion { get; set; } = "credit-explanation-v1";
    public bool IsReadOnly { get; set; } = true;
    public bool RequiresHumanReview { get; set; } = true;
    public bool FallbackUsed { get; set; }
    public string? FallbackReason { get; set; }
    public long? ProcessingTimeMs { get; set; }
    public List<string> Limitations { get; set; } = new();
}

public class CreditCopilotEvidence
{
    public string Ma { get; set; } = string.Empty;
    public string TieuDe { get; set; } = string.Empty;
    public string ChiTiet { get; set; } = string.Empty;
    public string MucDo { get; set; } = string.Empty;
}

public class CreditCopilotSource
{
    public string Loai { get; set; } = string.Empty;
    public string MoTa { get; set; } = string.Empty;
}
