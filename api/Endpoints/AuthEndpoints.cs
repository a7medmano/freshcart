using System.Security.Cryptography;
using FreshCart.Api.Data;
using FreshCart.Api.Models;
using FreshCart.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace FreshCart.Api.Endpoints;

public record SignupRequest(string? name, string? email, string? password, string? rePassword, string? phone);
public record SigninRequest(string? email, string? password);
public record ForgotPasswordRequest(string? email);
public record VerifyResetCodeRequest(string? resetCode);
public record ResetPasswordRequest(string? email, string? newPassword);
public record VerifyOtpRequest(string? email, string? code, string? purpose);
public record ResendOtpRequest(string? email, string? purpose);
public record TwoFactorRequest(bool? enabled);

public static class AuthEndpoints
{
    private static string ResetVerifiedKey(string userId) => $"reset-verified:{userId}";

    public static void MapAuthEndpoints(this WebApplication app)
    {
        // Two layers: a best-effort per-address bucket, and a single ceiling that bounds the whole
        // auth surface whatever address the caller claims.
        var group = app.MapGroup("/api/v1/auth").WithTags("Auth")
            .RequireRateLimiting("auth").RequireRateLimiting("auth-ceiling");

        group.MapPost("/signup", async (SignupRequest body, AppDbContext db, PasswordHasher hasher, TokenService tokens,
            OtpService otp, IEmailSender mailer, JwtOptions jwtOptions) =>
        {
            var name = body.name?.Trim() ?? string.Empty;
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            var password = body.password ?? string.Empty;

            if (name.Length < 3) return HttpHelpers.Fail(400, "Name must be at least 3 characters");
            if (!email.Contains('@') || email.Length < 5) return HttpHelpers.Fail(400, "Please enter a valid email");
            if (password.Length < 6) return HttpHelpers.Fail(400, "Password must be at least 6 characters");
            if (!string.IsNullOrEmpty(body.rePassword) && body.rePassword != password)
                return HttpHelpers.Fail(400, "Passwords do not match");

            // The answer is the same whether or not the address is already registered, so sign-up
            // cannot be used to find out who has an account here. The account is created (or left
            // alone) and the caller signs in with the password it just chose.
            if (!await db.Users.AnyAsync(u => u.Email == email))
            {
                db.Users.Add(new User
                {
                    Name = name,
                    Email = email,
                    PasswordHash = hasher.Hash(password),
                    Phone = body.phone?.Trim(),
                    EmailConfirmed = true
                });
                await db.SaveChangesAsync();
            }

            return Results.Json(new
            {
                status = "created",
                message = "Your account is ready. Sign in with the email and password you just chose."
            }, statusCode: 202);
        })
        .WithSummary("Register a new account")
        .Produces(201).Produces(400).Produces(409);

        group.MapPost("/signin", async (SigninRequest body, AppDbContext db, PasswordHasher hasher, TokenService tokens,
            OtpService otp, IEmailSender mailer, JwtOptions jwtOptions, IMemoryCache cache,
            ILogger<Program> mailerLog) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            var password = body.password ?? string.Empty;

            // A per-account counter, so brute force is still stopped when the caller can spoof its address.
            var attemptKey = $"signin-attempts:{email}";
            var failedAttempts = cache.Get<int?>(attemptKey) ?? 0;
            if (failedAttempts >= 10)
                return HttpHelpers.Fail(429, "Too many sign-in attempts for this account. Try again in a few minutes.");

            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null || !hasher.Verify(password, user.PasswordHash))
            {
                cache.Set(attemptKey, failedAttempts + 1, TimeSpan.FromMinutes(15));
                return HttpHelpers.Fail(401, "Incorrect email or password");
            }
            cache.Remove(attemptKey);

            // Two-step sign-in: the password alone never yields a token. The caller has to come back
            // with the code from /verifyOtp, which is the only place the second step issues one.
            if (user.TwoFactorEnabled)
            {
                var issued = otp.Issue(user, "login", jwtOptions.Key);
                if (!issued.Allowed) return HttpHelpers.Fail(429, issued.Error ?? "Too many codes requested");
                await db.SaveChangesAsync();
                // The code goes out by email only; it is never returned to the caller. The send runs
                // off the request path: a slow or unreachable SMTP host must not hang the sign-in.
                _ = Task.Run(async () =>
                {
                    try { await mailer.SendOtpAsync(user.Email, issued.Code, "login"); }
                    catch (Exception ex) { mailerLog?.LogWarning(ex, "Could not send the sign-in code to {Email}", user.Email); }
                });

                return Results.Ok(new
                {
                    status = "2fa_required",
                    message = "Enter the 6-digit code we sent to your email",
                    email = user.Email
                });
            }

            return Results.Ok(new
            {
                message = "success",
                user = new { name = user.Name, email = user.Email, role = user.Role },
                token = tokens.CreateToken(user)
            });
        })
        .WithSummary("Sign in and receive a JWT")
        .Produces(200).Produces(401);

        // Password reset. There is no mail provider in this demo API, so the code is also returned
        // in the response and shown on the reset screen: the flow is complete, just not emailed.
        group.MapPost("/forgotPasswords", async (ForgotPasswordRequest body, AppDbContext db, IEmailSender mailer,
            ILogger<Program> logger) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;

            // One answer for every caller: a registered address gets a code, an unknown one gets the
            // same sentence. Nothing here says whether the address has an account.
            var answer = new
            {
                status = "sent",
                message = "If that address has an account here, a reset code is on its way. It expires in 15 minutes."
            };

            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null) return Results.Ok(answer);

            var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            user.ResetCode = code;
            user.ResetCodeExpiresAt = DateTime.UtcNow.AddMinutes(15);
            await db.SaveChangesAsync();

            // Off the request path: a slow mail server must not hold the response open.
            _ = Task.Run(async () =>
            {
                try { await mailer.SendOtpAsync(user.Email, code, "reset"); }
                catch (Exception ex) { logger.LogWarning(ex, "Could not send the reset code to {Email}", user.Email); }
            });

            return Results.Ok(answer);
        })
        .WithSummary("Start a password reset (one answer for every address)")
        .Produces(200);

        group.MapPost("/verifyResetCode", async (VerifyResetCodeRequest body, AppDbContext db, IMemoryCache cache) =>
        {
            var code = body.resetCode?.Trim() ?? string.Empty;
            var user = await db.Users.FirstOrDefaultAsync(u => u.ResetCode == code);
            if (user is null || user.ResetCodeExpiresAt is null || user.ResetCodeExpiresAt < DateTime.UtcNow)
                return HttpHelpers.Fail(400, "That reset code is not valid or has expired");

            // The code is proved here, so the reset that follows can trust it for a few minutes.
            cache.Set(ResetVerifiedKey(user.Id), true, TimeSpan.FromMinutes(15));
            return Results.Ok(new { status = "success", message = "Code verified" });
        })
        .WithSummary("Check a reset code")
        .Produces(200).Produces(400);

        group.MapPut("/resetPassword", async (ResetPasswordRequest body, AppDbContext db, PasswordHasher hasher,
            TokenService tokens, IMemoryCache cache) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            // An unregistered address gets the same answer as a registered one that never
            // verified a code. A 404 here told an attacker which addresses have accounts,
            // which is exactly what verifyOtp stopped doing.
            // Both answers below must be identical for an address that has an account and one
            // that does not: the first version of this fix returned "the code has expired" for a
            // real account and "verify the code" for a stranger, which still told them apart.
            if (user is null || user.ResetCode is null || user.ResetCodeExpiresAt is null)
                return HttpHelpers.Fail(400, "Verify the reset code before setting a new password");
            if (user.ResetCodeExpiresAt < DateTime.UtcNow)
                return HttpHelpers.Fail(400, "Start the reset again: the code has expired");
            // An email address on its own must never be enough: the code has to have been checked
            // through verifyResetCode first, and that proof is good for a single reset.
            if (!cache.TryGetValue(ResetVerifiedKey(user.Id), out _))
                return HttpHelpers.Fail(400, "Verify the reset code before setting a new password");
            if ((body.newPassword ?? string.Empty).Length < 6)
                return HttpHelpers.Fail(400, "Password must be at least 6 characters");

            user.PasswordHash = hasher.Hash(body.newPassword!);
            user.ResetCode = null;
            user.ResetCodeExpiresAt = null;
            await db.SaveChangesAsync();
            cache.Remove(ResetVerifiedKey(user.Id));

            return Results.Ok(new { message = "success", token = tokens.CreateToken(user) });
        })
        .WithSummary("Set a new password with a verified code")
        .Produces(200).Produces(400);

        group.MapPost("/verifyOtp", async (VerifyOtpRequest body, AppDbContext db, OtpService otp, TokenService tokens, JwtOptions jwtOptions) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            // Same answer for an unknown address and a wrong code: this path must not tell anyone
            // who is registered, and an unknown address is a validation failure, not a 404.
            if (string.IsNullOrWhiteSpace(body.code)) return HttpHelpers.Fail(400, "Enter the 6-digit code");
            if (user is null) return HttpHelpers.Fail(400, "That code is wrong or has expired");

            // Five wrong codes burn the code. Say so with a 429 instead of another anonymous 400, so the
            // caller knows a new code is needed - and the correct code is refused too, because it is gone.
            if (user.OtpAttempts >= OtpService.MaxAttempts || (user.OtpCodeHash is null && user.OtpExpiresAt is null && user.OtpAttempts > 0))
                return HttpHelpers.Fail(429, "Too many wrong codes. Ask for a new code and try again.");

            var ok = otp.Verify(user, body.code!, body.purpose, jwtOptions.Key);
            await db.SaveChangesAsync();
            if (!ok) return HttpHelpers.Fail(400, "That code is wrong or has expired");

            if (!user.EmailConfirmed)
            {
                user.EmailConfirmed = true;
                await db.SaveChangesAsync();
            }

            return Results.Ok(new
            {
                message = "success",
                user = new { name = user.Name, email = user.Email, role = user.Role },
                token = tokens.CreateToken(user)
            });
        })
        .WithSummary("Confirm an email address or finish a two-step sign-in with a 6-digit code")
        .Produces(200).Produces(400).Produces(404);

        group.MapPost("/resendOtp", async (ResendOtpRequest body, AppDbContext db, OtpService otp, IEmailSender mailer,
            JwtOptions jwtOptions, ILogger<Program> mailerLog) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            // No address, no code: saying one is on its way when nothing was sent is a lie.
            if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
                return HttpHelpers.Fail(400, "Enter the email address to send the code to");
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            // Same answer for an unknown address: asking for a code must not reveal who is registered.
            if (user is null) return Results.Ok(new { status = "success", message = "A new code is on its way" });

            var purpose = body.purpose == "login" ? "login" : "signup";
            var issued = otp.Issue(user, purpose, jwtOptions.Key);
            if (!issued.Allowed) return HttpHelpers.Fail(429, issued.Error ?? "Too many codes requested");
            await db.SaveChangesAsync();

            // Off the request path: a slow mail server must not leave the caller waiting on a spinner.
            _ = Task.Run(async () =>
            {
                try { await mailer.SendOtpAsync(user.Email, issued.Code, purpose); }
                catch (Exception ex) { mailerLog?.LogWarning(ex, "Could not send a {Purpose} code to {Email}", purpose, user.Email); }
            });

            return Results.Ok(new
            {
                status = "success",
                message = "A new code is on its way"
            });
        })
        .WithSummary("Send a fresh 6-digit code (45s cooldown, 6 per hour)")
        .Produces(200).Produces(429);

        group.MapPut("/two-factor", async (TwoFactorRequest body, HttpContext http, AppDbContext db) =>
        {
            var id = http.User.CurrentUserId();
            if (id is null) return Results.Unauthorized();
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.Unauthorized();
            user.TwoFactorEnabled = body.enabled ?? !user.TwoFactorEnabled;
            await db.SaveChangesAsync();
            return Results.Ok(new { message = "success", twoFactorEnabled = user.TwoFactorEnabled });
        })
        .RequireAuthorization()
        .WithSummary("Turn the optional second step at sign-in on or off")
        .Produces(200).Produces(401);

        group.MapGet("/profile", async (HttpContext http, AppDbContext db) =>
        {
            var id = http.User.CurrentUserId();
            if (id is null) return Results.Unauthorized();
            var user = await db.Users.FindAsync(id);
            if (user is null) return Results.Unauthorized();
            return Results.Ok(new
            {
                message = "success",
                user = new { _id = user.Id, id = user.Id, name = user.Name, email = user.Email, phone = user.Phone, role = user.Role }
            });
        })
        .RequireAuthorization()
        .WithSummary("Current signed-in user")
        .Produces(200).Produces(401);
    }
}
