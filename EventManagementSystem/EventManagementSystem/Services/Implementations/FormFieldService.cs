using EventManagementSystem.Common;
using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Helpers;
using EventManagementSystem.Services.Interfaces;

namespace EventManagementSystem.Services.Implementations;

public class FormFieldService(IEventRepository events, IFormFieldRepository fields, IUnitOfWork uow) : IFormFieldService
{
    private static readonly FieldPresetDto[] Presets =
    [
        new("Full Name", FieldType.ShortText, true, []),
        new("Email", FieldType.Email, true, []),
        new("Phone", FieldType.Phone, true, []),
        new("College / University", FieldType.ShortText, false, []),
        new("Course / Branch", FieldType.ShortText, false, []),
        new("Year of Study", FieldType.Dropdown, false, ["1st Year", "2nd Year", "3rd Year", "4th Year", "Postgraduate", "Other"]),
        new("Company", FieldType.ShortText, false, []),
        new("Designation", FieldType.ShortText, false, []),
        new("Age", FieldType.Number, false, []),
        new("Gender", FieldType.Radio, false, ["Male", "Female", "Other", "Prefer not to say"]),
        new("Address", FieldType.LongText, false, []),
    ];

    public FieldPresetDto[] GetPresets() => Presets;

    public async Task<Result<List<FormFieldDto>>> ListAsync(int orgId, int eventId)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        return (await fields.GetByEventAsync(eventId)).Select(Mapper.ToDto).ToList();
    }

    public async Task<Result<FormFieldDto>> AddAsync(int orgId, int eventId, FormFieldInput input)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var f = new FormField { EventId = eventId };
        var errors = Apply(f, input);
        if (errors.Count > 0) return Fail.Invalid(errors);
        var existing = await fields.GetByEventAsync(eventId);
        if (existing.Count >= 40) return Fail.Invalid("fields", "A form can have at most 40 fields.");
        f.SortOrder = existing.Count == 0 ? 0 : existing.Max(x => x.SortOrder) + 1;
        fields.Add(f);
        await uow.SaveChangesAsync();
        return Result<FormFieldDto>.Created(Mapper.ToDto(f));
    }

    public async Task<Result<FormFieldDto>> UpdateAsync(int orgId, int eventId, int fieldId, FormFieldInput input)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var f = await fields.GetAsync(eventId, fieldId);
        if (f is null) return Fail.NotFound();
        if (f.IsProtected && (input.Type != f.Type || !input.IsRequired))
            return Fail.Invalid("type", $"'{f.Label}' is required for registration; its type and mandatory flag cannot change.");
        var errors = Apply(f, input);
        if (errors.Count > 0) return Fail.Invalid(errors);
        await uow.SaveChangesAsync();
        return Mapper.ToDto(f);
    }

    public async Task<Result> DeleteAsync(int orgId, int eventId, int fieldId)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var f = await fields.GetAsync(eventId, fieldId);
        if (f is null) return Fail.NotFound();
        if (f.IsProtected) return Fail.Invalid("field", $"'{f.Label}' is needed for the confirmation email and cannot be removed.");
        fields.Remove(f);   // old answers keep their label snapshot
        await uow.SaveChangesAsync();
        return Result.Success;
    }

    public async Task<Result<List<FormFieldDto>>> ReorderAsync(int orgId, int eventId, List<int> orderedIds)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var list = await fields.GetByEventAsync(eventId);
        if (orderedIds.Count != list.Count || !orderedIds.OrderBy(x => x).SequenceEqual(list.Select(f => f.Id).OrderBy(x => x)))
            return Fail.Invalid("orderedIds", "Provide every field id exactly once.");
        for (var k = 0; k < orderedIds.Count; k++) list.First(f => f.Id == orderedIds[k]).SortOrder = k;
        await uow.SaveChangesAsync();
        return list.OrderBy(f => f.SortOrder).Select(Mapper.ToDto).ToList();
    }

    private static Dictionary<string, string[]> Apply(FormField f, FormFieldInput i)
    {
        var errors = new Dictionary<string, string[]>();
        var type = i.Type!.Value;
        var needsOptions = type is FieldType.Dropdown or FieldType.Radio or FieldType.Checkbox;
        var options = (i.Options ?? []).Select(o => o.Trim()).Where(o => o.Length > 0).ToList();

        if (needsOptions)
        {
            if (options.Count == 0) errors["options"] = ["Add at least one option."];
            else if (options.Count > 50) errors["options"] = ["At most 50 options."];
            else if (options.Any(o => o.Length > 100)) errors["options"] = ["Each option must be 100 characters or fewer."];
            else if (options.Distinct(StringComparer.OrdinalIgnoreCase).Count() != options.Count) errors["options"] = ["Options must be unique."];
        }
        else options.Clear();

        var textual = type is FieldType.ShortText or FieldType.LongText;
        if (textual && i.MinLength > i.MaxLength) errors["minLength"] = ["Min length cannot exceed max length."];
        if (type == FieldType.Number && i.MinValue > i.MaxValue) errors["minValue"] = ["Min value cannot exceed max value."];
        if (errors.Count > 0) return errors;

        f.Label = i.Label.Trim(); f.Type = type; f.IsRequired = i.IsRequired; f.HelpText = i.HelpText?.Trim();
        f.OptionsJson = JsonHelper.FromList(options);
        f.MinLength = textual ? i.MinLength : null; f.MaxLength = textual ? i.MaxLength : null;
        f.MinValue = type == FieldType.Number ? i.MinValue : null; f.MaxValue = type == FieldType.Number ? i.MaxValue : null;
        return errors;
    }
}

