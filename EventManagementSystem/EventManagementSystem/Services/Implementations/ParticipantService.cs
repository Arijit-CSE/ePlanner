using EventManagementSystem.Common;
using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Helpers;
using EventManagementSystem.Services.Interfaces;
using System.Text;

namespace EventManagementSystem.Services.Implementations;

public class ParticipantService(IEventRepository events, IRegistrationRepository registrations, ITicketRepository tickets,
    IFormFieldRepository fields, IUnitOfWork uow) : IParticipantService
{
    public async Task<Result<PagedResult<ParticipantListItem>>> ListAsync(int orgId, int eventId, ParticipantFilter filter, int page, int pageSize)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        page = Math.Max(1, page); pageSize = Math.Clamp(pageSize, 1, 200);
        var (items, total) = await registrations.SearchAsync(eventId, filter, page, pageSize);
        return new PagedResult<ParticipantListItem>(items, page, pageSize, total);
    }

    public async Task<Result<ParticipantDetail>> GetAsync(int orgId, int eventId, int registrationId)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var r = await registrations.GetWithDetailsAsync(eventId, registrationId);
        if (r is null) return Fail.NotFound();
        return new ParticipantDetail(r.Id, r.Code, r.ParticipantName, r.Email, r.Phone, r.TicketCategoryId, r.TicketCategory.Name, r.Status.ToString(),
            r.CreatedAt, r.Values.OrderBy(v => v.Id).Select(v => new AnswerDto(v.FieldLabel, v.Value)).ToList());
    }

    /// Cancels a registration and frees the seat.
    public async Task<Result> CancelRegistrationAsync(int orgId, int eventId, int registrationId)
    {
        if (!await events.ExistsOwnedAsync(orgId, eventId)) return Fail.NotFound();
        var r = await registrations.GetTrackedAsync(eventId, registrationId);
        if (r is null) return Fail.NotFound();
        r.Status = RegistrationStatus.Cancelled;
        await uow.SaveChangesAsync();
        return Result.Success;
    }

    public async Task<Result<FileResultDto>> ExportCsvAsync(int orgId, int eventId, ParticipantFilter filter)
    {
        var ev = await events.GetOwnedAsync(orgId, eventId);
        if (ev is null) return Fail.NotFound();
        var regs = await registrations.GetFilteredWithValuesAsync(eventId, filter);

        // Columns: current form order first, then labels of since-removed fields.
        var current = (await fields.GetByEventAsync(eventId)).Select(f => f.Label).ToList();
        var extra = regs.SelectMany(r => r.Values).Select(v => v.FieldLabel).Where(l => !current.Contains(l)).Distinct().ToList();
        var columns = current.Concat(extra).ToList();

        var sb = new StringBuilder();
        sb.AppendLine(string.Join(",", new[] { "Registration ID", "Registered At (UTC)", "Ticket Category", "Status" }.Concat(columns).Select(Csv)));
        foreach (var r in regs)
        {
            var cells = new List<string> { r.Code, r.CreatedAt.ToString("yyyy-MM-dd HH:mm:ss"), r.TicketCategory.Name, r.Status.ToString() };
            cells.AddRange(columns.Select(c => r.Values.FirstOrDefault(v => v.FieldLabel == c)?.Value ?? ""));
            sb.AppendLine(string.Join(",", cells.Select(Csv)));
        }
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();   // BOM so Excel reads UTF-8
        return new FileResultDto(bytes, "text/csv", $"{ev.Slug}-participants-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    /// Escapes CSV and neutralises spreadsheet formula injection (=, +, -, @).
    private static string Csv(string v)
    {
        if (v.Length > 0 && "=+-@\t\r".Contains(v[0])) v = "'" + v;
        return v.IndexOfAny([',', '"', '\n', '\r']) >= 0 ? $"\"{v.Replace("\"", "\"\"")}\"" : v;
    }

    public async Task<Result<EventStatsDto>> GetStatsAsync(int orgId, int eventId)
    {
        var ev = await events.GetOwnedAsync(orgId, eventId);
        if (ev is null) return Fail.NotFound();
        var cats = await tickets.GetByEventAsync(eventId);
        var counts = await registrations.CountConfirmedByCategoryAsync(eventId);
        var total = counts.Values.Sum();
        var cap = RegistrationRules.Cap(ev, cats.Sum(c => c.Quantity));
        var seatsLeft = Math.Max(0, cap - total);
        var dates = await registrations.GetConfirmedDatesAsync(eventId);
        var overTime = dates.GroupBy(d => DateOnly.FromDateTime(d)).OrderBy(g => g.Key).Select(g => new DayCount(g.Key, g.Count())).ToList();
        return new EventStatsDto(total, await registrations.CountCancelledAsync(eventId), cap, seatsLeft,
            cats.Select(c =>
            {
                var n = counts.GetValueOrDefault(c.Id);
                return new CategoryStat(c.Id, c.Name, c.Quantity, n, Math.Min(Math.Max(0, c.Quantity - n), seatsLeft));
            }).ToList(), overTime);
    }
}
