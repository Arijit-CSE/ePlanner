using EventManagementSystem.Data;
using EventManagementSystem.Services;
using EventManagementSystem.Services.Infrastructure;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;
var webRootPath = builder.Environment.WebRootPath
    ?? Path.Combine(builder.Environment.ContentRootPath, "wwwroot");
Directory.CreateDirectory(Path.Combine(webRootPath, "uploads"));

// ---- layers: Data (DbContext + repositories) and Services (business logic) ----
var connectionString = cfg.GetConnectionString("Default")
    ?? throw new InvalidOperationException("Connection string 'Default' is missing.");
builder.Services.AddDataLayer("SqlServer", connectionString);
builder.Services.AddApplicationServices(cfg);

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()))
    .ConfigureApiBehaviorOptions(o => o.InvalidModelStateResponseFactory = ctx =>
        new BadRequestObjectResult(new ValidationProblemDetails(ctx.ModelState) { Title = "One or more validation errors occurred.", Status = 400 }));

// ---- authentication ----
var jwt = cfg.GetSection("Jwt").Get<JwtOptions>() ?? throw new InvalidOperationException("Jwt configuration missing.");
if (jwt.Key.Length < 32) throw new InvalidOperationException("Jwt:Key must be at least 32 characters.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidIssuer = jwt.Issuer,
        ValidateAudience = true,
        ValidAudience = jwt.Audience,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromMinutes(1),
        NameClaimType = "sub",
        RoleClaimType = "role"
    };
    // Runs on every request: honours logout (revoked jti) and admin deactivation immediately.
    o.Events = new JwtBearerEvents
    {
        OnTokenValidated = async ctx =>
        {
            var auth = ctx.HttpContext.RequestServices.GetRequiredService<IAuthService>();
            var p = ctx.Principal!;
            if (!int.TryParse(p.FindFirst("sub")?.Value, out var id) ||
                !await auth.IsTokenValidAsync(id, p.FindFirst("role")?.Value, p.FindFirst("jti")?.Value))
                ctx.Fail("Token is no longer valid.");
        }
    };
});
builder.Services.AddAuthorization();

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(cfg.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader().AllowAnyMethod()));

RateLimitPartition<string> PerIp(HttpContext c, int permits) => RateLimitPartition.GetFixedWindowLimiter(
    c.Connection.RemoteIpAddress?.ToString() ?? "unknown",
    _ => new FixedWindowRateLimiterOptions { PermitLimit = permits, Window = TimeSpan.FromMinutes(1) });
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", c => PerIp(c, 10));        // brute-force protection
    o.AddPolicy("register", c => PerIp(c, 30));    // spam protection on the public form
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    o.SwaggerDoc("v1", new OpenApiInfo { Title = "Event Management & Registration Platform", Version = "v1" });
    o.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme { Name = "Authorization", Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT", In = ParameterLocation.Header });
    o.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        [new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } }] = Array.Empty<string>()
    });
});
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.SetIsOriginAllowed(origin =>
        {
            var host = new Uri(origin).Host;
            return host == "localhost" || host.EndsWith(".vercel.app");
        })
              .AllowAnyHeader()
              .AllowAnyMethod();
        // add .AllowCredentials() only if you use cookies
    });
});
var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    try
    {
        if (cfg.GetValue<bool>("Database:ApplyMigrationsOnStartup"))
        {
            db.Database.Migrate();
        }
        else
        {
            app.Logger.LogInformation("Startup database migrations are disabled.");
            if (!db.Database.CanConnect())
            {
                throw new InvalidOperationException("The configured SQL Server database is unavailable. Admin seeding cannot continue.");
            }
        }

        await app.Services.SeedAdminAsync(cfg);
    }
    catch (SqlException ex)
    {
        app.Logger.LogCritical(ex, "Database migration or admin seeding failed. Verify the database permissions and schema.");
        throw;
    }
    catch (DbUpdateException ex)
    {
        app.Logger.LogCritical(ex, "Saving the configured platform admin failed. Verify the database schema and permissions.");
        throw;
    }
    catch (InvalidOperationException ex) when (ex.InnerException is SqlException)
    {
        app.Logger.LogCritical(ex, "Database migration or admin seeding failed. Verify the database permissions and schema.");
        throw;
    }
}

app.UseExceptionHandler(a => a.Run(async ctx =>
{
    ctx.Response.StatusCode = 500;
    await ctx.Response.WriteAsJsonAsync(new ProblemDetails { Status = 500, Title = "An unexpected error occurred. Please try again." });
}));
app.UseSwagger();
app.UseSwaggerUI();
app.UseStaticFiles(new StaticFileOptions { OnPrepareResponse = c => c.Context.Response.Headers["X-Content-Type-Options"] = "nosniff" });
app.UseCors("AllowFrontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
