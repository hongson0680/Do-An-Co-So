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
    private const string Model = "gemini-2.5-flash";
    private readonly IConfiguration _configuration;

    public GeminiCreditExplanationProvider(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public bool IsConfigured => _configuration.GetValue<bool?>("Gemini:Enabled") != false
        && !string.IsNullOrWhiteSpace(System.Environment.GetEnvironmentVariable("GEMINI_API_KEY"));

    public async Task<string> ExplainAsync(string prompt, CancellationToken cancellationToken = default)
    {
        var apiKey = System.Environment.GetEnvironmentVariable("GEMINI_API_KEY");
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("GEMINI_API_KEY chưa được cấu hình.");

        var client = new Client(apiKey: apiKey);
        var response = await client.Models.GenerateContentAsync(
            model: Model,
            contents: prompt,
            cancellationToken: cancellationToken);
        return response.Text ?? string.Empty;
    }
}
