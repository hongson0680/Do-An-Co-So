namespace QuanLyTinDung.Application.DTOs;

/// <summary>
/// Một mẫu huấn luyện được tạo từ dữ liệu lịch sử đã có kết quả tín dụng.
/// IsDefault chỉ được gán từ trạng thái hợp đồng/lịch trả nợ thực tế, không do người dùng nhập.
/// </summary>
public sealed class RiskTrainingRecord
{
    public decimal? RiskScore { get; init; }
    public decimal? Dti { get; init; }
    public decimal? Ltv { get; init; }
    public decimal Amount { get; init; }
    public int TermMonths { get; init; }
    public bool HasCollateral { get; init; }
    public int CustomerRiskLevel { get; init; }
    public bool IsDefault { get; init; }
}

public sealed class RiskModelEvaluation
{
    public int ValidationSamples { get; init; }
    public decimal ValidationAccuracy { get; init; }
    public decimal Precision { get; init; }
    public decimal Recall { get; init; }
    public decimal F1Score { get; init; }
    public int TruePositive { get; init; }
    public int TrueNegative { get; init; }
    public int FalsePositive { get; init; }
    public int FalseNegative { get; init; }
    public string DataBalanceStatus { get; init; } = "UNKNOWN";
    public string ModelStatus { get; init; } = "INSUFFICIENT_DATA";
}

public sealed class RiskModelTrainingReport
{
    public bool Available { get; init; }
    public string ModelType { get; init; } = "LOGISTIC_REGRESSION_FROM_HISTORY";
    public string ModelVersion { get; init; } = "risk-logistic-v2";
    public int TrainingSamples { get; init; }
    public int PositiveSamples { get; init; }
    public int NegativeSamples { get; init; }
    public decimal Accuracy { get; init; }
    public RiskModelEvaluation Evaluation { get; init; } = new();
    public string Message { get; init; } = string.Empty;
}

public sealed class RiskModelPrediction
{
    public bool Available { get; init; }
    public string ModelType { get; init; } = "LOGISTIC_REGRESSION_FROM_HISTORY";
    public string ModelVersion { get; init; } = "risk-logistic-v2";
    public int TrainingSamples { get; init; }
    public int PositiveSamples { get; init; }
    public int NegativeSamples { get; init; }
    public int DefaultRiskScore { get; init; }
    public decimal ProbabilityOfDefault { get; init; }
    public int Confidence { get; init; }
    public string RiskBand { get; init; } = "CHUA_DU_DU_LIEU";
    public decimal TrainingAccuracy { get; init; }
    public RiskModelEvaluation Evaluation { get; init; } = new();
    public string TrainingLabelDefinition { get; init; } = "Hợp đồng có trạng thái QUA_HAN/QUA_HAN_30/QUA_HAN_60";
    public List<string> MainRiskFactors { get; init; } = new();
    public List<string> DataLimitations { get; init; } = new();
    public string Message { get; init; } = string.Empty;
}
