namespace FreshCart.Api.Services;

public class JwtOptions
{
    public string Key { get; init; } = string.Empty;
    public string Issuer { get; init; } = "freshcart-api";
    public string Audience { get; init; } = "freshcart-web";
    public int ExpiryDays { get; init; } = 7;

    public static JwtOptions FromConfiguration(IConfiguration config)
    {
        var key = Environment.GetEnvironmentVariable("JWT_KEY")
                  ?? config["Jwt:Key"]
                  ?? "freshcart-development-signing-key-change-me-32chars";
        if (key.Length < 32) key = key.PadRight(32, '0');
        return new JwtOptions
        {
            Key = key,
            Issuer = Environment.GetEnvironmentVariable("JWT_ISSUER") ?? config["Jwt:Issuer"] ?? "freshcart-api",
            Audience = Environment.GetEnvironmentVariable("JWT_AUDIENCE") ?? config["Jwt:Audience"] ?? "freshcart-web"
        };
    }
}
