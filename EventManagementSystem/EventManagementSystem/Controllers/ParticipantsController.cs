using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EventManagementSystem.Controllers;

[Route("api/events/{eventId:int}")]
public class ParticipantsController(IParticipantService participants) : OrgControllerBase
{
    [HttpGet("participants")]
    public async Task<ActionResult<PagedResult<ParticipantListItem>>> List(int eventId, [FromQuery] string? search, [FromQuery] int? ticketCategoryId,
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to, [FromQuery] RegistrationStatus? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 25) =>
        Respond(await participants.ListAsync(OrgId, eventId, new ParticipantFilter(search, ticketCategoryId, from, to, status), page, pageSize));

    [HttpGet("participants/{registrationId:int}")]
    public async Task<ActionResult<ParticipantDetail>> Detail(int eventId, int registrationId) => Respond(await participants.GetAsync(OrgId, eventId, registrationId));

    [HttpPost("participants/{registrationId:int}/cancel")]
    public async Task<IActionResult> CancelRegistration(int eventId, int registrationId) => Respond(await participants.CancelRegistrationAsync(OrgId, eventId, registrationId));

    [HttpGet("participants/export")]
    public async Task<IActionResult> Export(int eventId, [FromQuery] string? search, [FromQuery] int? ticketCategoryId,
        [FromQuery] DateOnly? from, [FromQuery] DateOnly? to, [FromQuery] RegistrationStatus? status) =>
        RespondFile(await participants.ExportCsvAsync(OrgId, eventId, new ParticipantFilter(search, ticketCategoryId, from, to, status)));

    [HttpGet("stats")]
    public async Task<ActionResult<EventStatsDto>> Stats(int eventId) => Respond(await participants.GetStatsAsync(OrgId, eventId));
}
