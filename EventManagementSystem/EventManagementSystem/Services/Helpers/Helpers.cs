using EventManagementSystem.Models;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace EventManagementSystem.Services.Helpers;

public static class JsonHelper
{
    public static JsonElement ToElement(string json)
    {
        try { using var d = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "{}" : json); return d.RootElement.Clone(); }
        catch { using var d = JsonDocument.Parse("{}"); return d.RootElement.Clone(); }
    }
    public static List<string> ToList(string json)
    {
        try { return JsonSerializer.Deserialize<List<string>>(json) ?? []; } catch { return []; }
    }
    public static string FromList(IEnumerable<string>? l) => JsonSerializer.Serialize(l ?? []);
}

public static class Slugger
{
    public static string Slugify(string s)
    {
        var slug = Regex.Replace(s.ToLowerInvariant(), "[^a-z0-9]+", "-").Trim('-');
        if (slug.Length > 60) slug = slug[..60].Trim('-');
        return slug.Length < 3 ? "event" : slug;
    }
    public static string RandomCode(int len)
    {
        const string alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no ambiguous chars
        var sb = new StringBuilder();
        for (var i = 0; i < len; i++) sb.Append(alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)]);
        return sb.ToString();
    }
}

public static class RegistrationRules
{
    public static int Cap(Event e, int totalQuantity) => e.MaxRegistrations is int m ? Math.Min(m, totalQuantity) : totalQuantity;
    public static DateTime EndsAt(Event e) => e.RegistrationEnd ?? e.Date.ToDateTime(e.EndTime, DateTimeKind.Utc);

    /// Single source of truth for "can people register right now?" (used by public page AND registration endpoint).
    public static RegistrationStatusDto Evaluate(Event e, DateTime nowUtc, int confirmedTotal, int totalQuantity)
    {
        var cap = Cap(e, totalQuantity);
        var remaining = Math.Max(0, cap - confirmedTotal);
        string? reason =
            e.Status == EventStatus.Cancelled ? "Cancelled" :
            e.Status != EventStatus.Published ? "NotPublished" :
            e.RegistrationsClosed ? "Closed" :
            e.RegistrationStart is { } s && nowUtc < s ? "NotStarted" :
            nowUtc > EndsAt(e) ? "Ended" :
            remaining <= 0 ? "SoldOut" : null;
        return new RegistrationStatusDto(reason is null, reason, remaining, cap, e.RegistrationStart, EndsAt(e));
    }
}

public static class FormValidator
{
    private static readonly Regex Phone = new(Validation.PhonePattern, RegexOptions.Compiled);
    private static readonly Regex Email = new(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.Compiled);

    /// Returns validation errors keyed by "answers[fieldId]" and the cleaned value per field (checkbox values joined by ", ").
    public static (Dictionary<string, string[]> Errors, Dictionary<int, string> Clean) Validate(IEnumerable<FormField> fields, IEnumerable<AnswerInput> answers)
    {
        var errors = new Dictionary<string, string[]>();
        var clean = new Dictionary<int, string>();
        var list = answers.ToList();
        var fieldIds = fields.Select(f => f.Id).ToHashSet();

        foreach (var a in list.Where(a => !fieldIds.Contains(a.FieldId)))
            errors[$"answers[{a.FieldId}]"] = ["Unknown form field."];

        foreach (var f in fields)
        {
            var key = $"answers[{f.Id}]";
            var answer = list.LastOrDefault(a => a.FieldId == f.Id);
            var vals = (answer?.Values ?? (answer?.Value is null ? [] : [answer.Value]))
                .Select(v => v?.Trim() ?? "").Where(v => v.Length > 0).ToList();
            var options = JsonHelper.ToList(f.OptionsJson);

            if (vals.Count == 0)
            {
                if (f.IsRequired) errors[key] = [$"{f.Label} is required."];
                continue;
            }
            string? err = null;
            var v0 = vals[0];
            switch (f.Type)
            {
                case FieldType.ShortText:
                case FieldType.LongText:
                    var max = f.MaxLength ?? (f.Type == FieldType.ShortText ? 500 : 5000);
                    if (v0.Length > max) err = $"{f.Label} must be at most {max} characters.";
                    else if (f.MinLength is int mn && v0.Length < mn) err = $"{f.Label} must be at least {mn} characters.";
                    break;
                case FieldType.Email:
                    if (v0.Length > 200 || !Email.IsMatch(v0)) err = $"{f.Label} must be a valid email address.";
                    break;
                case FieldType.Phone:
                    if (!Phone.IsMatch(v0)) err = $"{f.Label} must be a valid phone number.";
                    break;
                case FieldType.Number:
                    if (!decimal.TryParse(v0, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var n)) err = $"{f.Label} must be a number.";
                    else if (f.MinValue is decimal lo && n < lo) err = $"{f.Label} must be at least {lo}.";
                    else if (f.MaxValue is decimal hi && n > hi) err = $"{f.Label} must be at most {hi}.";
                    break;
                case FieldType.Date:
                    if (!DateOnly.TryParseExact(v0, "yyyy-MM-dd", out _)) err = $"{f.Label} must be a date (yyyy-MM-dd).";
                    break;
                case FieldType.Dropdown:
                case FieldType.Radio:
                    if (vals.Count > 1 || !options.Contains(v0)) err = $"Choose a valid option for {f.Label}.";
                    break;
                case FieldType.Checkbox:
                    if (vals.Any(v => !options.Contains(v))) err = $"Choose valid options for {f.Label}.";
                    break;
            }
            if (err is not null) { errors[key] = [err]; continue; }
            clean[f.Id] = string.Join(", ", vals.Distinct());
        }
        return (errors, clean);
    }
}
