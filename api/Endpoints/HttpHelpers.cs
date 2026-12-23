using System.Diagnostics;
using System.Security.Claims;

namespace FreshCart.Api.Endpoints;

public static class HttpHelpers
{
    /// <summary>The JWT issued by TokenService carries the user id in the <c>id</c> claim.</summary>
    public static string? CurrentUserId(this ClaimsPrincipal user) => user.FindFirst("id")?.Value;

    /// <summary>Absolute base URL of this request, used to turn stored image paths into full URLs.</summary>
    public static string BaseUrl(this HttpRequest request) => $"{request.Scheme}://{request.Host}";

    /// <summary>
    /// A failure as an RFC 9457 problem document. The message is repeated in the <c>message</c>
    /// extension so clients written against the old shape keep working.
    /// </summary>
    public static IResult Fail(int status, string message) => Results.Problem(
        detail: message,
        statusCode: status,
        title: status switch
        {
            400 => "Bad request",
            401 => "Unauthorized",
            403 => "Forbidden",
            404 => "Not found",
            409 => "Conflict",
            422 => "The request is not valid",
            429 => "Too many requests",
            _ => "The request could not be handled"
        },
        extensions: new Dictionary<string, object?>
        {
            ["status"] = "fail",
            ["message"] = message,
            ["traceId"] = Activity.Current?.Id ?? Guid.NewGuid().ToString("N")
        });
}
