using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Security.Claims;

namespace EventManagementSystem.Controllers;


[Route("api/auth")]
public class AuthController(IAuthService auth) : ApiControllerBase
{
    [HttpPost("register"), EnableRateLimiting("auth"), Consumes("multipart/form-data")]
    public async Task<ActionResult<AuthResponse>> Register([FromForm] RegisterOrganizationForm form) => Respond(await auth.RegisterAsync(form));

    [HttpPost("login"), EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request) => Respond(await auth.LoginAsync(request));

    /// Separate login for the platform administrator.
    [HttpPost("admin/login"), EnableRateLimiting("auth")]
    public async Task<ActionResult<AdminAuthResponse>> AdminLogin(LoginRequest request) => Respond(await auth.AdminLoginAsync(request));

    /// Revokes the current token server-side.
    [HttpPost("logout"), Authorize]
    public async Task<IActionResult> Logout()
    {
        DateTime? exp = long.TryParse(User.FindFirstValue("exp"), out var e) ? DateTimeOffset.FromUnixTimeSeconds(e).UtcDateTime : null;
        await auth.LogoutAsync(User.FindFirstValue("jti"), exp);
        return NoContent();
    }

    [HttpGet("me"), Authorize(Roles = Roles.Organization)]
    public async Task<ActionResult<OrganizationDto>> Me() => Respond(await auth.GetProfileAsync(int.Parse(User.FindFirstValue("sub")!)));

    [HttpPut("me"), Authorize(Roles = Roles.Organization), Consumes("multipart/form-data")]
    public async Task<ActionResult<OrganizationDto>> UpdateMe([FromForm] UpdateProfileForm form) =>
        Respond(await auth.UpdateProfileAsync(int.Parse(User.FindFirstValue("sub")!), form));
}

