namespace EventManagementSystem.Common;

public enum ResultStatus { Ok, Created, NoContent, NotFound, Conflict, Invalid, Unauthorized, Forbidden }

/// A business-rule failure. Services return these; the API layer maps them to HTTP responses.
public sealed record Failure(ResultStatus Status, string? Title = null, string? Detail = null, string? Reason = null, Dictionary<string, string[]>? Errors = null);

public static class Fail
{
    public static Failure NotFound(string? title = null) => new(ResultStatus.NotFound, title);
    public static Failure Conflict(string title, string? detail = null, string? reason = null) => new(ResultStatus.Conflict, title, detail, reason);
    public static Failure Invalid(string field, string message) => new(ResultStatus.Invalid, Errors: new() { [field] = [message] });
    public static Failure Invalid(Dictionary<string, string[]> errors) => new(ResultStatus.Invalid, Errors: errors);
    public static Failure Unauthorized(string title) => new(ResultStatus.Unauthorized, title);
    public static Failure Forbidden(string title, string? detail = null) => new(ResultStatus.Forbidden, title, detail);
}

public class Result
{
    public ResultStatus Status { get; init; }
    public Failure? Failure { get; init; }
    public bool IsSuccess => Status is ResultStatus.Ok or ResultStatus.Created or ResultStatus.NoContent;
    public static readonly Result Success = new() { Status = ResultStatus.NoContent };
    public static implicit operator Result(Failure f) => new() { Status = f.Status, Failure = f };
}

public class Result<T>
{
    public ResultStatus Status { get; init; }
    public T? Value { get; init; }
    public Failure? Failure { get; init; }
    public bool IsSuccess => Status is ResultStatus.Ok or ResultStatus.Created;
    public static Result<T> Created(T value) => new() { Status = ResultStatus.Created, Value = value };
    public static implicit operator Result<T>(T value) => new() { Status = ResultStatus.Ok, Value = value };
    public static implicit operator Result<T>(Failure f) => new() { Status = f.Status, Failure = f };
}
