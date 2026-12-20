using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EventManagementSystem.Controllers;

[Route("api/dashboard")]
public class DashboardController(IDashboardService dashboard) : OrgControllerBase
{
    [HttpGet]
    public async Task<ActionResult<DashboardDto>> Get() => await dashboard.GetAsync(OrgId);
}
