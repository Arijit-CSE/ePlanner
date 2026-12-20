using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Implementations;
using EventManagementSystem.Services.Infrastructure;
using EventManagementSystem.Services.Interfaces;

namespace EventManagementSystem.Services;

public static class ServiceExtensions
{
    public static IServiceCollection AddApplicationServices(this IServiceCollection services, IConfiguration cfg)
    {
        services.Configure<JwtOptions>(cfg.GetSection("Jwt"));
        services.Configure<AppOptions>(cfg.GetSection("App"));
        services.Configure<SmtpOptions>(cfg.GetSection("Smtp"));

        // infrastructure
        services.AddSingleton<IPasswordService, PasswordService>();
        services.AddSingleton<ITokenService, TokenService>();
        services.AddSingleton<IEmailService, SmtpEmailService>();
        services.AddScoped<IFileService, FileService>();

        // application services
        services.AddScoped<PublicPageBuilder>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IEventService, EventService>();
        services.AddScoped<ILandingPageService, LandingPageService>();
        services.AddScoped<IFormFieldService, FormFieldService>();
        services.AddScoped<ITicketService, TicketService>();
        services.AddScoped<IParticipantService, ParticipantService>();
        services.AddScoped<IPublicEventService, PublicEventService>();
        services.AddScoped<IAdminService, AdminService>();
        return services;
    }

    /// Creates or updates the platform admin from configuration (Admin:Email / Admin:Password).
    public static async Task SeedAdminAsync(this IServiceProvider sp, IConfiguration cfg)
    {
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger("AdminSeeder");
        var email = cfg["Admin:Email"]?.Trim().ToLowerInvariant();
        var password = cfg["Admin:Password"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("Admin seeding was skipped because Admin:Email or Admin:Password is not configured.");
            return;
        }

        using var scope = sp.CreateScope();
        var admins = scope.ServiceProvider.GetRequiredService<IAdminRepository>();
        var admin = await admins.GetByEmailAsync(email) ?? await admins.GetFirstAsync();
        var created = admin is null;
        if (admin is null)
        {
            admin = new AdminUser();
            admins.Add(admin);
        }

        admin.Email = email;
        admin.PasswordHash = scope.ServiceProvider.GetRequiredService<IPasswordService>().Hash(password);
        await scope.ServiceProvider.GetRequiredService<IUnitOfWork>().SaveChangesAsync();
        logger.LogInformation("Platform admin {AdminId} ({AdminEmail}) was {Action} from configuration.", admin.Id, admin.Email, created ? "created" : "updated");
    }
}
