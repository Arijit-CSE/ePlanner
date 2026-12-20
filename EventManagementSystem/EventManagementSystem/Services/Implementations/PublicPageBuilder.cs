using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Helpers;
using EventManagementSystem.Services.Infrastructure;
using Microsoft.AspNetCore.Builder.Extensions;
using Microsoft.Extensions.Options;

namespace EventManagementSystem.Services.Implementations;

public class PublicPageBuilder(IRegistrationRepository registrations, IOptions<AppOptions> app)
{
    public async Task<PublicEventDto> BuildAsync(Event e, bool preview)
    {
        var perCat = await registrations.CountConfirmedByCategoryAsync(e.Id);
        var status = RegistrationRules.Evaluate(e, DateTime.UtcNow, perCat.Values.Sum(), e.TicketCategories.Sum(t => t.Quantity));

        var tickets = e.TicketCategories.OrderBy(t => t.SortOrder).Select(t =>
        {
            var left = Math.Min(Math.Max(0, t.Quantity - perCat.GetValueOrDefault(t.Id)), status.SeatsRemaining);
            return new PublicTicketDto(t.Id, t.Name, t.Description, left, left <= 0);
        }).ToList();

        var page = e.LandingPage is null ? Mapper.ToDto(new LandingPage()) : Mapper.ToDto(e.LandingPage);
        var o = e.Organization;
        return new PublicEventDto(e.Slug, Mapper.PublicUrl(app.Value.PublicBaseUrl, e.Slug), e.Name, e.Description, e.Category, e.Date, e.StartTime, e.EndTime,
            e.IsOnline, e.IsOnline ? null : e.Venue, e.VideoUrl, e.BannerUrl, e.LogoUrl,
            e.Images.OrderBy(i => i.SortOrder).Select(i => new ImageDto(i.Id, i.Url, i.SortOrder)).ToList(),
            new PublicOrganizerDto(o.Name, o.LogoUrl, e.OrganizerName, e.ContactEmail, e.ContactPhone),
            page,
            e.Sections.Where(s => s.IsVisible).OrderBy(s => s.SortOrder).Select(Mapper.ToDto).ToList(),
            e.FormFields.OrderBy(f => f.SortOrder).Select(Mapper.ToDto).ToList(),
            tickets, status, preview);
    }
}
