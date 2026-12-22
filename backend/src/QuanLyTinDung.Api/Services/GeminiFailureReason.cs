namespace QuanLyTinDung.Api.Services;

internal static class GeminiFailureReason
{
    public static string From(Exception exception)
    {
        if (exception is TimeoutException or OperationCanceledException)
            return "Gemini không phản hồi kịp thời. Hệ thống đã chuyển sang phân tích nội bộ.";

        var message = exception.Message.ToLowerInvariant();
        if (message.Contains("401") || message.Contains("unauthorized") || message.Contains("api key") || message.Contains("invalid api_key"))
            return "API key Gemini không hợp lệ hoặc đã hết hạn. Hệ thống đã chuyển sang phân tích nội bộ.";
        if (message.Contains("403") || message.Contains("permission") || message.Contains("forbidden"))
            return "API key Gemini chưa có quyền dùng model này. Hệ thống đã chuyển sang phân tích nội bộ.";
        if (message.Contains("404") || message.Contains("not found") || message.Contains("no longer available"))
            return "Model Gemini hiện không khả dụng cho API key này. Hệ thống đã chuyển sang phân tích nội bộ.";
        if (message.Contains("429") || message.Contains("quota") || message.Contains("rate limit"))
            return "Gemini đang vượt hạn mức hoặc quota. Hệ thống đã chuyển sang phân tích nội bộ.";
        if (message.Contains("503") || message.Contains("unavailable") || message.Contains("overloaded"))
            return "Gemini đang tạm thời quá tải hoặc bảo trì. Hệ thống đã chuyển sang phân tích nội bộ.";
        if (message.Contains("400") || message.Contains("invalid argument") || message.Contains("bad request"))
            return "Yêu cầu gửi tới Gemini chưa hợp lệ. Hệ thống đã chuyển sang phân tích nội bộ.";

        return "Gemini tạm thời không khả dụng. Hệ thống đã chuyển sang phân tích nội bộ.";
    }
}
