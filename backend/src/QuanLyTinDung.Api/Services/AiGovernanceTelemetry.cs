using System.Collections.Concurrent;
using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Api.Services;

public interface IAiGovernanceTelemetry
{
    void RecordGeminiRequest();
    void RecordGeminiSuccess(long latencyMs);
    void RecordGeminiFailure(long latencyMs, bool timeout, bool invalidResponse);
    void RecordFallback();
    void RecordDecisionAssurance(bool humanReviewRequired);
    AiGovernanceSnapshot Snapshot();
}

public sealed class AiGovernanceTelemetry : IAiGovernanceTelemetry
{
    private int _geminiRequests;
    private int _geminiSuccesses;
    private int _geminiFailures;
    private int _geminiTimeouts;
    private int _invalidResponses;
    private int _fallbacks;
    private int _decisionAssuranceResults;
    private int _humanReviewRequired;
    private readonly ConcurrentQueue<long> _latencies = new();

    public void RecordGeminiRequest() => Interlocked.Increment(ref _geminiRequests);

    public void RecordGeminiSuccess(long latencyMs)
    {
        Interlocked.Increment(ref _geminiSuccesses);
        AddLatency(latencyMs);
    }

    public void RecordGeminiFailure(long latencyMs, bool timeout, bool invalidResponse)
    {
        Interlocked.Increment(ref _geminiFailures);
        if (timeout) Interlocked.Increment(ref _geminiTimeouts);
        if (invalidResponse) Interlocked.Increment(ref _invalidResponses);
        AddLatency(latencyMs);
    }

    public void RecordFallback() => Interlocked.Increment(ref _fallbacks);

    public void RecordDecisionAssurance(bool humanReviewRequired)
    {
        Interlocked.Increment(ref _decisionAssuranceResults);
        if (humanReviewRequired) Interlocked.Increment(ref _humanReviewRequired);
    }

    public AiGovernanceSnapshot Snapshot()
    {
        var latencies = _latencies.ToArray();
        var ordered = latencies.OrderBy(x => x).ToArray();
        return new AiGovernanceSnapshot
        {
            GeminiRequests = Volatile.Read(ref _geminiRequests),
            GeminiSuccesses = Volatile.Read(ref _geminiSuccesses),
            GeminiFailures = Volatile.Read(ref _geminiFailures),
            GeminiTimeouts = Volatile.Read(ref _geminiTimeouts),
            InvalidResponses = Volatile.Read(ref _invalidResponses),
            Fallbacks = Volatile.Read(ref _fallbacks),
            AverageLatencyMs = ordered.Length == 0 ? 0 : Math.Round(ordered.Average(), 1),
            P95LatencyMs = ordered.Length == 0 ? 0 : ordered[Math.Min(ordered.Length - 1, (int)Math.Ceiling(ordered.Length * 0.95) - 1)],
            DecisionAssuranceResults = Volatile.Read(ref _decisionAssuranceResults),
            HumanReviewRequired = Volatile.Read(ref _humanReviewRequired),
            GeneratedAt = DateTime.UtcNow
        };
    }

    private void AddLatency(long latencyMs)
    {
        _latencies.Enqueue(Math.Max(0, latencyMs));
        while (_latencies.Count > 500 && _latencies.TryDequeue(out _)) { }
    }
}
