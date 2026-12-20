using EventManagementSystem.Models;

namespace EventManagementSystem.Services.Helpers;

public static class Mapper
{
    public static string PublicUrl(string baseUrl, string slug) => $"{baseUrl.TrimEnd('/')}/event/{slug}";

    public static OrganizationDto ToDto(Organization o) => new(o.Id, o.Name, o.Email, o.Phone, o.LogoUrl, o.Description, o.IsActive, o.CreatedAt);

    public static EventDto ToDto(Event e, int regCount, string baseUrl) => new(
        e.Id, e.Name, e.Slug, PublicUrl(baseUrl, e.Slug), e.Description, e.Category, e.Date, e.StartTime, e.EndTime,
        e.Venue, e.IsOnline, e.OnlineLink, e.OrganizerName, e.ContactEmail, e.ContactPhone, e.BannerUrl, e.LogoUrl, e.VideoUrl,
        e.Status, e.RegistrationsClosed, e.IsTakenDown, e.TakedownReason, e.MaxRegistrations, e.RegistrationStart, e.RegistrationEnd,
        regCount, e.CreatedAt, e.Images.OrderBy(i => i.SortOrder).Select(i => new ImageDto(i.Id, i.Url, i.SortOrder)).ToList());

    public static LandingPageDto ToDto(LandingPage p) => new(p.Template, p.Heading, p.Subheading, JsonHelper.ToList(p.HighlightsJson),
        p.PrimaryColor, p.SecondaryColor, p.BackgroundColor, p.TextColor, p.FontFamily);

    public static SectionDto ToDto(LandingSection s) => new(s.Id, s.Type, s.Title, s.IsVisible, s.SortOrder, JsonHelper.ToElement(s.ContentJson));

    public static FormFieldDto ToDto(FormField f) => new(f.Id, f.Label, f.Type, f.IsRequired, JsonHelper.ToList(f.OptionsJson), f.HelpText,
        f.MinLength, f.MaxLength, f.MinValue, f.MaxValue, f.SortOrder, f.IsProtected);

    public static TicketDto ToDto(TicketCategory t, int registered) => new(t.Id, t.Name, t.Description, t.Quantity, registered, Math.Max(0, t.Quantity - registered), t.SortOrder);

    public static readonly TemplateDto[] Templates =
    [
        new("classic", "Classic", "Banner on top, centered content, clear sections.", "#4F46E5", "#0EA5E9", "#FFFFFF", "#111827", "Inter"),
        new("modern", "Modern", "Bold full-width hero with a dark theme and accent colours.", "#F97316", "#EC4899", "#0F172A", "#F8FAFC", "Poppins"),
        new("minimal", "Minimal", "Clean, text-first layout with lots of whitespace.", "#111827", "#6B7280", "#FAFAF9", "#1C1917", "Merriweather"),
        new("aurora", "Aurora", "A colorful, centered hero with soft gradient accents.", "#7C3AED", "#06B6D4", "#F5F3FF", "#1E1B4B", "Poppins"),
        new("split", "Split", "A balanced two-column hero with event details beside the banner.", "#0F766E", "#F59E0B", "#F8FAFC", "#0F172A", "Inter"),
        new("editorial", "Editorial", "A refined, typography-led page with an inset event banner.", "#9A3412", "#BE123C", "#FFFBEB", "#292524", "Playfair Display"),
    ];
}

