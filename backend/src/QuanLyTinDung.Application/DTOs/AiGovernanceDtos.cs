namespace QuanLyTinDung.Application.DTOs;

public sealed class AiGovernanceSnapshot
{
    public int GeminiRequests { get; init; }
    public int GeminiSuccesses { get; init; }
    public int GeminiFailures { get; init; }
    public int GeminiTimeouts { get; init; }
    public int InvalidResponses { get; init; }
    public int Fallbacks { get; init; }
    public double AverageLatencyMs { get; init; }
    public double P95LatencyMs { get; init; }
    public int DecisionAssuranceResults { get; init; }
    public int HumanReviewRequired { get; init; }
    public DateTime GeneratedAt { get; init; }
}
