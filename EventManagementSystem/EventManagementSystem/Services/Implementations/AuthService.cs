using EventManagementSystem.Common;
using EventManagementSystem.Models;
using EventManagementSystem.Repositories;
using EventManagementSystem.Services.Helpers;
using EventManagementSystem.Services.Interfaces;

namespace EventManagementSystem.Services.Implementations;

public class AuthService(IOrganizationRepository orgs, IAdminRepository admins, IRevokedTokenRepository revoked, IUnitOfWork uow,
    ITokenService tokens, IPasswordService passwords, IFileService files) : IAuthService
{
    public async Task<Result<AuthResponse>> RegisterAsync(RegisterOrganizationForm form)
    {
        var email = form.Email.Trim().ToLowerInvariant();
        if (await orgs.EmailExistsAsync(email)) return Fail.Invalid("email", "An organization with this email already exists.");

        string? logo = null;
        if (form.Logo is not null)
        {
            try { logo = await files.SaveImageAsync(form.Logo, "logos"); }
            catch (InvalidOperationException ex) { return Fail.Invalid("logo", ex.Message); }
        }
        var org = new Organization
        {
            Name = form.Name.Trim(),
            Email = email,
            Phone = form.Phone.Trim(),
            Description = form.Description?.Trim(),
            PasswordHash = passwords.Hash(form.Password),
            LogoUrl = logo
        };
        orgs.Add(org);
        await uow.SaveChangesAsync();
        var (token, exp) = tokens.Create(org.Id, org.Email, Roles.Organization);
        return Result<AuthResponse>.Created(new AuthResponse(token, exp, Mapper.ToDto(org)));
    }

    public async Task<Result<AuthResponse>> LoginAsync(LoginRequest request)
    {
        var org = await orgs.GetByEmailAsync(request.Email.Trim().ToLowerInvariant());
        if (org is null || !passwords.Verify(org.PasswordHash, request.Password)) return Fail.Unauthorized("Invalid email or password.");
        if (!org.IsActive) return Fail.Forbidden("This organization account has been deactivated. Please contact the platform administrator.");
        var (token, exp) = tokens.Create(org.Id, org.Email, Roles.Organization);
        return new AuthResponse(token, exp, Mapper.ToDto(org));
    }

    public async Task<Result<AdminAuthResponse>> AdminLoginAsync(LoginRequest request)
    {
        var admin = await admins.GetByEmailAsync(request.Email.Trim().ToLowerInvariant());
        if (admin is null || !passwords.Verify(admin.PasswordHash, request.Password)) return Fail.Unauthorized("Invalid email or password.");
        var (token, exp) = tokens.Create(admin.Id, admin.Email, Roles.Admin);
        return new AdminAuthResponse(token, exp, admin.Email);
    }

    public async Task LogoutAsync(string? jti, DateTime? expiresAtUtc)
    {
        if (jti is not null) await revoked.AddIfMissingAsync(jti, expiresAtUtc ?? DateTime.UtcNow.AddHours(12));
        await revoked.PurgeExpiredAsync();
        await uow.SaveChangesAsync();
    }

    public async Task<Result<OrganizationDto>> GetProfileAsync(int orgId)
    {
        var org = await orgs.GetByIdAsync(orgId);
        if (org is null) return Fail.NotFound();
        return Mapper.ToDto(org);
    }

    public async Task<Result<OrganizationDto>> UpdateProfileAsync(int orgId, UpdateProfileForm form)
    {
        var org = await orgs.GetByIdAsync(orgId);
        if (org is null) return Fail.NotFound();
        if (form.Logo is not null)
        {
            try { var url = await files.SaveImageAsync(form.Logo, "logos"); files.Delete(org.LogoUrl); org.LogoUrl = url; }
            catch (InvalidOperationException ex) { return Fail.Invalid("logo", ex.Message); }
        }
        org.Name = form.Name.Trim(); org.Phone = form.Phone.Trim(); org.Description = form.Description?.Trim();
        await uow.SaveChangesAsync();
        return Mapper.ToDto(org);
    }

    /// Called on every authenticated request: rejects revoked tokens and deactivated/deleted accounts.
    public async Task<bool> IsTokenValidAsync(int id, string? role, string? jti)
    {
        if (jti is not null && await revoked.IsRevokedAsync(jti)) return false;
        return role switch
        {
            Roles.Admin => await admins.ExistsAsync(id),
            Roles.Organization => await orgs.IsActiveAsync(id),
            _ => false
        };
    }
}
