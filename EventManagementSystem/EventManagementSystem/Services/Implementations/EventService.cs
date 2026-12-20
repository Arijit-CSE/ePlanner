using EventManagementSystem.Common;
using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Helpers;
using EventManagementSystem.Services.Infrastructure;
using EventManagementSystem.Services.Interfaces;
using Microsoft.Extensions.Options;

namespace EventManagementSystem.Services.Implementations;

public class EventService(IEventRepository events, IRegistrationRepository registrations, IUnitOfWork uow, IFileService files,
    IOptions<AppOptions> app, PublicPageBuilder pages) : IEventService
{
    private string BaseUrl => app.Value.PublicBaseUrl;

    public async Task<PagedResult<EventDto>> ListAsync(int orgId, EventStatus? status, string? search, string? timing, int page, int pageSize)
    {
        page = Math.Max(1, page); pageSize = Math.Clamp(pageSize, 1, 100);
        var (rows, total) = await events.ListOwnedAsync(orgId, status, search, timing, DateOnly.FromDateTime(DateTime.UtcNow), page, pageSize);
        return new PagedResult<EventDto>(rows.Select(r => Mapper.ToDto(r.Event, r.RegistrationCount, BaseUrl)).ToList(), page, pageSize, total);
    }

    public async Task<Result<EventDto>> GetAsync(int orgId, int id)
    {
        var ev = await events.GetOwnedAsync(orgId, id, withImages: true);
        if (ev is null) return Fail.NotFound();
        return await ToDtoAsync(ev);
    }

    /// Step 1 of the creation flow: also scaffolds the default landing page, sections and registration form.
    public async Task<Result<EventDto>> CreateAsync(int orgId, EventInput input)
    {
        var errors = Validate(input, isCreate: true);
        if (errors.Count > 0) return Fail.Invalid(errors);

        var ev = new Event { OrganizationId = orgId, Status = EventStatus.Draft };
        Apply(ev, input);
        ev.Slug = await UniqueSlugAsync(input.Slug ?? Slugger.Slugify(input.Name), null, explicitSlug: input.Slug is not null);
        if (ev.Slug == "") return Fail.Invalid("slug", "This URL is already taken.");

        ev.LandingPage = new LandingPage { Heading = ev.Name, Subheading = ev.Category };
        ev.Sections.AddRange(
        [
            Section(SectionType.About, "About the Event", new { text = ev.Description ?? "" }, 0),
            Section(SectionType.Schedule, "Event Schedule", new { items = Array.Empty<object>() }, 1),
            Section(SectionType.Venue, "Venue Details", new { address = ev.Venue ?? "", mapUrl = "", notes = "" }, 2),
            Section(SectionType.Contact, "Contact Information", new { email = ev.ContactEmail, phone = ev.ContactPhone ?? "", website = "" }, 3),
        ]);
        ev.FormFields.AddRange(
        [
            new FormField { Label = "Full Name", Type = FieldType.ShortText, IsRequired = true, SystemKey = "full_name", SortOrder = 0, MaxLength = 150 },
            new FormField { Label = "Email", Type = FieldType.Email, IsRequired = true, SystemKey = "email", SortOrder = 1 },
            new FormField { Label = "Phone", Type = FieldType.Phone, IsRequired = true, SystemKey = "phone", SortOrder = 2 },
        ]);
        events.Add(ev);
        await uow.SaveChangesAsync();
        return Result<EventDto>.Created(Mapper.ToDto(ev, 0, BaseUrl));
    }

    public async Task<Result<EventDto>> UpdateAsync(int orgId, int id, EventInput input)
    {
        var ev = await events.GetOwnedAsync(orgId, id, withImages: true);
        if (ev is null) return Fail.NotFound();
        if (ev.Status == EventStatus.Cancelled) return Fail.Conflict("A cancelled event cannot be edited.");
        var errors = Validate(input, isCreate: false);
        if (errors.Count > 0) return Fail.Invalid(errors);

        if (input.Slug is not null && input.Slug != ev.Slug)
        {
            if (ev.Status == EventStatus.Published) return Fail.Invalid("slug", "Unpublish the event before changing its public URL.");
            var s = await UniqueSlugAsync(input.Slug, ev.Id, explicitSlug: true);
            if (s == "") return Fail.Invalid("slug", "This URL is already taken.");
            ev.Slug = s;
        }
        Apply(ev, input);
        await uow.SaveChangesAsync();
        return await ToDtoAsync(ev);
    }

    /// Permanently deletes the event with all registrations. Use CancelAsync to keep history.
    public async Task<Result> DeleteAsync(int orgId, int id)
    {
        var ev = await events.GetOwnedAsync(orgId, id);
        if (ev is null) return Fail.NotFound();
        var urls = await events.GetImageUrlsAsync(id);
        urls.Add(ev.BannerUrl ?? ""); urls.Add(ev.LogoUrl ?? "");
        await uow.ExecuteInTransactionAsync(async () =>
        {
            await registrations.DeleteByEventAsync(id);
            events.Remove(ev);
            await uow.SaveChangesAsync();
        });
        urls.ForEach(files.Delete);
        return Result.Success;
    }

    public async Task<Result<EventDto>> PublishAsync(int orgId, int id)
    {
        var ev = await events.GetOwnedAsync(orgId, id, withImages: true, withTickets: true);
        if (ev is null) return Fail.NotFound();
        if (ev.IsTakenDown) return Fail.Conflict("This event was taken down by the platform administrator.", ev.TakedownReason);
        if (ev.Status == EventStatus.Cancelled) return Fail.Conflict("A cancelled event cannot be published.");
        if (!ev.TicketCategories.Any()) return Fail.Invalid("tickets", "Add at least one ticket category before publishing.");
        if (ev.Date < DateOnly.FromDateTime(DateTime.UtcNow)) return Fail.Invalid("date", "The event date is in the past.");
        ev.Status = EventStatus.Published;
        await uow.SaveChangesAsync();
        return await ToDtoAsync(ev);
    }

    public Task<Result<EventDto>> UnpublishAsync(int orgId, int id) => SetStateAsync(orgId, id, e => { if (e.Status == EventStatus.Published) e.Status = EventStatus.Unpublished; });
    public Task<Result<EventDto>> CloseRegistrationsAsync(int orgId, int id) => SetStateAsync(orgId, id, e => e.RegistrationsClosed = true);
    public Task<Result<EventDto>> OpenRegistrationsAsync(int orgId, int id) => SetStateAsync(orgId, id, e => e.RegistrationsClosed = false);
    public Task<Result<EventDto>> CancelAsync(int orgId, int id) => SetStateAsync(orgId, id, e => { e.Status = EventStatus.Cancelled; e.RegistrationsClosed = true; });

    private async Task<Result<EventDto>> SetStateAsync(int orgId, int id, Action<Event> change)
    {
        var ev = await events.GetOwnedAsync(orgId, id, withImages: true);
        if (ev is null) return Fail.NotFound();
        if (ev.Status == EventStatus.Cancelled) return Fail.Conflict("The event is already cancelled.");
        change(ev);
        await uow.SaveChangesAsync();
        return await ToDtoAsync(ev);
    }

    public async Task<Result<PublicEventDto>> PreviewAsync(int orgId, int id)
    {
        var ev = await events.GetForPageOwnedAsync(orgId, id);
        if (ev is null) return Fail.NotFound();
        return await pages.BuildAsync(ev, preview: true);
    }

    public Task<Result<EventDto>> SetBannerAsync(int orgId, int id, IFormFile file) =>
        SetImageAsync(orgId, id, file, "banners", (e, u) => { var old = e.BannerUrl; e.BannerUrl = u; return old; });
    public Task<Result<EventDto>> SetLogoAsync(int orgId, int id, IFormFile file) =>
        SetImageAsync(orgId, id, file, "event-logos", (e, u) => { var old = e.LogoUrl; e.LogoUrl = u; return old; });

    private async Task<Result<EventDto>> SetImageAsync(int orgId, int id, IFormFile file, string folder, Func<Event, string, string?> set)
    {
        var ev = await events.GetOwnedAsync(orgId, id, withImages: true);
        if (ev is null) return Fail.NotFound();
        string url;
        try { url = await files.SaveImageAsync(file, folder); }
        catch (InvalidOperationException ex) { return Fail.Invalid("file", ex.Message); }
        files.Delete(set(ev, url));
        await uow.SaveChangesAsync();
        return await ToDtoAsync(ev);
    }

    public async Task<Result<ImageDto>> AddImageAsync(int orgId, int id, IFormFile file)
    {
        var ev = await events.GetOwnedAsync(orgId, id, withImages: true);
        if (ev is null) return Fail.NotFound();
        if (ev.Images.Count >= 10) return Fail.Invalid("file", "You can upload at most 10 gallery images.");
        string url;
        try { url = await files.SaveImageAsync(file, "gallery"); }
        catch (InvalidOperationException ex) { return Fail.Invalid("file", ex.Message); }
        var img = new EventImage { EventId = id, Url = url, SortOrder = ev.Images.Count == 0 ? 0 : ev.Images.Max(i => i.SortOrder) + 1 };
        events.AddImage(img);
        await uow.SaveChangesAsync();
        return new ImageDto(img.Id, img.Url, img.SortOrder);
    }

    public async Task<Result> DeleteImageAsync(int orgId, int id, int imageId)
    {
        if (!await events.ExistsOwnedAsync(orgId, id)) return Fail.NotFound();
        var img = await events.GetImageAsync(id, imageId);
        if (img is null) return Fail.NotFound();
        events.RemoveImage(img);
        await uow.SaveChangesAsync();
        files.Delete(img.Url);
        return Result.Success;
    }

    // ---------- helpers ----------
    private async Task<EventDto> ToDtoAsync(Event ev) => Mapper.ToDto(ev, await registrations.CountConfirmedAsync(ev.Id), BaseUrl);

    private static Dictionary<string, string[]> Validate(EventInput i, bool isCreate)
    {
        var errors = new Dictionary<string, string[]>();
        if (i.EndTime <= i.StartTime) errors["endTime"] = ["End time must be after start time."];
        if (isCreate && i.Date < DateOnly.FromDateTime(DateTime.UtcNow)) errors["date"] = ["Event date cannot be in the past."];
        if (!i.IsOnline && string.IsNullOrWhiteSpace(i.Venue)) errors["venue"] = ["Venue is required for offline events."];
        return errors;
    }

    private static void Apply(Event e, EventInput i)
    {
        e.Name = i.Name.Trim(); e.Description = i.Description?.Trim(); e.Category = i.Category.Trim();
        e.Date = i.Date!.Value; e.StartTime = i.StartTime!.Value; e.EndTime = i.EndTime!.Value;
        e.IsOnline = i.IsOnline; e.Venue = i.Venue?.Trim(); e.OnlineLink = i.IsOnline ? i.OnlineLink : null;
        e.OrganizerName = i.OrganizerName.Trim(); e.ContactEmail = i.ContactEmail.Trim(); e.ContactPhone = i.ContactPhone?.Trim();
        e.VideoUrl = i.VideoUrl;
    }

    private async Task<string> UniqueSlugAsync(string baseSlug, int? excludeId, bool explicitSlug)
    {
        if (!await events.SlugTakenAsync(baseSlug, excludeId)) return baseSlug;
        if (explicitSlug) return "";   // the organizer asked for this exact URL
        for (var n = 2; n < 50; n++) if (!await events.SlugTakenAsync($"{baseSlug}-{n}", excludeId)) return $"{baseSlug}-{n}";
        return $"{baseSlug}-{Slugger.RandomCode(5).ToLower()}";
    }

    private static LandingSection Section(SectionType t, string title, object content, int order) =>
        new() { Type = t, Title = title, ContentJson = System.Text.Json.JsonSerializer.Serialize(content), SortOrder = order };
}
