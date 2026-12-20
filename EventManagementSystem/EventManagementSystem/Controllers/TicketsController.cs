using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EventManagementSystem.Controllers;

[Route("api/events/{eventId:int}")]
public class TicketsController(ITicketService tickets) : OrgControllerBase
{
    [HttpGet("tickets")]
    public async Task<ActionResult<List<TicketDto>>> List(int eventId) => Respond(await tickets.ListAsync(OrgId, eventId));

    [HttpPost("tickets")]
    public async Task<ActionResult<TicketDto>> Add(int eventId, TicketInput input) => Respond(await tickets.AddAsync(OrgId, eventId, input));

    [HttpPut("tickets/{ticketId:int}")]
    public async Task<ActionResult<TicketDto>> Update(int eventId, int ticketId, TicketInput input) => Respond(await tickets.UpdateAsync(OrgId, eventId, ticketId, input));

    [HttpDelete("tickets/{ticketId:int}")]
    public async Task<IActionResult> Delete(int eventId, int ticketId) => Respond(await tickets.DeleteAsync(OrgId, eventId, ticketId));

    [HttpGet("registration-settings")]
    public async Task<ActionResult<RegistrationSettingsDto>> GetSettings(int eventId) => Respond(await tickets.GetSettingsAsync(OrgId, eventId));

    /// Max registrations + registration start/end (ISO-8601 with offset, e.g. 2027-02-01T09:00:00+05:30).
    [HttpPut("registration-settings")]
    public async Task<ActionResult<RegistrationSettingsDto>> PutSettings(int eventId, RegistrationSettingsInput input) => Respond(await tickets.UpdateSettingsAsync(OrgId, eventId, input));
}
