using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Api.Services;
using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Api.Controllers;

[ApiController]
[Route("api/credit-file-integrity")]
[Authorize(Roles = Roles.IntegrityAnalysts)]
public sealed class CreditFileIntegrityController : ControllerBase
{
    private readonly ICreditFileIntegrityService _integrity;

    public CreditFileIntegrityController(ICreditFileIntegrityService integrity)
    {
        _integrity = integrity;
    }

    /// <summary>
    /// Kiểm tra read-only tính đầy đủ và nhất quán metadata hồ sơ/tài liệu.
    /// Gemini chỉ diễn giải payload đã tối giản; không đọc file và không ghi dữ liệu.
    /// </summary>
    [HttpGet("ho-so/{hoSoId:long}/analysis")]
    public async Task<ActionResult<CreditFileIntegrityResult>> Analyze(long hoSoId, CancellationToken cancellationToken)
    {
        var result = await _integrity.AnalyzeAsync(User, hoSoId, cancellationToken);
        return result == null
            ? NotFound(new { message = "Không tìm thấy hồ sơ vay." })
            : Ok(result);
    }
}
