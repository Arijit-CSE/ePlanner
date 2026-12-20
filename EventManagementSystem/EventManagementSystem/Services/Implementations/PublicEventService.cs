using EventManagementSystem.Common;
using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Helpers;
using EventManagementSystem.Services.Infrastructure;
using EventManagementSystem.Services.Interfaces;
using QRCoder;
using Microsoft.Extensions.Options;
using System.Collections.Concurrent;

namespace EventManagementSystem.Services.Implementations;


/// Anonymous flows behind the public link: view page, register, confirmation, QR ticket.
public class PublicEventService(IEventRepository events, IRegistrationRepository registrations, IUnitOfWork uow,
    PublicPageBuilder pages, IEmailService email, IOptions<AppOptions> app) : IPublicEventService
{
    // One lock per event serialises "check capacity + insert", so seats can't be oversold within one API instance.
    // For multi-instance deployments use a serializable transaction (or a seat-counter row) instead.
    private static readonly ConcurrentDictionary<int, SemaphoreSlim> Locks = new();

    private static bool Visible(Event e) =>
        !e.IsTakenDown && e.Organization.IsActive && (e.Status == EventStatus.Published || e.Status == EventStatus.Cancelled);

    public async Task<Result<PublicEventDto>> GetEventAsync(string slug)
    {
        var ev = await events.GetForPageBySlugAsync(slug.ToLowerInvariant());
        if (ev is null || !Visible(ev)) return Fail.NotFound("This event page is not available.");
        return await pages.BuildAsync(ev, preview: false);
    }

    public async Task<Result<ConfirmationDto>> RegisterAsync(string slug, RegistrationRequest request)
    {
        var ev = await events.GetForRegistrationBySlugAsync(slug.ToLowerInvariant());
        if (ev is null || !Visible(ev)) return Fail.NotFound("This event page is not available.");

        var (errors, clean) = FormValidator.Validate(ev.FormFields, request.Answers);
        var ticket = ev.TicketCategories.FirstOrDefault(t => t.Id == request.TicketCategoryId);
        if (ticket is null) errors["ticketCategoryId"] = ["Please choose a valid ticket category."];
        if (errors.Count > 0) return Fail.Invalid(errors);

        string Pick(string key) => ev.FormFields.Where(f => f.SystemKey == key && clean.ContainsKey(f.Id)).Select(f => clean[f.Id]).FirstOrDefault() ?? "";
        var name = Pick("full_name"); var mail = Pick("email").ToLowerInvariant(); var phone = Pick("phone");

        var gate = Locks.GetOrAdd(ev.Id, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync();
        try
        {
            var counts = await registrations.CountConfirmedByCategoryAsync(ev.Id);
            var status = RegistrationRules.Evaluate(ev, DateTime.UtcNow, counts.Values.Sum(), ev.TicketCategories.Sum(t => t.Quantity));
            if (!status.IsOpen) return Fail.Conflict("Registrations are closed.", status.Reason, status.Reason);
            if (counts.GetValueOrDefault(ticket!.Id) >= ticket.Quantity) return Fail.Conflict($"'{ticket.Name}' is sold out.", null, "TicketSoldOut");
            if (mail.Length > 0 && await registrations.EmailRegisteredAsync(ev.Id, mail))
                return Fail.Conflict("This email address is already registered for the event.", null, "Duplicate");

            var reg = new Registration
            {
                EventId = ev.Id,
                TicketCategoryId = ticket.Id,
                ParticipantName = name,
                Email = mail,
                Phone = phone.Length > 0 ? phone : null,
                Code = await NewCodeAsync()
            };
            foreach (var f in ev.FormFields.OrderBy(f => f.SortOrder).Where(f => clean.ContainsKey(f.Id)))
                reg.Values.Add(new RegistrationValue { FieldId = f.Id, FieldLabel = f.Label, Value = clean[f.Id] });
            registrations.Add(reg);
            await uow.SaveChangesAsync();

            if (mail.Length > 0)
                email.Enqueue(mail, $"Registration confirmed: {ev.Name}", SmtpEmailService.RegistrationBody(ev, reg, ticket.Name, app.Value.PublicBaseUrl));
            return Result<ConfirmationDto>.Created(ToConfirmation(ev, reg, ticket.Name));
        }
        finally { gate.Release(); }
    }

    public async Task<Result<ConfirmationDto>> GetConfirmationAsync(string code)
    {
        var r = await registrations.GetConfirmedByCodeAsync(code.ToUpperInvariant());
        if (r is null) return Fail.NotFound();
        return ToConfirmation(r.Event, r, r.TicketCategory.Name);
    }

    /// (Bonus) PNG QR code encoding the registration ID, for check-in scanning.
    public async Task<Result<FileResultDto>> GetTicketAsync(string code, bool download)
    {
        code = code.ToUpperInvariant();
        if (!await registrations.ConfirmedCodeExistsAsync(code)) return Fail.NotFound();
        var ticketUrl = $"{app.Value.PublicBaseUrl.TrimEnd('/')}/registration/{Uri.EscapeDataString(code)}";
        using var gen = new QRCodeGenerator();
        using var data = gen.CreateQrCode(ticketUrl, QRCodeGenerator.ECCLevel.Q);
        var png = new PngByteQRCode(data).GetGraphic(12);
        return new FileResultDto(png, "image/png", download ? $"ticket-{code}.png" : null);
    }

    private async Task<string> NewCodeAsync()
    {
        for (var i = 0; i < 10; i++)
        {
            var c = "REG-" + Slugger.RandomCode(8);
            if (!await registrations.CodeExistsAsync(c)) return c;
        }
        return "REG-" + Guid.NewGuid().ToString("N")[..12].ToUpperInvariant();
    }

    private static ConfirmationDto ToConfirmation(Event ev, Registration r, string ticketName) =>
        new(r.Code, ev.Name, ev.Slug, ev.Date, ev.StartTime, ev.EndTime, ev.IsOnline ? null : ev.Venue, ev.IsOnline, ev.OnlineLink,
            ticketName, r.ParticipantName, r.Email, r.CreatedAt, r.Status.ToString(), $"/api/public/registrations/{r.Code}/ticket");
}
