using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EventManagementSystem.Controllers;

[Route("api/events/{eventId:int}/form-fields")]
public class FormFieldsController(IFormFieldService form) : OrgControllerBase
{
    /// Ready-made fields (college, course, year, company...) the organizer can add with one click.
    [HttpGet("/api/form-presets")]
    public ActionResult<FieldPresetDto[]> Presets() => form.GetPresets();

    [HttpGet]
    public async Task<ActionResult<List<FormFieldDto>>> List(int eventId) => Respond(await form.ListAsync(OrgId, eventId));

    [HttpPost]
    public async Task<ActionResult<FormFieldDto>> Add(int eventId, FormFieldInput input) => Respond(await form.AddAsync(OrgId, eventId, input));

    [HttpPut("{fieldId:int}")]
    public async Task<ActionResult<FormFieldDto>> Update(int eventId, int fieldId, FormFieldInput input) => Respond(await form.UpdateAsync(OrgId, eventId, fieldId, input));

    [HttpDelete("{fieldId:int}")]
    public async Task<IActionResult> Delete(int eventId, int fieldId) => Respond(await form.DeleteAsync(OrgId, eventId, fieldId));

    [HttpPut("order")]
    public async Task<ActionResult<List<FormFieldDto>>> Reorder(int eventId, [FromBody] List<int> orderedIds) => Respond(await form.ReorderAsync(OrgId, eventId, orderedIds));
}