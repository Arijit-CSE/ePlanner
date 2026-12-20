using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Interfaces;

namespace EventManagementSystem.Services.Implementations;

public class DashboardService(IEventRepository events, IRegistrationRepository registrations) : IDashboardService
{
    public async Task<DashboardDto> GetAsync(int orgId)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        return new DashboardDto(
            await events.CountOwnedAsync(orgId),
            await events.CountActiveOwnedAsync(orgId, today),
            await registrations.CountConfirmedForOrgAsync(orgId),
            await events.UpcomingOwnedAsync(orgId, today, 10),
            await events.PastOwnedAsync(orgId, today, 10),
            await registrations.RecentForOrgAsync(orgId, 10));
    }
}

