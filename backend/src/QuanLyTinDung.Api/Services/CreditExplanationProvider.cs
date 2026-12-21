using Google.GenAI;

namespace QuanLyTinDung.Api.Services;

public interface ICreditExplanationProvider
{
    bool IsConfigured { get; }
    Task<string> ExplainAsync(string prompt, CancellationToken cancellationToken = default);
}

/// <summary>Gemini chỉ diễn giải payload đã được backend tối giản hóa.</summary>
public sealed class GeminiCreditExplanationProvider : ICreditExplanationProvider
{
    private const string Model = "gemini-3.5-flash-lite";
    private const int DefaultTimeoutSeconds = 12;
    private const int MaxTimeoutSeconds = 60;
    private readonly IConfiguration _configuration;

    public GeminiCreditExplanationProvider(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public bool IsConfigured => _configuration.GetValue<bool?>("Gemini:Enabled") != false
        && !string.IsNullOrWhiteSpace(GetApiKey());

    public async Task<string> ExplainAsync(string prompt, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(prompt))
            throw new ArgumentException("Prompt Gemini không được để trống.", nameof(prompt));

        var apiKey = GetApiKey();
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("GEMINI_API_KEY chưa được cấu hình.");

        using var timeoutSource = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutSource.CancelAfter(GetTimeout());

        try
        {
            var client = new Client(apiKey: apiKey);
            var response = await client.Models.GenerateContentAsync(
                model: Model,
                contents: prompt,
                cancellationToken: timeoutSource.Token);
            var text = response.Text?.Trim();
            if (string.IsNullOrWhiteSpace(text))
                throw new InvalidOperationException("Gemini trả về nội dung rỗng.");

            return text;
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            throw new TimeoutException($"Gemini không phản hồi trong {GetTimeout().TotalSeconds:0} giây.");
        }
    }

    private string? GetApiKey() => System.Environment.GetEnvironmentVariable("GEMINI_API_KEY");

    private TimeSpan GetTimeout()
    {
        var seconds = _configuration.GetValue<int?>("Gemini:TimeoutSeconds") ?? DefaultTimeoutSeconds;
        return TimeSpan.FromSeconds(Math.Clamp(seconds, 1, MaxTimeoutSeconds));
    }
}
