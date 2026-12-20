using EventManagementSystem.Models;

namespace EventManagementSystem.Repositories;


public interface IUnitOfWork
{
    Task<int> SaveChangesAsync();
    Task ExecuteInTransactionAsync(Func<Task> work);
}

public interface IOrganizationRepository
{
    Task<Organization?> GetByIdAsync(int id);
    Task<Organization?> GetByEmailAsync(string email);
    Task<bool> EmailExistsAsync(string email);
    Task<bool> IsActiveAsync(int id);
    void Add(Organization org);
    Task<int> CountAsync(bool? isActive = null);
    Task<(List<AdminOrgItem> Items, int Total)> SearchForAdminAsync(string? search, bool? isActive, int page, int pageSize);
}

public interface IAdminRepository
{
    Task<AdminUser?> GetByEmailAsync(string email);
    Task<AdminUser?> GetFirstAsync();
    Task<bool> ExistsAsync(int id);
    void Add(AdminUser admin);
}

public interface IRevokedTokenRepository
{
    Task<bool> IsRevokedAsync(string jti);
    Task AddIfMissingAsync(string jti, DateTime expiresAt);
    Task PurgeExpiredAsync();
}

public interface IEventRepository
{
    // organization-scoped access (tenant isolation lives here: every query filters by orgId)
    Task<Event?> GetOwnedAsync(int orgId, int id, bool withImages = false, bool withTickets = false);
    Task<bool> ExistsOwnedAsync(int orgId, int id);
    Task<(List<EventWithCount> Items, int Total)> ListOwnedAsync(int orgId, EventStatus? status, string? search, string? timing, DateOnly today, int page, int pageSize);
    Task<int> CountOwnedAsync(int orgId);
    Task<int> CountActiveOwnedAsync(int orgId, DateOnly today);
    Task<List<DashboardEventItem>> UpcomingOwnedAsync(int orgId, DateOnly today, int take);
    Task<List<DashboardEventItem>> PastOwnedAsync(int orgId, DateOnly today, int take);

    // public / platform access
    Task<Event?> GetByIdAsync(int id);
    Task<bool> SlugTakenAsync(string slug, int? excludeId);
    Task<Event?> GetForPageBySlugAsync(string slug);
    Task<Event?> GetForPageOwnedAsync(int orgId, int id);
    Task<Event?> GetForRegistrationBySlugAsync(string slug);
    Task<int> CountAsync();
    Task<int> CountPublishedAsync();
    Task<(List<AdminEventItem> Items, int Total)> SearchForAdminAsync(string? search, EventStatus? status, int? organizationId, bool? takenDown, int page, int pageSize);

    void Add(Event e);
    void Remove(Event e);

    // gallery
    Task<List<string>> GetImageUrlsAsync(int eventId);
    Task<EventImage?> GetImageAsync(int eventId, int imageId);
    void AddImage(EventImage image);
    void RemoveImage(EventImage image);
}

public interface IRegistrationRepository
{
    Task<int> CountConfirmedAsync(int eventId);
    Task<int> CountCancelledAsync(int eventId);
    Task<Dictionary<int, int>> CountConfirmedByCategoryAsync(int eventId);
    Task<int> CountConfirmedForOrgAsync(int orgId);
    Task<int> CountConfirmedTotalAsync();
    Task<List<RecentRegistrationDto>> RecentForOrgAsync(int orgId, int take);
    Task<List<DateTime>> GetConfirmedDatesAsync(int eventId);

    Task<bool> EmailRegisteredAsync(int eventId, string email);
    Task<bool> CodeExistsAsync(string code);
    Task<bool> ConfirmedCodeExistsAsync(string code);
    Task<Registration?> GetConfirmedByCodeAsync(string code);   // with Event + TicketCategory

    Task<(List<ParticipantListItem> Items, int Total)> SearchAsync(int eventId, ParticipantFilter filter, int page, int pageSize);
    Task<List<Registration>> GetFilteredWithValuesAsync(int eventId, ParticipantFilter filter);
    Task<Registration?> GetWithDetailsAsync(int eventId, int registrationId);
    Task<Registration?> GetTrackedAsync(int eventId, int registrationId);

    void Add(Registration registration);
    Task DeleteByEventAsync(int eventId);
}

public interface ILandingPageRepository
{
    Task<LandingPage?> GetPageAsync(int eventId);
    void AddPage(LandingPage page);
    Task<List<LandingSection>> GetSectionsAsync(int eventId);
    Task<LandingSection?> GetSectionAsync(int eventId, int sectionId);
    void AddSection(LandingSection section);
    void RemoveSection(LandingSection section);
}

public interface IFormFieldRepository
{
    Task<List<FormField>> GetByEventAsync(int eventId);
    Task<FormField?> GetAsync(int eventId, int fieldId);
    void Add(FormField field);
    void Remove(FormField field);
}

public interface ITicketRepository
{
    Task<List<TicketCategory>> GetByEventAsync(int eventId);
    Task<TicketCategory?> GetAsync(int eventId, int ticketId);
    Task<bool> NameExistsAsync(int eventId, string name, int? excludeId);
    Task<bool> HasRegistrationsAsync(int ticketId);
    Task<int> TotalQuantityAsync(int eventId);
    void Add(TicketCategory ticket);
    void Remove(TicketCategory ticket);
}
