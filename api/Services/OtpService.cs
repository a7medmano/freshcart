using System.Security.Cryptography;
using System.Text;
using FreshCart.Api.Models;

namespace FreshCart.Api.Services;

public class OtpService
{
    public const int ValidityMinutes = 10;
    public const int MaxAttempts = 5;
    private static readonly TimeSpan ResendCooldown = TimeSpan.FromSeconds(45);
    private const int MaxSendsPerHour = 6;

    public record Issued(string Code, bool Allowed, string? Error);

    /// <summary>Creates a fresh 6-digit code and stores only its hash on the user.</summary>
    public Issued Issue(User user, string purpose, string? pepper)
    {
        var now = DateTime.UtcNow;

        if (user.OtpLastSentAt is not null && now - user.OtpLastSentAt.Value < ResendCooldown)
        {
            var wait = (int)Math.Ceiling((ResendCooldown - (now - user.OtpLastSentAt.Value)).TotalSeconds);
            return new Issued(string.Empty, false, $"Please wait {wait} seconds before asking for a new code");
        }

        if (user.OtpWindowStart is null || now - user.OtpWindowStart.Value > TimeSpan.FromHours(1))
        {
            user.OtpWindowStart = now;
            user.OtpSendCount = 0;
        }
        if (user.OtpSendCount >= MaxSendsPerHour)
            return new Issued(string.Empty, false, "Too many codes requested. Try again in an hour");

        var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        user.OtpCodeHash = Hash(code, pepper);
        user.OtpExpiresAt = now.AddMinutes(ValidityMinutes);
        user.OtpAttempts = 0;
        user.OtpPurpose = purpose;
        user.OtpLastSentAt = now;
        user.OtpSendCount++;

        return new Issued(code, true, null);
    }

    /// <summary>Checks a code, counting failed attempts and burning the code after too many.</summary>
    public bool Verify(User user, string code, string? purpose, string? pepper)
    {
        if (user.OtpCodeHash is null || user.OtpExpiresAt is null) return false;
        if (user.OtpExpiresAt < DateTime.UtcNow) return false;
        if (user.OtpAttempts >= MaxAttempts) return false;
        if (!string.IsNullOrWhiteSpace(purpose) && user.OtpPurpose != purpose) return false;

        if (Hash(code.Trim(), pepper) != user.OtpCodeHash)
        {
            user.OtpAttempts++;
            if (user.OtpAttempts >= MaxAttempts)
            {
                user.OtpCodeHash = null;
                user.OtpExpiresAt = null;
            }
            return false;
        }

        user.OtpCodeHash = null;
        user.OtpExpiresAt = null;
        user.OtpAttempts = 0;
        user.OtpPurpose = null;
        return true;
    }

    /// <summary>SHA-256 with a server-side pepper: the plain code is never stored.</summary>
    private static string Hash(string code, string? pepper)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(code + "|" + (pepper ?? string.Empty)));
        return Convert.ToHexString(bytes);
    }
}
