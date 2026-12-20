using EventManagementSystem.Data;
using EventManagementSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace EventManagementSystem.Repositories;

public class UnitOfWork(AppDbContext db) : IUnitOfWork
{
    public Task<int> SaveChangesAsync() => db.SaveChangesAsync();
    public async Task ExecuteInTransactionAsync(Func<Task> work)
    {
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();
            await work();
            await tx.CommitAsync();
        });
    }
}

public class OrganizationRepository(AppDbContext db) : IOrganizationRepository
{
    public Task<Organization?> GetByIdAsync(int id) => db.Organizations.FirstOrDefaultAsync(o => o.Id == id);
    public Task<Organization?> GetByEmailAsync(string email) => db.Organizations.FirstOrDefaultAsync(o => o.Email == email);
    public Task<bool> EmailExistsAsync(string email) => db.Organizations.AnyAsync(o => o.Email == email);
    public Task<bool> IsActiveAsync(int id) => db.Organizations.AnyAsync(o => o.Id == id && o.IsActive);
    public void Add(Organization org) => db.Organizations.Add(org);
    public Task<int> CountAsync(bool? isActive = null) =>
        isActive is null ? db.Organizations.CountAsync() : db.Organizations.CountAsync(o => o.IsActive == isActive);

    public async Task<(List<AdminOrgItem> Items, int Total)> SearchForAdminAsync(string? search, bool? isActive, int page, int pageSize)
    {
        var q = db.Organizations.AsQueryable();
        if (!string.IsNullOrWhiteSpace(search)) { var s = search.Trim().ToLower(); q = q.Where(o => o.Name.ToLower().Contains(s) || o.Email.Contains(s)); }
        if (isActive is not null) q = q.Where(o => o.IsActive == isActive);
        var total = await q.CountAsync();
        var items = await q.OrderByDescending(o => o.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(o => new AdminOrgItem(o.Id, o.Name, o.Email, o.Phone, o.IsActive, o.CreatedAt, o.Events.Count,
                o.Events.SelectMany(e => e.Registrations).Count(r => r.Status == RegistrationStatus.Confirmed))).ToListAsync();
        return (items, total);
    }
}

public class AdminRepository(AppDbContext db) : IAdminRepository
{
    public Task<AdminUser?> GetByEmailAsync(string email) => db.Admins.FirstOrDefaultAsync(a => a.Email == email);
    public Task<AdminUser?> GetFirstAsync() => db.Admins.OrderBy(a => a.Id).FirstOrDefaultAsync();
    public Task<bool> ExistsAsync(int id) => db.Admins.AnyAsync(a => a.Id == id);
    public void Add(AdminUser admin) => db.Admins.Add(admin);
}

public class RevokedTokenRepository(AppDbContext db) : IRevokedTokenRepository
{
    public Task<bool> IsRevokedAsync(string jti) => db.RevokedTokens.AnyAsync(t => t.Jti == jti);
    public async Task AddIfMissingAsync(string jti, DateTime expiresAt)
    {
        if (!await db.RevokedTokens.AnyAsync(t => t.Jti == jti)) db.RevokedTokens.Add(new RevokedToken { Jti = jti, ExpiresAt = expiresAt });
    }
    public Task PurgeExpiredAsync() => db.RevokedTokens.Where(t => t.ExpiresAt < DateTime.UtcNow).ExecuteDeleteAsync();
}

public class EventRepository(AppDbContext db) : IEventRepository
{
    private IQueryable<Event> Owned(int orgId) => db.Events.Where(e => e.OrganizationId == orgId);

    public Task<Event?> GetOwnedAsync(int orgId, int id, bool withImages = false, bool withTickets = false)
    {
        var q = Owned(orgId);
        if (withImages) q = q.Include(e => e.Images);
        if (withTickets) q = q.Include(e => e.TicketCategories);
        return q.FirstOrDefaultAsync(e => e.Id == id);
    }
    public Task<bool> ExistsOwnedAsync(int orgId, int id) => Owned(orgId).AnyAsync(e => e.Id == id);

    public async Task<(List<EventWithCount> Items, int Total)> ListOwnedAsync(int orgId, EventStatus? status, string? search, string? timing, DateOnly today, int page, int pageSize)
    {
        var q = Owned(orgId);
        if (status is not null) q = q.Where(e => e.Status == status);
        if (!string.IsNullOrWhiteSpace(search)) { var s = search.Trim().ToLower(); q = q.Where(e => e.Name.ToLower().Contains(s) || e.Category.ToLower().Contains(s)); }
        if (timing == "upcoming") q = q.Where(e => e.Date >= today); else if (timing == "past") q = q.Where(e => e.Date < today);
        var total = await q.CountAsync();
        var rows = await q.OrderByDescending(e => e.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(e => new { E = e, Count = e.Registrations.Count(r => r.Status == RegistrationStatus.Confirmed) }).ToListAsync();
        return (rows.Select(r => new EventWithCount(r.E, r.Count)).ToList(), total);
    }

    public Task<int> CountOwnedAsync(int orgId) => Owned(orgId).CountAsync();
    public Task<int> CountActiveOwnedAsync(int orgId, DateOnly today) =>
        Owned(orgId).CountAsync(e => e.Status == EventStatus.Published && !e.IsTakenDown && e.Date >= today);

    public Task<List<DashboardEventItem>> UpcomingOwnedAsync(int orgId, DateOnly today, int take) =>
        Owned(orgId).Where(e => e.Date >= today && e.Status != EventStatus.Cancelled).OrderBy(e => e.Date).ThenBy(e => e.StartTime).Take(take)
            .Select(e => new DashboardEventItem(e.Id, e.Name, e.Slug, e.Date, e.Status, e.Registrations.Count(r => r.Status == RegistrationStatus.Confirmed))).ToListAsync();

    public Task<List<DashboardEventItem>> PastOwnedAsync(int orgId, DateOnly today, int take) =>
        Owned(orgId).Where(e => e.Date < today).OrderByDescending(e => e.Date).Take(take)
            .Select(e => new DashboardEventItem(e.Id, e.Name, e.Slug, e.Date, e.Status, e.Registrations.Count(r => r.Status == RegistrationStatus.Confirmed))).ToListAsync();

    public Task<Event?> GetByIdAsync(int id) => db.Events.FirstOrDefaultAsync(e => e.Id == id);
    public Task<bool> SlugTakenAsync(string slug, int? excludeId) => db.Events.AnyAsync(e => e.Slug == slug && e.Id != (excludeId ?? 0));

    private IQueryable<Event> PageGraph() => db.Events.AsNoTracking().AsSplitQuery()
        .Include(e => e.Organization).Include(e => e.LandingPage).Include(e => e.Sections)
        .Include(e => e.FormFields).Include(e => e.TicketCategories).Include(e => e.Images);

    public Task<Event?> GetForPageBySlugAsync(string slug) => PageGraph().FirstOrDefaultAsync(e => e.Slug == slug);
    public Task<Event?> GetForPageOwnedAsync(int orgId, int id) => PageGraph().FirstOrDefaultAsync(e => e.Id == id && e.OrganizationId == orgId);
    public Task<Event?> GetForRegistrationBySlugAsync(string slug) =>
        db.Events.Include(e => e.Organization).Include(e => e.FormFields).Include(e => e.TicketCategories).FirstOrDefaultAsync(e => e.Slug == slug);

    public Task<int> CountAsync() => db.Events.CountAsync();
    public Task<int> CountPublishedAsync() => db.Events.CountAsync(e => e.Status == EventStatus.Published && !e.IsTakenDown);

    public async Task<(List<AdminEventItem> Items, int Total)> SearchForAdminAsync(string? search, EventStatus? status, int? organizationId, bool? takenDown, int page, int pageSize)
    {
        var q = db.Events.AsQueryable();
        if (!string.IsNullOrWhiteSpace(search)) { var s = search.Trim().ToLower(); q = q.Where(e => e.Name.ToLower().Contains(s) || e.Slug.Contains(s)); }
        if (status is not null) q = q.Where(e => e.Status == status);
        if (organizationId is not null) q = q.Where(e => e.OrganizationId == organizationId);
        if (takenDown is not null) q = q.Where(e => e.IsTakenDown == takenDown);
        var total = await q.CountAsync();
        var items = await q.OrderByDescending(e => e.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(e => new AdminEventItem(e.Id, e.Name, e.Slug, e.OrganizationId, e.Organization.Name, e.Date, e.Status, e.IsTakenDown, e.TakedownReason,
                e.Registrations.Count(r => r.Status == RegistrationStatus.Confirmed))).ToListAsync();
        return (items, total);
    }

    public void Add(Event e) => db.Events.Add(e);
    public void Remove(Event e) => db.Events.Remove(e);

    public Task<List<string>> GetImageUrlsAsync(int eventId) => db.EventImages.Where(i => i.EventId == eventId).Select(i => i.Url).ToListAsync();
    public Task<EventImage?> GetImageAsync(int eventId, int imageId) => db.EventImages.FirstOrDefaultAsync(i => i.Id == imageId && i.EventId == eventId);
    public void AddImage(EventImage image) => db.EventImages.Add(image);
    public void RemoveImage(EventImage image) => db.EventImages.Remove(image);
}

public class RegistrationRepository(AppDbContext db) : IRegistrationRepository
{
    public Task<int> CountConfirmedAsync(int eventId) => db.Registrations.CountAsync(r => r.EventId == eventId && r.Status == RegistrationStatus.Confirmed);
    public Task<int> CountCancelledAsync(int eventId) => db.Registrations.CountAsync(r => r.EventId == eventId && r.Status == RegistrationStatus.Cancelled);
    public Task<Dictionary<int, int>> CountConfirmedByCategoryAsync(int eventId) =>
        db.Registrations.Where(r => r.EventId == eventId && r.Status == RegistrationStatus.Confirmed)
            .GroupBy(r => r.TicketCategoryId).Select(g => new { g.Key, C = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.C);
    public Task<int> CountConfirmedForOrgAsync(int orgId) => db.Registrations.CountAsync(r => r.Event.OrganizationId == orgId && r.Status == RegistrationStatus.Confirmed);
    public Task<int> CountConfirmedTotalAsync() => db.Registrations.CountAsync(r => r.Status == RegistrationStatus.Confirmed);

    public Task<List<RecentRegistrationDto>> RecentForOrgAsync(int orgId, int take) =>
        db.Registrations.Where(r => r.Event.OrganizationId == orgId && r.Status == RegistrationStatus.Confirmed)
            .OrderByDescending(r => r.CreatedAt).Take(take)
            .Select(r => new RecentRegistrationDto(r.Code, r.ParticipantName, r.Email, r.EventId, r.Event.Name, r.TicketCategory.Name, r.CreatedAt)).ToListAsync();

    public Task<List<DateTime>> GetConfirmedDatesAsync(int eventId) =>
        db.Registrations.Where(r => r.EventId == eventId && r.Status == RegistrationStatus.Confirmed).Select(r => r.CreatedAt).ToListAsync();

    public Task<bool> EmailRegisteredAsync(int eventId, string email) =>
        db.Registrations.AnyAsync(r => r.EventId == eventId && r.Email == email && r.Status == RegistrationStatus.Confirmed);
    public Task<bool> CodeExistsAsync(string code) => db.Registrations.AnyAsync(r => r.Code == code);
    public Task<bool> ConfirmedCodeExistsAsync(string code) => db.Registrations.AnyAsync(r => r.Code == code && r.Status == RegistrationStatus.Confirmed);
    public Task<Registration?> GetConfirmedByCodeAsync(string code) =>
        db.Registrations.Include(r => r.Event).Include(r => r.TicketCategory).FirstOrDefaultAsync(r => r.Code == code && r.Status == RegistrationStatus.Confirmed);

    private IQueryable<Registration> Filtered(int eventId, ParticipantFilter f)
    {
        var q = db.Registrations.Where(r => r.EventId == eventId);
        if (!string.IsNullOrWhiteSpace(f.Search))
        {
            var s = f.Search.Trim().ToLower();
            q = q.Where(r => r.ParticipantName.ToLower().Contains(s) || r.Email.Contains(s) || (r.Phone != null && r.Phone.Contains(s)) || r.Code.ToLower().Contains(s));
        }
        if (f.TicketCategoryId is not null) q = q.Where(r => r.TicketCategoryId == f.TicketCategoryId);
        if (f.From is not null) { var from = f.From.Value.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc); q = q.Where(r => r.CreatedAt >= from); }
        if (f.To is not null) { var to = f.To.Value.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc); q = q.Where(r => r.CreatedAt < to); }
        if (f.Status is not null) q = q.Where(r => r.Status == f.Status);
        return q;
    }

    public async Task<(List<ParticipantListItem> Items, int Total)> SearchAsync(int eventId, ParticipantFilter filter, int page, int pageSize)
    {
        var q = Filtered(eventId, filter);
        var total = await q.CountAsync();
        var items = await q.OrderByDescending(r => r.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize)
            .Select(r => new ParticipantListItem(r.Id, r.Code, r.ParticipantName, r.Email, r.Phone, r.TicketCategoryId, r.TicketCategory.Name, r.Status.ToString(), r.CreatedAt)).ToListAsync();
        return (items, total);
    }

    public Task<List<Registration>> GetFilteredWithValuesAsync(int eventId, ParticipantFilter filter) =>
        Filtered(eventId, filter).Include(r => r.TicketCategory).Include(r => r.Values).OrderBy(r => r.CreatedAt).ToListAsync();

    public Task<Registration?> GetWithDetailsAsync(int eventId, int registrationId) =>
        db.Registrations.Include(r => r.TicketCategory).Include(r => r.Values).FirstOrDefaultAsync(r => r.Id == registrationId && r.EventId == eventId);
    public Task<Registration?> GetTrackedAsync(int eventId, int registrationId) =>
        db.Registrations.FirstOrDefaultAsync(r => r.Id == registrationId && r.EventId == eventId);

    public void Add(Registration registration) => db.Registrations.Add(registration);
    public async Task DeleteByEventAsync(int eventId)
    {
        await db.RegistrationValues.Where(v => v.Registration.EventId == eventId).ExecuteDeleteAsync();
        await db.Registrations.Where(r => r.EventId == eventId).ExecuteDeleteAsync();
    }
}

public class LandingPageRepository(AppDbContext db) : ILandingPageRepository
{
    public Task<LandingPage?> GetPageAsync(int eventId) => db.LandingPages.FirstOrDefaultAsync(p => p.EventId == eventId);
    public void AddPage(LandingPage page) => db.LandingPages.Add(page);
    public Task<List<LandingSection>> GetSectionsAsync(int eventId) =>
        db.Sections.Where(s => s.EventId == eventId).OrderBy(s => s.SortOrder).ThenBy(s => s.Id).ToListAsync();
    public Task<LandingSection?> GetSectionAsync(int eventId, int sectionId) => db.Sections.FirstOrDefaultAsync(s => s.Id == sectionId && s.EventId == eventId);
    public void AddSection(LandingSection section) => db.Sections.Add(section);
    public void RemoveSection(LandingSection section) => db.Sections.Remove(section);
}

public class FormFieldRepository(AppDbContext db) : IFormFieldRepository
{
    public Task<List<FormField>> GetByEventAsync(int eventId) => db.FormFields.Where(f => f.EventId == eventId).OrderBy(f => f.SortOrder).ThenBy(f => f.Id).ToListAsync();
    public Task<FormField?> GetAsync(int eventId, int fieldId) => db.FormFields.FirstOrDefaultAsync(f => f.Id == fieldId && f.EventId == eventId);
    public void Add(FormField field) => db.FormFields.Add(field);
    public void Remove(FormField field) => db.FormFields.Remove(field);
}

public class TicketRepository(AppDbContext db) : ITicketRepository
{
    public Task<List<TicketCategory>> GetByEventAsync(int eventId) => db.TicketCategories.Where(t => t.EventId == eventId).OrderBy(t => t.SortOrder).ThenBy(t => t.Id).ToListAsync();
    public Task<TicketCategory?> GetAsync(int eventId, int ticketId) => db.TicketCategories.FirstOrDefaultAsync(t => t.Id == ticketId && t.EventId == eventId);
    public Task<bool> NameExistsAsync(int eventId, string name, int? excludeId) =>
        db.TicketCategories.AnyAsync(t => t.EventId == eventId && t.Id != (excludeId ?? 0) && t.Name.ToLower() == name.ToLower());
    public Task<bool> HasRegistrationsAsync(int ticketId) => db.Registrations.AnyAsync(r => r.TicketCategoryId == ticketId);
    public async Task<int> TotalQuantityAsync(int eventId) => await db.TicketCategories.Where(t => t.EventId == eventId).SumAsync(t => (int?)t.Quantity) ?? 0;
    public void Add(TicketCategory ticket) => db.TicketCategories.Add(ticket);
    public void Remove(TicketCategory ticket) => db.TicketCategories.Remove(ticket);
}

