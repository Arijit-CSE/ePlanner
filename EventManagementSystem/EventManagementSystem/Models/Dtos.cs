using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace EventManagementSystem.Models;

public static class Validation
{
    public const string PhonePattern = @"^\+?[0-9\s\-()]{7,20}$";
    public const string PasswordPattern = @"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,100}$";
    public const string SlugPattern = @"^[a-z0-9]+(-[a-z0-9]+)*$";
    public const string ColorPattern = @"^#[0-9A-Fa-f]{6}$";
    public static readonly string[] Fonts =
        ["Inter", "Roboto", "Poppins", "Open Sans", "Montserrat", "Lato", "Nunito", "Playfair Display", "Merriweather"];
}

// ---------- Auth ----------
public class RegisterOrganizationForm
{
    [Required, StringLength(150, MinimumLength = 2)] public string Name { get; set; } = "";
    [Required, EmailAddress, StringLength(200)] public string Email { get; set; } = "";
    [Required, RegularExpression(Validation.PhonePattern, ErrorMessage = "Enter a valid phone number.")] public string Phone { get; set; } = "";
    [Required, RegularExpression(Validation.PasswordPattern, ErrorMessage = "Password must be 8+ characters with upper-case, lower-case and a digit.")] public string Password { get; set; } = "";
    [StringLength(2000)] public string? Description { get; set; }
    public IFormFile? Logo { get; set; }
}
public class UpdateProfileForm
{
    [Required, StringLength(150, MinimumLength = 2)] public string Name { get; set; } = "";
    [Required, RegularExpression(Validation.PhonePattern)] public string Phone { get; set; } = "";
    [StringLength(2000)] public string? Description { get; set; }
    public IFormFile? Logo { get; set; }
}
public class LoginRequest
{
    [Required, EmailAddress] public string Email { get; set; } = "";
    [Required] public string Password { get; set; } = "";
}
public record OrganizationDto(int Id, string Name, string Email, string Phone, string? LogoUrl, string? Description, bool IsActive, DateTime CreatedAt);
public record AuthResponse(string Token, DateTime ExpiresAt, OrganizationDto Organization);
public record AdminAuthResponse(string Token, DateTime ExpiresAt, string Email);

// ---------- Events ----------
public class EventInput
{
    [Required, StringLength(200, MinimumLength = 3)] public string Name { get; set; } = "";
    [StringLength(5000)] public string? Description { get; set; }
    [Required, StringLength(80)] public string Category { get; set; } = "";
    [Required] public DateOnly? Date { get; set; }
    [Required] public TimeOnly? StartTime { get; set; }
    [Required] public TimeOnly? EndTime { get; set; }
    [StringLength(300)] public string? Venue { get; set; }
    public bool IsOnline { get; set; }
    [Url, StringLength(500)] public string? OnlineLink { get; set; }
    [Required, StringLength(150)] public string OrganizerName { get; set; } = "";
    [Required, EmailAddress, StringLength(200)] public string ContactEmail { get; set; } = "";
    [RegularExpression(Validation.PhonePattern, ErrorMessage = "Enter a valid phone number.")] public string? ContactPhone { get; set; }
    [Url, StringLength(500)] public string? VideoUrl { get; set; }
    [RegularExpression(Validation.SlugPattern, ErrorMessage = "Use lower-case letters, digits and hyphens."), StringLength(80, MinimumLength = 3)] public string? Slug { get; set; }
}
public record ImageDto(int Id, string Url, int SortOrder);
public record EventDto(int Id, string Name, string Slug, string PublicUrl, string? Description, string Category,
    DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, string? Venue, bool IsOnline, string? OnlineLink,
    string OrganizerName, string ContactEmail, string? ContactPhone, string? BannerUrl, string? LogoUrl, string? VideoUrl,
    EventStatus Status, bool RegistrationsClosed, bool IsTakenDown, string? TakedownReason,
    int? MaxRegistrations, DateTime? RegistrationStart, DateTime? RegistrationEnd,
    int RegistrationCount, DateTime CreatedAt, List<ImageDto> Images);

public record PagedResult<T>(List<T> Items, int Page, int PageSize, int Total);

// ---------- Landing page ----------
public class LandingPageInput
{
    [StringLength(200)] public string? Heading { get; set; }
    [StringLength(300)] public string? Subheading { get; set; }
    [Required] public string Template { get; set; } = "classic";
    public List<string>? Highlights { get; set; }
    [Required, RegularExpression(Validation.ColorPattern)] public string PrimaryColor { get; set; } = "#4F46E5";
    [Required, RegularExpression(Validation.ColorPattern)] public string SecondaryColor { get; set; } = "#0EA5E9";
    [Required, RegularExpression(Validation.ColorPattern)] public string BackgroundColor { get; set; } = "#FFFFFF";
    [Required, RegularExpression(Validation.ColorPattern)] public string TextColor { get; set; } = "#111827";
    [Required] public string FontFamily { get; set; } = "Inter";
}
public record LandingPageDto(string Template, string? Heading, string? Subheading, List<string> Highlights,
    string PrimaryColor, string SecondaryColor, string BackgroundColor, string TextColor, string FontFamily);
public class SectionInput
{
    public SectionType? Type { get; set; }   // required on create, ignored on update
    [Required, StringLength(150)] public string Title { get; set; } = "";
    public bool IsVisible { get; set; } = true;
    public JsonElement Content { get; set; }
}
public record SectionDto(int Id, SectionType Type, string Title, bool IsVisible, int SortOrder, JsonElement Content);
public record LandingPageEditorDto(LandingPageDto Page, List<SectionDto> Sections);
public record TemplateDto(string Id, string Name, string Description, string PrimaryColor, string SecondaryColor, string BackgroundColor, string TextColor, string FontFamily);

// ---------- Form builder ----------
public class FormFieldInput
{
    [Required, StringLength(100, MinimumLength = 1)] public string Label { get; set; } = "";
    [Required] public FieldType? Type { get; set; }
    public bool IsRequired { get; set; }
    public List<string>? Options { get; set; }
    [StringLength(200)] public string? HelpText { get; set; }
    [Range(0, 5000)] public int? MinLength { get; set; }
    [Range(1, 5000)] public int? MaxLength { get; set; }
    public decimal? MinValue { get; set; }
    public decimal? MaxValue { get; set; }
}
public record FormFieldDto(int Id, string Label, FieldType Type, bool IsRequired, List<string> Options, string? HelpText,
    int? MinLength, int? MaxLength, decimal? MinValue, decimal? MaxValue, int SortOrder, bool IsProtected);
public record FieldPresetDto(string Label, FieldType Type, bool IsRequired, List<string> Options);

// ---------- Tickets ----------
public class TicketInput
{
    [Required, StringLength(100, MinimumLength = 1)] public string Name { get; set; } = "";
    [StringLength(500)] public string? Description { get; set; }
    [Required, Range(1, 1_000_000)] public int? Quantity { get; set; }
}
public class RegistrationSettingsInput
{
    [Range(1, 1_000_000)] public int? MaxRegistrations { get; set; }
    public DateTimeOffset? RegistrationStart { get; set; }
    public DateTimeOffset? RegistrationEnd { get; set; }
}
public record TicketDto(int Id, string Name, string? Description, int Quantity, int Registered, int Remaining, int SortOrder);
public record RegistrationSettingsDto(int? MaxRegistrations, DateTime? RegistrationStart, DateTime? RegistrationEnd, int TotalSeats, int Registered, int SeatsRemaining, bool RegistrationsClosed);

// ---------- Public + registration ----------
public record PublicOrganizerDto(string OrganizationName, string? OrganizationLogoUrl, string OrganizerName, string ContactEmail, string? ContactPhone);
public record PublicTicketDto(int Id, string Name, string? Description, int Remaining, bool SoldOut);
public record RegistrationStatusDto(bool IsOpen, string? Reason, int SeatsRemaining, int TotalSeats, DateTime? StartsAt, DateTime? EndsAt);
public record PublicEventDto(string Slug, string PublicUrl, string Name, string? Description, string Category, DateOnly Date, TimeOnly StartTime, TimeOnly EndTime,
    bool IsOnline, string? Venue, string? VideoUrl, string? BannerUrl, string? LogoUrl, List<ImageDto> Gallery,
    PublicOrganizerDto Organizer, LandingPageDto Page, List<SectionDto> Sections, List<FormFieldDto> FormFields,
    List<PublicTicketDto> Tickets, RegistrationStatusDto Registration, bool IsPreview);

public class AnswerInput
{
    public int FieldId { get; set; }
    public string? Value { get; set; }
    public List<string>? Values { get; set; }   // for checkbox fields
}
public class RegistrationRequest
{
    [Required] public int? TicketCategoryId { get; set; }
    [Required] public List<AnswerInput> Answers { get; set; } = new();
}
public record ConfirmationDto(string RegistrationId, string EventName, string EventSlug, DateOnly Date, TimeOnly StartTime, TimeOnly EndTime,
    string? Venue, bool IsOnline, string? OnlineLink, string TicketCategory, string ParticipantName, string Email,
    DateTime RegisteredAt, string Status, string TicketQrUrl);

// ---------- Participants / stats / dashboard ----------
public record ParticipantListItem(int Id, string RegistrationId, string Name, string Email, string? Phone, int TicketCategoryId, string TicketCategory, string Status, DateTime RegisteredAt);
public record AnswerDto(string Label, string Value);
public record ParticipantDetail(int Id, string RegistrationId, string Name, string Email, string? Phone, int TicketCategoryId, string TicketCategory, string Status, DateTime RegisteredAt, List<AnswerDto> Answers);
public record CategoryStat(int TicketCategoryId, string Name, int Quantity, int Registered, int Remaining);
public record DayCount(DateOnly Date, int Count);
public record EventStatsDto(int TotalRegistrations, int Cancelled, int TotalSeats, int SeatsRemaining, List<CategoryStat> PerCategory, List<DayCount> RegistrationsOverTime);
public record RecentRegistrationDto(string RegistrationId, string ParticipantName, string Email, int EventId, string EventName, string TicketCategory, DateTime RegisteredAt);
public record DashboardEventItem(int Id, string Name, string Slug, DateOnly Date, EventStatus Status, int RegistrationCount);
public record DashboardDto(int TotalEvents, int ActiveEvents, int TotalRegistrations, List<DashboardEventItem> UpcomingEvents, List<DashboardEventItem> PastEvents, List<RecentRegistrationDto> RecentRegistrations);

// ---------- Admin ----------
public record AdminOrgItem(int Id, string Name, string Email, string Phone, bool IsActive, DateTime CreatedAt, int EventCount, int RegistrationCount);
public record AdminEventItem(int Id, string Name, string Slug, int OrganizationId, string OrganizationName, DateOnly Date, EventStatus Status, bool IsTakenDown, string? TakedownReason, int RegistrationCount);
public record AdminStatsDto(int Organizations, int ActiveOrganizations, int Events, int PublishedEvents, int TotalRegistrations);
public class TakedownRequest { [Required, StringLength(500, MinimumLength = 3)] public string Reason { get; set; } = ""; }

// ---------- Shared service/repository contracts ----------
public record ParticipantFilter(string? Search, int? TicketCategoryId, DateOnly? From, DateOnly? To, RegistrationStatus? Status);
public record FileResultDto(byte[] Bytes, string ContentType, string? FileName);
public record EventWithCount(Event Event, int RegistrationCount);

