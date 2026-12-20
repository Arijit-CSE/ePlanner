using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EventManagementSystem.Controllers;

[Route("api/events")]
public class EventsController(IEventService events) : OrgControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<EventDto>>> List([FromQuery] EventStatus? status, [FromQuery] string? search,
        [FromQuery] string? timing, [FromQuery] int page = 1, [FromQuery] int pageSize = 20) =>
        await events.ListAsync(OrgId, status, search, timing, page, pageSize);

    [HttpGet("{id:int}")]
    public async Task<ActionResult<EventDto>> Get(int id) => Respond(await events.GetAsync(OrgId, id));

    [HttpPost]
    public async Task<ActionResult<EventDto>> Create(EventInput input) => Respond(await events.CreateAsync(OrgId, input));

    [HttpPut("{id:int}")]
    public async Task<ActionResult<EventDto>> Update(int id, EventInput input) => Respond(await events.UpdateAsync(OrgId, id, input));

    /// Permanently deletes the event and its registrations. Use /cancel to keep history.
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => Respond(await events.DeleteAsync(OrgId, id));

    [HttpPost("{id:int}/publish")]
    public async Task<ActionResult<EventDto>> Publish(int id) => Respond(await events.PublishAsync(OrgId, id));
    [HttpPost("{id:int}/unpublish")]
    public async Task<ActionResult<EventDto>> Unpublish(int id) => Respond(await events.UnpublishAsync(OrgId, id));
    [HttpPost("{id:int}/close-registrations")]
    public async Task<ActionResult<EventDto>> Close(int id) => Respond(await events.CloseRegistrationsAsync(OrgId, id));
    [HttpPost("{id:int}/open-registrations")]
    public async Task<ActionResult<EventDto>> Reopen(int id) => Respond(await events.OpenRegistrationsAsync(OrgId, id));
    [HttpPost("{id:int}/cancel")]
    public async Task<ActionResult<EventDto>> Cancel(int id) => Respond(await events.CancelAsync(OrgId, id));

    /// Organizer preview: same payload as the public page, available for drafts too.
    [HttpGet("{id:int}/preview")]
    public async Task<ActionResult<PublicEventDto>> Preview(int id) => Respond(await events.PreviewAsync(OrgId, id));

    [HttpPost("{id:int}/banner"), Consumes("multipart/form-data")]
    public async Task<ActionResult<EventDto>> Banner(int id, IFormFile file) => Respond(await events.SetBannerAsync(OrgId, id, file));
    [HttpPost("{id:int}/logo"), Consumes("multipart/form-data")]
    public async Task<ActionResult<EventDto>> Logo(int id, IFormFile file) => Respond(await events.SetLogoAsync(OrgId, id, file));
    [HttpPost("{id:int}/images"), Consumes("multipart/form-data")]
    public async Task<ActionResult<ImageDto>> AddImage(int id, IFormFile file) => Respond(await events.AddImageAsync(OrgId, id, file));
    [HttpDelete("{id:int}/images/{imageId:int}")]
    public async Task<IActionResult> DeleteImage(int id, int imageId) => Respond(await events.DeleteImageAsync(OrgId, id, imageId));
}
