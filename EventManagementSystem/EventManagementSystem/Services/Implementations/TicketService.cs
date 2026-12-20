using EventManagementSystem.Common;
using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Helpers;
using EventManagementSystem.Services.Interfaces;

namespace EventManagementSystem.Services.Implementations;


public class TicketService(IEventRepository events, ITicketRepository tickets, IRegistrationRepository registrations, IUnitOfWork uow) : ITicketService
{
    public async Task<Result<List<TicketDto>>> ListAsync(int orgId, int eventId)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var counts = await registrations.CountConfirmedByCategoryAsync(eventId);
        return (await tickets.GetByEventAsync(eventId)).Select(t => Mapper.ToDto(t, counts.GetValueOrDefault(t.Id))).ToList();
    }

    public async Task<Result<TicketDto>> AddAsync(int orgId, int eventId, TicketInput input)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var name = input.Name.Trim();
        if (await tickets.NameExistsAsync(eventId, name, null)) return Fail.Invalid("name", "A ticket category with this name already exists.");
        var existing = await tickets.GetByEventAsync(eventId);
        if (existing.Count >= 20) return Fail.Invalid("tickets", "At most 20 ticket categories per event.");
        var t = new TicketCategory { EventId = eventId, Name = name, Description = input.Description?.Trim(), Quantity = input.Quantity!.Value, SortOrder = existing.Count };
        tickets.Add(t);
        await uow.SaveChangesAsync();
        return Result<TicketDto>.Created(Mapper.ToDto(t, 0));
    }

    public async Task<Result<TicketDto>> UpdateAsync(int orgId, int eventId, int ticketId, TicketInput input)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var t = await tickets.GetAsync(eventId, ticketId);
        if (t is null) return Fail.NotFound();
        var name = input.Name.Trim();
        if (await tickets.NameExistsAsync(eventId, name, ticketId)) return Fail.Invalid("name", "A ticket category with this name already exists.");
        var registered = (await registrations.CountConfirmedByCategoryAsync(eventId)).GetValueOrDefault(ticketId);
        if (input.Quantity < registered) return Fail.Invalid("quantity", $"{registered} people have already registered; quantity cannot be lower.");
        t.Name = name; t.Description = input.Description?.Trim(); t.Quantity = input.Quantity!.Value;
        await uow.SaveChangesAsync();
        return Mapper.ToDto(t, registered);
    }

    public async Task<Result> DeleteAsync(int orgId, int eventId, int ticketId)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var t = await tickets.GetAsync(eventId, ticketId);
        if (t is null) return Fail.NotFound();
        if (await tickets.HasRegistrationsAsync(ticketId))
            return Fail.Conflict("This category already has registrations and cannot be deleted. Set its quantity to the registered count instead.");
        tickets.Remove(t);
        await uow.SaveChangesAsync();
        return Result.Success;
    }

    public async Task<Result<RegistrationSettingsDto>> GetSettingsAsync(int orgId, int eventId)
    {
        var ev = await events.GetOwnedAsync(orgId, eventId);
        if (ev is null) return Fail.NotFound();
        return await BuildSettingsAsync(ev);
    }

    /// Max registrations per event + registration start/end (stored in UTC).
    public async Task<Result<RegistrationSettingsDto>> UpdateSettingsAsync(int orgId, int eventId, RegistrationSettingsInput input)
    {
        var ev = await events.GetOwnedAsync(orgId, eventId);
        if (ev is null) return Fail.NotFound();
        if (input.RegistrationStart is { } s && input.RegistrationEnd is { } e && e <= s)
            return Fail.Invalid("registrationEnd", "Registration end must be after registration start.");
        var registered = await registrations.CountConfirmedAsync(eventId);
        if (input.MaxRegistrations < registered) return Fail.Invalid("maxRegistrations", $"{registered} people have already registered; the limit cannot be lower.");
        ev.MaxRegistrations = input.MaxRegistrations;
        ev.RegistrationStart = input.RegistrationStart?.UtcDateTime;
        ev.RegistrationEnd = input.RegistrationEnd?.UtcDateTime;
        await uow.SaveChangesAsync();
        return await BuildSettingsAsync(ev);
    }

    private async Task<RegistrationSettingsDto> BuildSettingsAsync(Event ev)
    {
        var qty = await tickets.TotalQuantityAsync(ev.Id);
        var registered = await registrations.CountConfirmedAsync(ev.Id);
        var cap = RegistrationRules.Cap(ev, qty);
        return new RegistrationSettingsDto(ev.MaxRegistrations, ev.RegistrationStart, ev.RegistrationEnd, cap, registered, Math.Max(0, cap - registered), ev.RegistrationsClosed);
    }
}
