using EventManagementSystem.Common;
using EventManagementSystem.Models;

namespace EventManagementSystem.Services.Interfaces;

// ---- infrastructure ----
public interface IPasswordService { string Hash(string password); bool Verify(string hash, string password); }
public interface ITokenService { (string Token, DateTime Expires) Create(int id, string email, string role); }
public interface IFileService { Task<string> SaveImageAsync(IFormFile file, string folder); void Delete(string? url); }
public interface IEmailService { void Enqueue(string to, string subject, string htmlBody); }

// ---- application services (orgId always comes from the authenticated token, never from the client) ----
public interface IAuthService
{
    Task<Result<AuthResponse>> RegisterAsync(RegisterOrganizationForm form);
    Task<Result<AuthResponse>> LoginAsync(LoginRequest request);
    Task<Result<AdminAuthResponse>> AdminLoginAsync(LoginRequest request);
    Task LogoutAsync(string? jti, DateTime? expiresAtUtc);
    Task<Result<OrganizationDto>> GetProfileAsync(int orgId);
    Task<Result<OrganizationDto>> UpdateProfileAsync(int orgId, UpdateProfileForm form);
    Task<bool> IsTokenValidAsync(int id, string? role, string? jti);
}

public interface IDashboardService { Task<DashboardDto> GetAsync(int orgId); }

public interface IEventService
{
    Task<PagedResult<EventDto>> ListAsync(int orgId, EventStatus? status, string? search, string? timing, int page, int pageSize);
    Task<Result<EventDto>> GetAsync(int orgId, int id);
    Task<Result<EventDto>> CreateAsync(int orgId, EventInput input);
    Task<Result<EventDto>> UpdateAsync(int orgId, int id, EventInput input);
    Task<Result> DeleteAsync(int orgId, int id);
    Task<Result<EventDto>> PublishAsync(int orgId, int id);
    Task<Result<EventDto>> UnpublishAsync(int orgId, int id);
    Task<Result<EventDto>> CloseRegistrationsAsync(int orgId, int id);
    Task<Result<EventDto>> OpenRegistrationsAsync(int orgId, int id);
    Task<Result<EventDto>> CancelAsync(int orgId, int id);
    Task<Result<PublicEventDto>> PreviewAsync(int orgId, int id);
    Task<Result<EventDto>> SetBannerAsync(int orgId, int id, IFormFile file);
    Task<Result<EventDto>> SetLogoAsync(int orgId, int id, IFormFile file);
    Task<Result<ImageDto>> AddImageAsync(int orgId, int id, IFormFile file);
    Task<Result> DeleteImageAsync(int orgId, int id, int imageId);
}

public interface ILandingPageService
{
    TemplateDto[] GetTemplates();
    Task<Result<LandingPageEditorDto>> GetAsync(int orgId, int eventId);
    Task<Result<LandingPageDto>> UpdateAsync(int orgId, int eventId, LandingPageInput input);
    Task<Result<string>> UploadImageAsync(int orgId, int eventId, IFormFile file);
    Task<Result<SectionDto>> AddSectionAsync(int orgId, int eventId, SectionInput input);
    Task<Result<SectionDto>> UpdateSectionAsync(int orgId, int eventId, int sectionId, SectionInput input);
    Task<Result> DeleteSectionAsync(int orgId, int eventId, int sectionId);
    Task<Result<List<SectionDto>>> MoveSectionAsync(int orgId, int eventId, int sectionId, string direction);
    Task<Result<List<SectionDto>>> ReorderSectionsAsync(int orgId, int eventId, List<int> orderedIds);
}

public interface IFormFieldService
{
    FieldPresetDto[] GetPresets();
    Task<Result<List<FormFieldDto>>> ListAsync(int orgId, int eventId);
    Task<Result<FormFieldDto>> AddAsync(int orgId, int eventId, FormFieldInput input);
    Task<Result<FormFieldDto>> UpdateAsync(int orgId, int eventId, int fieldId, FormFieldInput input);
    Task<Result> DeleteAsync(int orgId, int eventId, int fieldId);
    Task<Result<List<FormFieldDto>>> ReorderAsync(int orgId, int eventId, List<int> orderedIds);
}

public interface ITicketService
{
    Task<Result<List<TicketDto>>> ListAsync(int orgId, int eventId);
    Task<Result<TicketDto>> AddAsync(int orgId, int eventId, TicketInput input);
    Task<Result<TicketDto>> UpdateAsync(int orgId, int eventId, int ticketId, TicketInput input);
    Task<Result> DeleteAsync(int orgId, int eventId, int ticketId);
    Task<Result<RegistrationSettingsDto>> GetSettingsAsync(int orgId, int eventId);
    Task<Result<RegistrationSettingsDto>> UpdateSettingsAsync(int orgId, int eventId, RegistrationSettingsInput input);
}

public interface IParticipantService
{
    Task<Result<PagedResult<ParticipantListItem>>> ListAsync(int orgId, int eventId, ParticipantFilter filter, int page, int pageSize);
    Task<Result<ParticipantDetail>> GetAsync(int orgId, int eventId, int registrationId);
    Task<Result> CancelRegistrationAsync(int orgId, int eventId, int registrationId);
    Task<Result<FileResultDto>> ExportCsvAsync(int orgId, int eventId, ParticipantFilter filter);
    Task<Result<EventStatsDto>> GetStatsAsync(int orgId, int eventId);
}

public interface IPublicEventService
{
    Task<Result<PublicEventDto>> GetEventAsync(string slug);
    Task<Result<ConfirmationDto>> RegisterAsync(string slug, RegistrationRequest request);
    Task<Result<ConfirmationDto>> GetConfirmationAsync(string code);
    Task<Result<FileResultDto>> GetTicketAsync(string code, bool download);
}

public interface IAdminService
{
    Task<AdminStatsDto> GetStatsAsync();
    Task<PagedResult<AdminOrgItem>> ListOrganizationsAsync(string? search, bool? isActive, int page, int pageSize);
    Task<Result> SetOrganizationActiveAsync(int id, bool active);
    Task<PagedResult<AdminEventItem>> ListEventsAsync(string? search, EventStatus? status, int? organizationId, bool? takenDown, int page, int pageSize);
    Task<Result> TakedownEventAsync(int id, string reason);
    Task<Result> RestoreEventAsync(int id);
}
