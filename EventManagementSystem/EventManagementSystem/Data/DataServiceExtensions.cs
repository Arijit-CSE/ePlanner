using EventManagementSystem.Repositories;
using Microsoft.EntityFrameworkCore;

namespace EventManagementSystem.Data;

public static class DataServiceExtensions
{
    public static IServiceCollection AddDataLayer(this IServiceCollection services, string provider, string connectionString)
    {
        services.AddDbContext<AppDbContext>(o =>
        {
            if (string.Equals(provider, "SqlServer", StringComparison.OrdinalIgnoreCase))
                o.UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure());
            else
                o.UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure());
        });
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IOrganizationRepository, OrganizationRepository>();
        services.AddScoped<IAdminRepository, AdminRepository>();
        services.AddScoped<IRevokedTokenRepository, RevokedTokenRepository>();
        services.AddScoped<IEventRepository, EventRepository>();
        services.AddScoped<IRegistrationRepository, RegistrationRepository>();
        services.AddScoped<ILandingPageRepository, LandingPageRepository>();
        services.AddScoped<IFormFieldRepository, FormFieldRepository>();
        services.AddScoped<ITicketRepository, TicketRepository>();
        return services;
    }
}
