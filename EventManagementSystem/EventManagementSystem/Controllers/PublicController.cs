using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EventManagementSystem.Controllers;

/// Anonymous endpoints behind the public link, e.g. yourapp.com/event/techfest-2027 -> GET /api/public/events/techfest-2027
[Route("api/public")]
public class PublicController(IPublicEventService publicEvents) : ApiControllerBase
{
    [HttpGet("events/{slug}")]
    public async Task<ActionResult<PublicEventDto>> GetEvent(string slug) => Respond(await publicEvents.GetEventAsync(slug));

    [HttpPost("events/{slug}/register"), EnableRateLimiting("register")]
    public async Task<ActionResult<ConfirmationDto>> Register(string slug, RegistrationRequest request) => Respond(await publicEvents.RegisterAsync(slug, request));

    [HttpGet("registrations/{code}")]
    public async Task<ActionResult<ConfirmationDto>> Confirmation(string code) => Respond(await publicEvents.GetConfirmationAsync(code));

    /// (Bonus) QR-code ticket PNG. Add ?download=true to force a file download.
    [HttpGet("registrations/{code}/ticket")]
    public async Task<IActionResult> Ticket(string code, [FromQuery] bool download = false) => RespondFile(await publicEvents.GetTicketAsync(code, download));
}
