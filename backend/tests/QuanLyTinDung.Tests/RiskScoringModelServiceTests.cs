using QuanLyTinDung.Application.DTOs;
using QuanLyTinDung.Application.Services;

namespace QuanLyTinDung.Tests;

public sealed class RiskScoringModelServiceTests
{
    private readonly RiskScoringModelService _service = new();

    [Fact]
    public void Train_RefusesTooFewSamples()
    {
        var result = _service.Train(BuildRecords(6, 3));

        Assert.False(result.Available);
        Assert.Null(result.Model);
        Assert.Contains("Chưa đủ dữ liệu", result.Message);
    }

    [Fact]
    public void Train_UsesOnlyRecordsWithCompleteFeatures()
    {
        var records = BuildRecords(8, 4);
        records.Add(new RiskTrainingRecord { Amount = 100, TermMonths = 12, IsDefault = true });

        var result = _service.Train(records);

        Assert.False(result.Available);
        Assert.Equal(8, result.TrainingSamples);
    }

    [Fact]
    public void TrainAndPredict_ReturnsProbabilityFactorsAndEvaluationMetrics()
    {
        var result = _service.Train(BuildRecords(20, 10));

        Assert.True(result.Available);
        Assert.NotNull(result.Model);
        Assert.True(result.Evaluation.ValidationSamples > 0);
        Assert.InRange(result.Evaluation.ValidationAccuracy, 0m, 1m);
        Assert.InRange(result.Evaluation.Precision, 0m, 1m);
        Assert.InRange(result.Evaluation.Recall, 0m, 1m);
        Assert.InRange(result.Evaluation.F1Score, 0m, 1m);
        Assert.Equal("ACCEPTABLE", result.Evaluation.DataBalanceStatus);

        var prediction = _service.Predict(result.Model!, new RiskTrainingRecord
        {
            RiskScore = 85,
            Dti = 0.72m,
            Ltv = 0.90m,
            Amount = 800_000_000,
            TermMonths = 60,
            HasCollateral = false,
            CustomerRiskLevel = 2
        });

        Assert.True(prediction.Available);
        Assert.InRange(prediction.ProbabilityOfDefault, 0m, 1m);
        Assert.InRange(prediction.DefaultRiskScore, 0, 100);
        Assert.Equal(result.Evaluation.F1Score, prediction.Evaluation.F1Score);
        Assert.Contains("DTI cao", prediction.MainRiskFactors);
    }

    [Fact]
    public void Train_ReportsImbalancedDataAndNeedsReview()
    {
        var result = _service.Train(BuildRecords(20, 3));

        Assert.True(result.Available);
        Assert.Equal("IMBALANCED", result.Evaluation.DataBalanceStatus);
        Assert.Equal("NEEDS_REVIEW", result.Evaluation.ModelStatus);
    }

    private static List<RiskTrainingRecord> BuildRecords(int count, int positiveCount)
    {
        return Enumerable.Range(0, count).Select(index => new RiskTrainingRecord
        {
            RiskScore = index < positiveCount ? 85 : 20,
            Dti = index < positiveCount ? 0.75m : 0.25m,
            Ltv = index < positiveCount ? 0.90m : 0.55m,
            Amount = index < positiveCount ? 800_000_000m : 200_000_000m,
            TermMonths = 60,
            HasCollateral = index >= positiveCount,
            CustomerRiskLevel = index < positiveCount ? 2 : 0,
            IsDefault = index < positiveCount
        }).ToList();
    }
}
