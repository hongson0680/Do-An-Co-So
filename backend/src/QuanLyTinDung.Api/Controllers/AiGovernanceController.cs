using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuanLyTinDung.Api.Authorization;
using QuanLyTinDung.Api.Services;
using QuanLyTinDung.Application.DTOs;

namespace QuanLyTinDung.Api.Controllers;

[ApiController]
[Route("api/ai-governance")]
[Authorize(Roles = Roles.Admin + "," + Roles.ApproverL2 + "," + Roles.ReportViewer)]
public sealed class AiGovernanceController : ControllerBase
{
    private readonly IAiGovernanceTelemetry _telemetry;

    public AiGovernanceController(IAiGovernanceTelemetry telemetry) => _telemetry = telemetry;

    [HttpGet("snapshot")]
    public ActionResult<AiGovernanceSnapshot> Snapshot() => Ok(_telemetry.Snapshot());
}
