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
        if (usable.Count < MinimumTrainingSamples || positives < MinimumSamplesPerClass || negatives < MinimumSamplesPerClass)
        {
            return new RiskScoringTrainingResult
            {
                Available = false,
                TrainingSamples = usable.Count,
                PositiveSamples = positives,
                NegativeSamples = negatives,
                Message = $"Chưa đủ dữ liệu lịch sử để huấn luyện an toàn. Cần ít nhất {MinimumTrainingSamples} mẫu và {MinimumSamplesPerClass} mẫu cho mỗi lớp."
            };
        }

        var features = usable.Select(ToVector).ToArray();
        var labels = usable.Select(r => r.IsDefault ? 1d : 0d).ToArray();
        var weights = new double[features[0].Length];
        var bias = 0d;
        var learningRate = 0.08d;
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

        var model = new RiskScoringModel
        {
            Weights = weights,
            Bias = bias,
            TrainingSamples = usable.Count,
            PositiveSamples = positives,
            NegativeSamples = negatives,
            Accuracy = CalculateAccuracy(weights, bias, features, labels)
        };

        return new RiskScoringTrainingResult
        {
            Available = true,
            TrainingSamples = usable.Count,
            PositiveSamples = positives,
            NegativeSamples = negatives,
            Accuracy = model.Accuracy,
            Model = model,
            Message = "Mô hình logistic regression đã được huấn luyện từ dữ liệu lịch sử có nhãn."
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
            MainRiskFactors = Explain(record, probability),
            DataLimitations = new[] { "Mô hình học từ dữ liệu lịch sử hiện có.", "Không thay thế rule engine hoặc quyết định của phê duyệt viên." }.ToList(),
            Message = "Điểm rủi ro là dự đoán thống kê, không phải kết luận phê duyệt tự động."
        };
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
}

public sealed class RiskScoringTrainingResult
{
    public bool Available { get; init; }
    public int TrainingSamples { get; init; }
    public int PositiveSamples { get; init; }
    public int NegativeSamples { get; init; }
    public decimal Accuracy { get; init; }
    public string Message { get; init; } = string.Empty;
    public RiskScoringModel? Model { get; init; }
}
