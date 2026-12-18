using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Api.Services;
using QuanLyTinDung.Api.Helpers;
using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Api.Controllers;

[ApiController]
[Route("api/credit-copilot")]
[Authorize(Roles = Roles.Approvers)]
public sealed class CreditCopilotController : ControllerBase
{
    private readonly ICreditCopilotService _copilot;

    public CreditCopilotController(ICreditCopilotService copilot)
    {
        _copilot = copilot;
    }

    /// <summary>
    /// Phân tích hỗ trợ quyết định theo mô hình hybrid.
    /// Chỉ đọc; AI không được phép lưu quyết định hoặc thay đổi hồ sơ.
    /// </summary>
    [HttpGet("ho-so/{hoSoId:long}/analysis")]
    public async Task<ActionResult<CreditCopilotResult>> Analyze(long hoSoId, CancellationToken cancellationToken)
    {
        var result = await _copilot.AnalyzeAsync(hoSoId, User.CurrentRole() ?? string.Empty, cancellationToken);
        return result == null
            ? NotFound(new { message = "Không tìm thấy hồ sơ vay." })
            : Ok(result);
    }
}
