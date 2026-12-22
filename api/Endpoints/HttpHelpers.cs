using System.Security.Claims;

namespace FreshCart.Api.Endpoints;

public static class HttpHelpers
{
    /// <summary>The JWT issued by TokenService carries the user id in the <c>id</c> claim.</summary>
    public static string? CurrentUserId(this ClaimsPrincipal user) => user.FindFirst("id")?.Value;

    /// <summary>Absolute base URL of this request, used to turn stored image paths into full URLs.</summary>
    public static string BaseUrl(this HttpRequest request) => $"{request.Scheme}://{request.Host}";

    public static IResult Fail(int status, string message) =>
        Results.Json(new { status = "fail", message }, statusCode: status);
}
