using EventManagementSystem.Common;
using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Interfaces;

namespace EventManagementSystem.Services.Implementations;

public class AdminService(IOrganizationRepository orgs, IEventRepository events, IRegistrationRepository registrations, IUnitOfWork uow) : IAdminService
{
    public async Task<AdminStatsDto> GetStatsAsync() => new(
        await orgs.CountAsync(), await orgs.CountAsync(true), await events.CountAsync(), await events.CountPublishedAsync(),
        await registrations.CountConfirmedTotalAsync());

    public async Task<PagedResult<AdminOrgItem>> ListOrganizationsAsync(string? search, bool? isActive, int page, int pageSize)
    {
        page = Math.Max(1, page); pageSize = Math.Clamp(pageSize, 1, 100);
        var (items, total) = await orgs.SearchForAdminAsync(search, isActive, page, pageSize);
        return new PagedResult<AdminOrgItem>(items, page, pageSize, total);
    }

    public async Task<Result> SetOrganizationActiveAsync(int id, bool active)
    {
        var org = await orgs.GetByIdAsync(id);
        if (org is null) return Fail.NotFound();
        org.IsActive = active;   // existing tokens stop working immediately (validated on every request)
        await uow.SaveChangesAsync();
        return Result.Success;
    }

    public async Task<PagedResult<AdminEventItem>> ListEventsAsync(string? search, EventStatus? status, int? organizationId, bool? takenDown, int page, int pageSize)
    {
        page = Math.Max(1, page); pageSize = Math.Clamp(pageSize, 1, 100);
        var (items, total) = await events.SearchForAdminAsync(search, status, organizationId, takenDown, page, pageSize);
        return new PagedResult<AdminEventItem>(items, page, pageSize, total);
    }

    /// Hides the public page immediately; the organizer cannot re-publish until the admin restores it.
    public async Task<Result> TakedownEventAsync(int id, string reason)
    {
        var ev = await events.GetByIdAsync(id);
        if (ev is null) return Fail.NotFound();
        ev.IsTakenDown = true; ev.TakedownReason = reason.Trim();
        await uow.SaveChangesAsync();
        return Result.Success;
    }

    public async Task<Result> RestoreEventAsync(int id)
    {
        var ev = await events.GetByIdAsync(id);
        if (ev is null) return Fail.NotFound();
        ev.IsTakenDown = false; ev.TakedownReason = null;
        await uow.SaveChangesAsync();
        return Result.Success;
    }
}
