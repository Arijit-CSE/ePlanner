using EventManagementSystem.Common;
using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Helpers;
using EventManagementSystem.Services.Interfaces;
using System.Text.Json;

namespace EventManagementSystem.Services.Implementations;

/// Landing page builder: appearance, highlights and ordered sections.
/// Section content is schema-less JSON (plain text only; clients must HTML-escape on render).
public class LandingPageService(IEventRepository events, ILandingPageRepository pages, IUnitOfWork uow, IFileService files) : ILandingPageService
{
    public TemplateDto[] GetTemplates() => Mapper.Templates;

    public async Task<Result<LandingPageEditorDto>> GetAsync(int orgId, int eventId)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var page = await EnsurePageAsync(eventId);
        var sections = await pages.GetSectionsAsync(eventId);
        return new LandingPageEditorDto(Mapper.ToDto(page), sections.Select(Mapper.ToDto).ToList());
    }

    public async Task<Result<LandingPageDto>> UpdateAsync(int orgId, int eventId, LandingPageInput input)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        if (!Mapper.Templates.Any(t => t.Id == input.Template)) return Fail.Invalid("template", $"Unknown template. Use: {string.Join(", ", Mapper.Templates.Select(t => t.Id))}.");
        if (!Validation.Fonts.Contains(input.FontFamily)) return Fail.Invalid("fontFamily", $"Unsupported font. Use: {string.Join(", ", Validation.Fonts)}.");
        var highlights = (input.Highlights ?? []).Select(h => h.Trim()).Where(h => h.Length > 0).ToList();
        if (highlights.Count > 12 || highlights.Any(h => h.Length > 200)) return Fail.Invalid("highlights", "At most 12 highlights of 200 characters each.");

        var p = await EnsurePageAsync(eventId);
        p.Template = input.Template; p.Heading = input.Heading?.Trim(); p.Subheading = input.Subheading?.Trim();
        p.HighlightsJson = JsonHelper.FromList(highlights);
        p.PrimaryColor = input.PrimaryColor; p.SecondaryColor = input.SecondaryColor;
        p.BackgroundColor = input.BackgroundColor; p.TextColor = input.TextColor; p.FontFamily = input.FontFamily;
        await uow.SaveChangesAsync();
        return Mapper.ToDto(p);
    }

    public async Task<Result<string>> UploadImageAsync(int orgId, int eventId, IFormFile file)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        try { return await files.SaveImageAsync(file, "sections"); }
        catch (InvalidOperationException ex) { return Fail.Invalid("file", ex.Message); }
    }

    public async Task<Result<SectionDto>> AddSectionAsync(int orgId, int eventId, SectionInput input)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        if (input.Type is null) return Fail.Invalid("type", "Section type is required.");
        var (ok, json, error) = CheckContent(input);
        if (!ok) return Fail.Invalid("content", error!);
        var existing = await pages.GetSectionsAsync(eventId);
        if (existing.Count >= 30) return Fail.Invalid("sections", "A page can have at most 30 sections.");
        var s = new LandingSection
        {
            EventId = eventId,
            Type = input.Type.Value,
            Title = input.Title.Trim(),
            IsVisible = input.IsVisible,
            ContentJson = json,
            SortOrder = existing.Count == 0 ? 0 : existing.Max(x => x.SortOrder) + 1
        };
        pages.AddSection(s);
        await uow.SaveChangesAsync();
        return Result<SectionDto>.Created(Mapper.ToDto(s));
    }

    public async Task<Result<SectionDto>> UpdateSectionAsync(int orgId, int eventId, int sectionId, SectionInput input)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var s = await pages.GetSectionAsync(eventId, sectionId);
        if (s is null) return Fail.NotFound();
        var (ok, json, error) = CheckContent(input);
        if (!ok) return Fail.Invalid("content", error!);
        s.Title = input.Title.Trim(); s.IsVisible = input.IsVisible; s.ContentJson = json;
        await uow.SaveChangesAsync();
        return Mapper.ToDto(s);
    }

    public async Task<Result> DeleteSectionAsync(int orgId, int eventId, int sectionId)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var s = await pages.GetSectionAsync(eventId, sectionId);
        if (s is null) return Fail.NotFound();
        pages.RemoveSection(s);
        await uow.SaveChangesAsync();
        return Result.Success;
    }

    public async Task<Result<List<SectionDto>>> MoveSectionAsync(int orgId, int eventId, int sectionId, string direction)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        if (direction is not ("up" or "down")) return Fail.Invalid("direction", "Use 'up' or 'down'.");
        var list = await pages.GetSectionsAsync(eventId);
        var i = list.FindIndex(s => s.Id == sectionId);
        if (i < 0) return Fail.NotFound();
        var j = direction == "up" ? i - 1 : i + 1;
        if (j >= 0 && j < list.Count) (list[i], list[j]) = (list[j], list[i]);
        for (var k = 0; k < list.Count; k++) list[k].SortOrder = k;
        await uow.SaveChangesAsync();
        return list.Select(Mapper.ToDto).ToList();
    }

    public async Task<Result<List<SectionDto>>> ReorderSectionsAsync(int orgId, int eventId, List<int> orderedIds)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var list = await pages.GetSectionsAsync(eventId);
        if (orderedIds.Count != list.Count || !orderedIds.OrderBy(x => x).SequenceEqual(list.Select(s => s.Id).OrderBy(x => x)))
            return Fail.Invalid("orderedIds", "Provide every section id exactly once.");
        for (var k = 0; k < orderedIds.Count; k++) list.First(s => s.Id == orderedIds[k]).SortOrder = k;
        await uow.SaveChangesAsync();
        return list.OrderBy(s => s.SortOrder).Select(Mapper.ToDto).ToList();
    }

    private static (bool Ok, string Json, string? Error) CheckContent(SectionInput input)
    {
        if (input.Content.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null) return (true, "{}", null);
        if (input.Content.ValueKind is not (JsonValueKind.Object or JsonValueKind.Array)) return (false, "{}", "Content must be a JSON object or array.");
        var json = input.Content.GetRawText();
        return json.Length > 100_000 ? (false, "{}", "Content is too large.") : (true, json, null);
    }

    private async Task<LandingPage> EnsurePageAsync(int eventId)
    {
        var p = await pages.GetPageAsync(eventId);
        if (p is not null) return p;
        p = new LandingPage { EventId = eventId };
        pages.AddPage(p);
        await uow.SaveChangesAsync();
        return p;
    }
}
