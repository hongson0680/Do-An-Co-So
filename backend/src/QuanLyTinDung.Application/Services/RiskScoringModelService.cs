using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Application.Services;

public interface IRiskScoringModelService
{
    RiskScoringTrainingResult Train(IReadOnlyList<RiskTrainingRecord> records);
    RiskModelPrediction Predict(RiskScoringModel model, RiskTrainingRecord record);
}

public sealed class RiskScoringModelService : IRiskScoringModelService
{
    public const int MinimumTrainingSamples = 12;
    public const int MinimumSamplesPerClass = 3;

    public RiskScoringTrainingResult Train(IReadOnlyList<RiskTrainingRecord> records)
    {
        var usable = records.Where(IsUsable).ToList();
        var positives = usable.Count(r => r.IsDefault);
        var negatives = usable.Count - positives;
        var balanceStatus = GetBalanceStatus(positives, negatives);
        if (usable.Count < MinimumTrainingSamples || positives < MinimumSamplesPerClass || negatives < MinimumSamplesPerClass)
        {
            return new RiskScoringTrainingResult
            {
                Available = false,
                TrainingSamples = usable.Count,
                PositiveSamples = positives,
                NegativeSamples = negatives,
                Evaluation = new RiskModelEvaluation
                {
                    ValidationSamples = 0,
                    DataBalanceStatus = balanceStatus,
                    ModelStatus = "INSUFFICIENT_DATA"
                },
                Message = $"Chưa đủ dữ liệu lịch sử để huấn luyện an toàn. Cần ít nhất {MinimumTrainingSamples} mẫu và {MinimumSamplesPerClass} mẫu cho mỗi lớp."
            };
        }

        // Tách validation cố định theo vị trí để kết quả có thể tái lập mà không cần lưu model.
        var validation = usable.Where((_, index) => index % 5 == 0).ToList();
        var training = usable.Where((_, index) => index % 5 != 0).ToList();
        if (training.Count(r => r.IsDefault) < MinimumSamplesPerClass || training.Count(r => !r.IsDefault) < MinimumSamplesPerClass)
        {
            training = usable;
            validation = new List<RiskTrainingRecord>();
        }

        var trainingFeatures = training.Select(ToVector).ToArray();
        var trainingLabels = training.Select(r => r.IsDefault ? 1d : 0d).ToArray();
        var (weights, bias) = Fit(trainingFeatures, trainingLabels);
        var trainingAccuracy = CalculateAccuracy(weights, bias, trainingFeatures, trainingLabels);
        var evaluation = Evaluate(weights, bias, validation, balanceStatus);

        var model = new RiskScoringModel
        {
            Weights = weights,
            Bias = bias,
            TrainingSamples = usable.Count,
            PositiveSamples = positives,
            NegativeSamples = negatives,
            Accuracy = trainingAccuracy,
            Evaluation = evaluation
        };

        return new RiskScoringTrainingResult
        {
            Available = true,
            TrainingSamples = usable.Count,
            PositiveSamples = positives,
            NegativeSamples = negatives,
            Accuracy = trainingAccuracy,
            Evaluation = evaluation,
            Model = model,
            Message = "Mô hình logistic regression đã được huấn luyện và đánh giá trên tập validation."
        };
    }

    public RiskModelPrediction Predict(RiskScoringModel model, RiskTrainingRecord record)
    {
        if (!IsUsable(record)) return new RiskModelPrediction { Message = "Hồ sơ thiếu dữ liệu đầu vào cần thiết cho mô hình." };
        var probability = (decimal)Sigmoid(Dot(model.Weights, ToVector(record)) + model.Bias);
        var riskScore = Math.Clamp((int)Math.Round(probability * 100m), 0, 100);
        return new RiskModelPrediction
        {
            Available = true,
            TrainingSamples = model.TrainingSamples,
            PositiveSamples = model.PositiveSamples,
            NegativeSamples = model.NegativeSamples,
            ProbabilityOfDefault = Math.Round(probability, 4),
            DefaultRiskScore = riskScore,
            Confidence = Math.Clamp((int)Math.Round(Math.Abs(probability - 0.5m) * 200m), 0, 100),
            RiskBand = riskScore >= 70 ? "CAO" : riskScore >= 40 ? "TRUNG_BINH" : "THAP",
            TrainingAccuracy = model.Accuracy,
            Evaluation = model.Evaluation,
            MainRiskFactors = Explain(record, probability),
            DataLimitations = new[] { "Mô hình học từ dữ liệu lịch sử hiện có.", "Không thay thế rule engine hoặc quyết định của phê duyệt viên.", "Metrics validation chỉ có ý nghĩa khi tập dữ liệu đủ đa dạng." }.ToList(),
            Message = "Điểm rủi ro là dự đoán thống kê, không phải kết luận phê duyệt tự động."
        };
    }

    private static (double[] Weights, double Bias) Fit(double[][] features, double[] labels)
    {
        var weights = new double[features[0].Length];
        var bias = 0d;
        const double learningRate = 0.08d;
        const int epochs = 800;

        for (var epoch = 0; epoch < epochs; epoch++)
        {
            var gradient = new double[weights.Length];
            var biasGradient = 0d;
            for (var i = 0; i < features.Length; i++)
            {
                var probability = Sigmoid(Dot(weights, features[i]) + bias);
                var error = probability - labels[i];
                for (var j = 0; j < weights.Length; j++) gradient[j] += error * features[i][j];
                biasGradient += error;
            }
            for (var j = 0; j < weights.Length; j++) weights[j] -= learningRate * gradient[j] / features.Length;
            bias -= learningRate * biasGradient / features.Length;
        }

        return (weights, bias);
    }

    private static RiskModelEvaluation Evaluate(double[] weights, double bias, IReadOnlyList<RiskTrainingRecord> validation, string balanceStatus)
    {
        if (validation.Count == 0)
            return new RiskModelEvaluation
            {
                DataBalanceStatus = balanceStatus,
                ModelStatus = balanceStatus == "IMBALANCED" ? "NEEDS_REVIEW" : "READY_WITHOUT_VALIDATION"
            };

        var tp = 0;
        var tn = 0;
        var fp = 0;
        var fn = 0;
        foreach (var record in validation)
        {
            var actual = record.IsDefault;
            var predicted = Sigmoid(Dot(weights, ToVector(record)) + bias) >= 0.5d;
            if (predicted && actual) tp++;
            else if (!predicted && !actual) tn++;
            else if (predicted) fp++;
            else fn++;
        }

        var total = tp + tn + fp + fn;
        var precision = tp + fp == 0 ? 0m : (decimal)tp / (tp + fp);
        var recall = tp + fn == 0 ? 0m : (decimal)tp / (tp + fn);
        var f1 = precision + recall == 0 ? 0m : 2m * precision * recall / (precision + recall);
        return new RiskModelEvaluation
        {
            ValidationSamples = total,
            ValidationAccuracy = total == 0 ? 0m : (decimal)(tp + tn) / total,
            Precision = Math.Round(precision, 4),
            Recall = Math.Round(recall, 4),
            F1Score = Math.Round(f1, 4),
            TruePositive = tp,
            TrueNegative = tn,
            FalsePositive = fp,
            FalseNegative = fn,
            DataBalanceStatus = balanceStatus,
            ModelStatus = balanceStatus == "IMBALANCED" ? "NEEDS_REVIEW" : "READY_FOR_ASSISTED_REVIEW"
        };
    }

    private static string GetBalanceStatus(int positives, int negatives)
    {
        var total = positives + negatives;
        if (total == 0) return "UNKNOWN";
        var minorityRatio = (double)Math.Min(positives, negatives) / total;
        return minorityRatio < 0.2d ? "IMBALANCED" : "ACCEPTABLE";
    }

    private static bool IsUsable(RiskTrainingRecord r) => r.Amount > 0 && r.TermMonths > 0 && r.Dti is >= 0 and <= 5 && r.Ltv is >= 0 and <= 5 && r.RiskScore is >= 0 and <= 100;
    private static double[] ToVector(RiskTrainingRecord r) =>
    [
        (double)(r.RiskScore!.Value / 100m),
        (double)(r.Dti!.Value / 2m),
        (double)(r.Ltv!.Value / 2m),
        Math.Clamp((double)(r.Amount / 5_000_000_000m), 0d, 1d),
        Math.Clamp(r.TermMonths / 120d, 0d, 1d),
        r.HasCollateral ? 1d : 0d,
        Math.Clamp(r.CustomerRiskLevel / 2d, 0d, 1d)
    ];

    private static double Sigmoid(double value) => 1d / (1d + Math.Exp(-Math.Clamp(value, -30d, 30d)));
    private static double Dot(double[] left, double[] right) => left.Zip(right, (a, b) => a * b).Sum();
    private static decimal CalculateAccuracy(double[] weights, double bias, double[][] features, double[] labels) => Math.Round((decimal)features.Select((x, i) => (Sigmoid(Dot(weights, x) + bias) >= 0.5 ? 1d : 0d) == labels[i]).Count(x => x) / features.Length, 4);
    private static List<string> Explain(RiskTrainingRecord r, decimal probability)
    {
        var result = new List<string>();
        if (r.Dti >= 0.6m) result.Add("DTI cao");
        if (r.Ltv >= 0.85m) result.Add("LTV cao");
        if (r.RiskScore >= 70) result.Add("Điểm rủi ro nghiệp vụ cao");
        if (!r.HasCollateral) result.Add("Không có tài sản bảo đảm");
        if (result.Count == 0) result.Add(probability >= 0.5m ? "Tổ hợp chỉ số lịch sử cần xem xét" : "Các chỉ số đầu vào đang ở vùng thấp hơn ngưỡng cảnh báo");
        return result;
    }
}

public sealed class RiskScoringModel
{
    public double[] Weights { get; init; } = Array.Empty<double>();
    public double Bias { get; init; }
    public int TrainingSamples { get; init; }
    public int PositiveSamples { get; init; }
    public int NegativeSamples { get; init; }
    public decimal Accuracy { get; init; }
    public RiskModelEvaluation Evaluation { get; init; } = new();
}

public sealed class RiskScoringTrainingResult
{
    public bool Available { get; init; }
    public int TrainingSamples { get; init; }
    public int PositiveSamples { get; init; }
    public int NegativeSamples { get; init; }
    public decimal Accuracy { get; init; }
    public RiskModelEvaluation Evaluation { get; init; } = new();
    public string Message { get; init; } = string.Empty;
    public RiskScoringModel? Model { get; init; }
}
