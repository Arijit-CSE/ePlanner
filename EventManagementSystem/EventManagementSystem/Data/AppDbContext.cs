using EventManagementSystem.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace EventManagementSystem.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Organization> Organizations => Set<Organization>();
    public DbSet<AdminUser> Admins => Set<AdminUser>();
    public DbSet<RevokedToken> RevokedTokens => Set<RevokedToken>();
    public DbSet<Event> Events => Set<Event>();
    public DbSet<EventImage> EventImages => Set<EventImage>();
    public DbSet<LandingPage> LandingPages => Set<LandingPage>();
    public DbSet<LandingSection> Sections => Set<LandingSection>();
    public DbSet<FormField> FormFields => Set<FormField>();
    public DbSet<TicketCategory> TicketCategories => Set<TicketCategory>();
    public DbSet<Registration> Registrations => Set<Registration>();
    public DbSet<RegistrationValue> RegistrationValues => Set<RegistrationValue>();

    protected override void ConfigureConventions(ModelConfigurationBuilder cb)
    {
        // Always read DateTimes back as UTC so JSON output carries a "Z".
        cb.Properties<DateTime>().HaveConversion<UtcConverter>();
    }

    private class UtcConverter() : ValueConverter<DateTime, DateTime>(
        v => v.ToUniversalTime(), v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Organization>(e =>
        {
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.Name).HasMaxLength(150);
            e.Property(x => x.Email).HasMaxLength(200);
        });
        b.Entity<AdminUser>().HasIndex(x => x.Email).IsUnique();
        b.Entity<RevokedToken>().HasKey(x => x.Jti);

        b.Entity<Event>(e =>
        {
            e.HasIndex(x => x.Slug).IsUnique();
            e.Property(x => x.Slug).HasMaxLength(80);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.HasOne(x => x.Organization).WithMany(o => o.Events).HasForeignKey(x => x.OrganizationId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.LandingPage).WithOne(l => l.Event).HasForeignKey<LandingPage>(l => l.EventId);
            e.HasMany(x => x.Sections).WithOne(s => s.Event).HasForeignKey(s => s.EventId);
            e.HasMany(x => x.Images).WithOne(s => s.Event).HasForeignKey(s => s.EventId);
            e.HasMany(x => x.FormFields).WithOne(s => s.Event).HasForeignKey(s => s.EventId);
            e.HasMany(x => x.TicketCategories).WithOne(s => s.Event).HasForeignKey(s => s.EventId);
            e.HasMany(x => x.Registrations).WithOne(s => s.Event).HasForeignKey(s => s.EventId);
        });

        b.Entity<LandingSection>().Property(x => x.Type).HasConversion<string>().HasMaxLength(20);
        b.Entity<FormField>(e =>
        {
            e.Property(x => x.Type).HasConversion<string>().HasMaxLength(20);
            e.Property(x => x.MinValue).HasPrecision(18, 4);
            e.Property(x => x.MaxValue).HasPrecision(18, 4);
            e.Ignore(x => x.IsProtected);
        });

        b.Entity<Registration>(e =>
        {
            e.HasIndex(x => x.Code).IsUnique();
            e.HasIndex(x => new { x.EventId, x.Email });
            e.Property(x => x.Code).HasMaxLength(20);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
            e.HasOne(x => x.TicketCategory).WithMany(t => t.Registrations)
                .HasForeignKey(x => x.TicketCategoryId).OnDelete(DeleteBehavior.Restrict);
            e.HasMany(x => x.Values).WithOne(v => v.Registration)
                .HasForeignKey(v => v.RegistrationId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
