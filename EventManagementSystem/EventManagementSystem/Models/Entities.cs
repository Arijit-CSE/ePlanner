namespace EventManagementSystem.Models;

public static class Roles { public const string Organization = "Organization"; public const string Admin = "Admin"; }

public enum EventStatus { Draft, Published, Unpublished, Cancelled }
public enum FieldType { ShortText, LongText, Email, Phone, Number, Dropdown, Radio, Checkbox, Date }
public enum SectionType { About, Schedule, Speakers, Sponsors, Venue, Faqs, Contact, Custom }
public enum RegistrationStatus { Confirmed, Cancelled }

public class Organization
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";          // stored lower-case
    public string Phone { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string? LogoUrl { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<Event> Events { get; set; } = new();
}

public class AdminUser
{
    public int Id { get; set; }
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
}

public class RevokedToken
{
    public string Jti { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
}

public class Event
{
    public int Id { get; set; }
    public int OrganizationId { get; set; }
    public Organization Organization { get; set; } = null!;

    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public string? Description { get; set; }
    public string Category { get; set; } = "";
    public DateOnly Date { get; set; }
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public string? Venue { get; set; }
    public bool IsOnline { get; set; }
    public string? OnlineLink { get; set; }
    public string OrganizerName { get; set; } = "";
    public string ContactEmail { get; set; } = "";
    public string? ContactPhone { get; set; }

    public string? BannerUrl { get; set; }
    public string? LogoUrl { get; set; }
    public string? VideoUrl { get; set; }

    public EventStatus Status { get; set; } = EventStatus.Draft;
    public bool RegistrationsClosed { get; set; }
    public bool IsTakenDown { get; set; }            // set by platform admin
    public string? TakedownReason { get; set; }

    public int? MaxRegistrations { get; set; }
    public DateTime? RegistrationStart { get; set; } // UTC
    public DateTime? RegistrationEnd { get; set; }   // UTC
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public LandingPage? LandingPage { get; set; }
    public List<LandingSection> Sections { get; set; } = new();
    public List<EventImage> Images { get; set; } = new();
    public List<FormField> FormFields { get; set; } = new();
    public List<TicketCategory> TicketCategories { get; set; } = new();
    public List<Registration> Registrations { get; set; } = new();
}

public class EventImage
{
    public int Id { get; set; }
    public int EventId { get; set; }
    public Event Event { get; set; } = null!;
    public string Url { get; set; } = "";
    public int SortOrder { get; set; }
}

public class LandingPage
{
    public int Id { get; set; }
    public int EventId { get; set; }
    public Event Event { get; set; } = null!;
    public string Template { get; set; } = "classic";
    public string? Heading { get; set; }
    public string? Subheading { get; set; }
    public string HighlightsJson { get; set; } = "[]";
    public string PrimaryColor { get; set; } = "#4F46E5";
    public string SecondaryColor { get; set; } = "#0EA5E9";
    public string BackgroundColor { get; set; } = "#FFFFFF";
    public string TextColor { get; set; } = "#111827";
    public string FontFamily { get; set; } = "Inter";
}

public class LandingSection
{
    public int Id { get; set; }
    public int EventId { get; set; }
    public Event Event { get; set; } = null!;
    public SectionType Type { get; set; }
    public string Title { get; set; } = "";
    public string ContentJson { get; set; } = "{}";
    public bool IsVisible { get; set; } = true;
    public int SortOrder { get; set; }
}

public class FormField
{
    public int Id { get; set; }
    public int EventId { get; set; }
    public Event Event { get; set; } = null!;
    public string Label { get; set; } = "";
    public FieldType Type { get; set; }
    public bool IsRequired { get; set; }
    public string OptionsJson { get; set; } = "[]";
    public string? HelpText { get; set; }
    public int? MinLength { get; set; }
    public int? MaxLength { get; set; }
    public decimal? MinValue { get; set; }
    public decimal? MaxValue { get; set; }
    public int SortOrder { get; set; }
    /// "full_name" | "email" | "phone" – used to fill the searchable columns on Registration.
    public string? SystemKey { get; set; }
    public bool IsProtected => SystemKey is "full_name" or "email";
}

public class TicketCategory
{
    public int Id { get; set; }
    public int EventId { get; set; }
    public Event Event { get; set; } = null!;
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public int Quantity { get; set; }
    public int SortOrder { get; set; }
    public List<Registration> Registrations { get; set; } = new();
}

public class Registration
{
    public int Id { get; set; }
    public string Code { get; set; } = "";            // public registration ID, e.g. REG-7K3M9QXA
    public int EventId { get; set; }
    public Event Event { get; set; } = null!;
    public int TicketCategoryId { get; set; }
    public TicketCategory TicketCategory { get; set; } = null!;
    public string ParticipantName { get; set; } = "";
    public string Email { get; set; } = "";           // lower-case
    public string? Phone { get; set; }
    public RegistrationStatus Status { get; set; } = RegistrationStatus.Confirmed;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<RegistrationValue> Values { get; set; } = new();
}

/// One submitted answer. Label is a snapshot so exports survive later form edits.
public class RegistrationValue
{
    public int Id { get; set; }
    public int RegistrationId { get; set; }
    public Registration Registration { get; set; } = null!;
    public int? FieldId { get; set; }
    public string FieldLabel { get; set; } = "";
    public string Value { get; set; } = "";
}

