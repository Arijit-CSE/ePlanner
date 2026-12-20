using EventManagementSystem.Models;
using EventManagementSystem.Services.Interfaces;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Mail;
using System.Security.Claims;
using System.Text;

namespace EventManagementSystem.Services.Infrastructure;

public class JwtOptions { public string Issuer { get; set; } = ""; public string Audience { get; set; } = ""; public string Key { get; set; } = ""; public int ExpiryMinutes { get; set; } = 480; }
public class AppOptions { public string PublicBaseUrl { get; set; } = "http://localhost:3000"; }
public class SmtpOptions { public string Host { get; set; } = ""; public int Port { get; set; } = 587; public string User { get; set; } = ""; public string Password { get; set; } = ""; public string From { get; set; } = ""; public string FromName { get; set; } = ""; public bool EnableSsl { get; set; } = true; }

public class PasswordService : IPasswordService
{
    private readonly PasswordHasher<object> _h = new();
    public string Hash(string password) => _h.HashPassword(new object(), password);
    public bool Verify(string hash, string password) =>
        _h.VerifyHashedPassword(new object(), hash, password) != PasswordVerificationResult.Failed;
}

public class TokenService(IOptions<JwtOptions> options) : ITokenService
{
    private readonly JwtOptions _o = options.Value;
    public (string Token, DateTime Expires) Create(int id, string email, string role)
    {
        var expires = DateTime.UtcNow.AddMinutes(_o.ExpiryMinutes);
        var claims = new[]
        {
            new Claim("sub", id.ToString()), new Claim("email", email), new Claim("role", role),
            new Claim("jti", Guid.NewGuid().ToString("N"))
        };
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_o.Key));
        var jwt = new JwtSecurityToken(_o.Issuer, _o.Audience, claims, expires: expires,
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return (new JwtSecurityTokenHandler().WriteToken(jwt), expires);
    }
}

public class FileService(IWebHostEnvironment env) : IFileService
{
    private const long MaxBytes = 5 * 1024 * 1024;
    private static readonly HashSet<string> Allowed = [".jpg", ".jpeg", ".png", ".gif", ".webp"];
    private string Root => Path.Combine(env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"), "uploads");

    /// Validates (size, extension, magic bytes) and stores an image. Returns a relative URL such as /uploads/logos/abc.png
    public async Task<string> SaveImageAsync(IFormFile file, string folder)
    {
        if (file.Length == 0) throw new InvalidOperationException("The uploaded file is empty.");
        if (file.Length > MaxBytes) throw new InvalidOperationException("Image must be 5 MB or smaller.");
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!Allowed.Contains(ext)) throw new InvalidOperationException("Only JPG, PNG, GIF or WEBP images are allowed.");

        var header = new byte[12];
        await using (var s = file.OpenReadStream()) { _ = await s.ReadAsync(header.AsMemory(0, 12)); }
        if (!LooksLikeImage(header)) throw new InvalidOperationException("The file is not a valid image.");

        var dir = Path.Combine(Root, folder);
        Directory.CreateDirectory(dir);
        var name = $"{Guid.NewGuid():N}{ext}";
        await using (var fs = File.Create(Path.Combine(dir, name))) { await file.CopyToAsync(fs); }
        return $"/uploads/{folder}/{name}";
    }

    private static bool LooksLikeImage(byte[] h) =>
        (h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF) ||
        (h[0] == 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47) ||
        (h[0] == 0x47 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x38) ||
        (h[0] == 0x52 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x46 && h[8] == 0x57 && h[9] == 0x45 && h[10] == 0x42 && h[11] == 0x50);

    public void Delete(string? url)
    {
        if (string.IsNullOrWhiteSpace(url) || !url.StartsWith("/uploads/")) return;
        var rel = url["/uploads/".Length..].Replace('/', Path.DirectorySeparatorChar);
        var full = Path.GetFullPath(Path.Combine(Root, rel));
        if (!full.StartsWith(Path.GetFullPath(Root))) return;   // path-traversal guard
        try { if (File.Exists(full)) File.Delete(full); } catch { /* best effort */ }
    }
}


/// Fire-and-forget SMTP sender. If Smtp:Host is empty, the email is only logged (handy in development).
public class SmtpEmailService(IOptions<SmtpOptions> options, ILogger<SmtpEmailService> log) : IEmailService
{
    private readonly SmtpOptions _o = options.Value;
    public void Enqueue(string to, string subject, string htmlBody)
    {
        _ = Task.Run(async () =>
        {
            try
            {
                if (string.IsNullOrWhiteSpace(_o.Host)) { log.LogInformation("[Email not sent - SMTP not configured] To:{To} Subject:{Subject}", to, subject); return; }
                using var client = new SmtpClient(_o.Host, _o.Port) { EnableSsl = _o.EnableSsl, Credentials = new NetworkCredential(_o.User, _o.Password) };
                using var msg = new MailMessage { From = new MailAddress(_o.From, _o.FromName), Subject = subject, Body = htmlBody, IsBodyHtml = true };
                msg.To.Add(to);
                await client.SendMailAsync(msg);
            }
            catch (Exception ex) { log.LogError(ex, "Failed to send email to {To}", to); }
        });
    }

    public static string RegistrationBody(Event ev, Registration r, string ticketName, string? publicBaseUrl = null)
    {
        string E(string? s) => WebUtility.HtmlEncode(s ?? "");
        var where = ev.IsOnline ? $"Online{(string.IsNullOrEmpty(ev.OnlineLink) ? "" : $" - <a href=\"{E(ev.OnlineLink)}\">join link</a>")}" : E(ev.Venue);
        var ticketUrl = $"{(publicBaseUrl ?? "http://localhost:3000").TrimEnd('/')}/registration/{Uri.EscapeDataString(r.Code)}";
        return $"""
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
            <h2>You're registered for {E(ev.Name)} 🎉</h2>
            <p>Hi {E(r.ParticipantName)}, your registration is confirmed.</p>
            <table cellpadding="6" style="border-collapse:collapse">
              <tr><td><b>Registration ID</b></td><td>{E(r.Code)}</td></tr>
              <tr><td><b>Ticket</b></td><td>{E(ticketName)}</td></tr>
              <tr><td><b>Date</b></td><td>{ev.Date:dddd, d MMMM yyyy}, {ev.StartTime:HH:mm} - {ev.EndTime:HH:mm}</td></tr>
              <tr><td><b>Where</b></td><td>{where}</td></tr>
            </table>
            <p><a href="{E(ticketUrl)}">View or download your full ticket</a></p>
            <p>Keep your Registration ID handy - you may be asked for it at check-in.</p>
            <p style="color:#666">Questions? Contact {E(ev.ContactEmail)}.</p>
          </div>
          """;
    }
}

