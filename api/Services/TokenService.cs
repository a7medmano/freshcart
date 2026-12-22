using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using FreshCart.Api.Models;
using Microsoft.IdentityModel.Tokens;

namespace FreshCart.Api.Services;

public class TokenService
{
    private readonly JwtOptions _options;

    public TokenService(JwtOptions options) => _options = options;

    /// <summary>
    /// The Angular client decodes this token with jwt-decode and reads <c>id</c>, so the claim names
    /// are kept exactly as the front end expects them.
    /// </summary>
    public string CreateToken(User user)
    {
        var claims = new[]
        {
            new Claim("id", user.Id),
            new Claim("name", user.Name),
            new Claim("email", user.Email),
            new Claim("role", user.Role)
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Key));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddDays(_options.ExpiryDays),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
