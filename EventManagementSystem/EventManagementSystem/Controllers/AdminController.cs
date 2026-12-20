using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EventManagementSystem.Controllers;

[Route("api/admin"), Authorize(Roles = Roles.Admin)]
public class AdminController(IAdminService admin) : ApiControllerBase
{
    [HttpGet("stats")]
    public async Task<AdminStatsDto> Stats() => await admin.GetStatsAsync();

    [HttpGet("organizations")]
    public async Task<PagedResult<AdminOrgItem>> Organizations([FromQuery] string? search, [FromQuery] bool? isActive, [FromQuery] int page = 1, [FromQuery] int pageSize = 25) =>
        await admin.ListOrganizationsAsync(search, isActive, page, pageSize);

    [HttpPost("organizations/{id:int}/activate")]
    public async Task<IActionResult> Activate(int id) => Respond(await admin.SetOrganizationActiveAsync(id, true));
    [HttpPost("organizations/{id:int}/deactivate")]
    public async Task<IActionResult> Deactivate(int id) => Respond(await admin.SetOrganizationActiveAsync(id, false));

    [HttpGet("events")]
    public async Task<PagedResult<AdminEventItem>> Events([FromQuery] string? search, [FromQuery] EventStatus? status, [FromQuery] int? organizationId,
        [FromQuery] bool? takenDown, [FromQuery] int page = 1, [FromQuery] int pageSize = 25) =>
        await admin.ListEventsAsync(search, status, organizationId, takenDown, page, pageSize);

    [HttpPost("events/{id:int}/takedown")]
    public async Task<IActionResult> Takedown(int id, TakedownRequest request) => Respond(await admin.TakedownEventAsync(id, request.Reason));
    [HttpPost("events/{id:int}/restore")]
    public async Task<IActionResult> Restore(int id) => Respond(await admin.RestoreEventAsync(id));
}
