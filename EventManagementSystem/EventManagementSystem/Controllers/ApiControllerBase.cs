using EventManagementSystem.Common;
using EventManagementSystem.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace EventManagementSystem.Controllers;

/// Maps service Results to HTTP responses so controllers stay thin.
[ApiController]
public abstract class ApiControllerBase : ControllerBase
{
    protected ActionResult<T> Respond<T>(Result<T> r) => r.Status switch
    {
        ResultStatus.Ok => new ActionResult<T>(r.Value!),
        ResultStatus.Created => new ActionResult<T>(new ObjectResult(r.Value) { StatusCode = StatusCodes.Status201Created }),
        _ => new ActionResult<T>(ToFailure(r.Failure!))
    };

    protected IActionResult Respond(Result r) => r.IsSuccess ? NoContent() : ToFailure(r.Failure!);

    protected IActionResult RespondFile(Result<FileResultDto> r) =>
        !r.IsSuccess ? ToFailure(r.Failure!)
        : r.Value!.FileName is null ? File(r.Value.Bytes, r.Value.ContentType)
        : File(r.Value.Bytes, r.Value.ContentType, r.Value.FileName);

    private static ActionResult ToFailure(Failure f)
    {
        var pd = new ProblemDetails { Title = f.Title, Detail = f.Detail };
        if (f.Reason is not null) pd.Extensions["reason"] = f.Reason;
        switch (f.Status)
        {
            case ResultStatus.NotFound:
                pd.Status = 404; pd.Title ??= "Not found."; return new NotFoundObjectResult(pd);
            case ResultStatus.Invalid:
                return new BadRequestObjectResult(new ValidationProblemDetails(f.Errors ?? new()) { Status = 400, Title = "One or more validation errors occurred." });
            case ResultStatus.Conflict:
                pd.Status = 409; return new ConflictObjectResult(pd);
            case ResultStatus.Unauthorized:
                pd.Status = 401; return new ObjectResult(pd) { StatusCode = 401 };
            case ResultStatus.Forbidden:
                pd.Status = 403; return new ObjectResult(pd) { StatusCode = 403 };
            default:
                pd.Status = 500; pd.Title ??= "Unexpected error."; return new ObjectResult(pd) { StatusCode = 500 };
        }
    }
}

/// Base for every organization-scoped controller. The organization id comes ONLY from the JWT,
/// and services/repositories filter every query by it (tenant isolation on the server).
[Authorize(Roles = Roles.Organization)]
public abstract class OrgControllerBase : ApiControllerBase
{
    protected int OrgId => int.Parse(User.FindFirstValue("sub")!);
}
