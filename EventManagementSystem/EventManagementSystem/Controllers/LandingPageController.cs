using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EventManagementSystem.Controllers;

/// Section content shapes (JSON, plain text): About {text} | Schedule {items:[{time,title,description}]} |
/// Speakers {items:[{name,title,bio,photoUrl}]} | Sponsors {items:[{name,logoUrl,website,tier}]} |
/// Venue {address,mapUrl,notes} | Faqs {items:[{question,answer}]} | Contact {email,phone,website} | Custom {text}
[Route("api/events/{eventId:int}/landing-page")]
public class LandingPageController(ILandingPageService pages) : OrgControllerBase
{
    [HttpGet("/api/landing-templates"), AllowAnonymous]
    public ActionResult<TemplateDto[]> Templates() => pages.GetTemplates();

    [HttpGet]
    public async Task<ActionResult<LandingPageEditorDto>> Get(int eventId) => Respond(await pages.GetAsync(OrgId, eventId));

    [HttpPut]
    public async Task<ActionResult<LandingPageDto>> Update(int eventId, LandingPageInput input) => Respond(await pages.UpdateAsync(OrgId, eventId, input));

    /// Upload an image for a section (speaker photo, sponsor logo...). Returns the image URL.
    [HttpPost("images"), Consumes("multipart/form-data")]
    public async Task<ActionResult<string>> UploadImage(int eventId, IFormFile file) => Respond(await pages.UploadImageAsync(OrgId, eventId, file));

    [HttpPost("sections")]
    public async Task<ActionResult<SectionDto>> AddSection(int eventId, SectionInput input) => Respond(await pages.AddSectionAsync(OrgId, eventId, input));

    [HttpPut("sections/{sectionId:int}")]
    public async Task<ActionResult<SectionDto>> UpdateSection(int eventId, int sectionId, SectionInput input) => Respond(await pages.UpdateSectionAsync(OrgId, eventId, sectionId, input));

    [HttpDelete("sections/{sectionId:int}")]
    public async Task<IActionResult> DeleteSection(int eventId, int sectionId) => Respond(await pages.DeleteSectionAsync(OrgId, eventId, sectionId));

    /// Up/down buttons: POST .../sections/{id}/move?direction=up|down
    [HttpPost("sections/{sectionId:int}/move")]
    public async Task<ActionResult<List<SectionDto>>> Move(int eventId, int sectionId, [FromQuery] string direction) =>
        Respond(await pages.MoveSectionAsync(OrgId, eventId, sectionId, direction));

    /// Drag-and-drop: send all section ids in the new order.
    [HttpPut("sections/order")]
    public async Task<ActionResult<List<SectionDto>>> Reorder(int eventId, [FromBody] List<int> orderedIds) =>
        Respond(await pages.ReorderSectionsAsync(OrgId, eventId, orderedIds));
}
