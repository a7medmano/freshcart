using FreshCart.Api.Data;
using FreshCart.Api.Models;
using FreshCart.Api.Services;
using Microsoft.EntityFrameworkCore;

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
    public static void MapAuthEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/v1/auth").WithTags("Auth");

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

            if (await db.Users.AnyAsync(u => u.Email == email))
                return HttpHelpers.Fail(409, "This email is already registered");

            var user = new User
            {
                Name = name,
                Email = email,
                PasswordHash = hasher.Hash(password),
                Phone = body.phone?.Trim(),
                EmailConfirmed = false
            };
            db.Users.Add(user);
            await db.SaveChangesAsync();

            var issued = otp.Issue(user, "signup", jwtOptions.Key);
            if (!issued.Allowed) return HttpHelpers.Fail(429, issued.Error ?? "Too many codes requested");
            await db.SaveChangesAsync();
            await mailer.SendOtpAsync(user.Email, issued.Code, "signup");

            return Results.Json(new
            {
                message = "success",
                requiresOtp = true,
                purpose = "signup",
                email = user.Email,
                user = new { name = user.Name, email = user.Email, role = user.Role },
                // Only while no mail provider is connected: makes the demo flow usable.
                devCode = mailer.IsConfigured ? null : issued.Code
            }, statusCode: 201);
        })
        .WithSummary("Register a new account")
        .Produces(201).Produces(400).Produces(409);

        group.MapPost("/signin", async (SigninRequest body, AppDbContext db, PasswordHasher hasher, TokenService tokens,
            OtpService otp, IEmailSender mailer, JwtOptions jwtOptions) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            var password = body.password ?? string.Empty;

            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null || !hasher.Verify(password, user.PasswordHash))
                return HttpHelpers.Fail(401, "Incorrect email or password");

            if (!user.EmailConfirmed)
            {
                var code = otp.Issue(user, "signup", jwtOptions.Key);
                if (code.Allowed)
                {
                    await db.SaveChangesAsync();
                    await mailer.SendOtpAsync(user.Email, code.Code, "signup");
                }
                return Results.Json(new
                {
                    status = "fail",
                    message = "Confirm your email first: we sent you a 6-digit code",
                    requiresOtp = true,
                    purpose = "signup",
                    email = user.Email
                }, statusCode: 403);
            }

            if (user.TwoFactorEnabled)
            {
                var issued = otp.Issue(user, "login", jwtOptions.Key);
                if (!issued.Allowed) return HttpHelpers.Fail(429, issued.Error ?? "Too many codes requested");
                await db.SaveChangesAsync();
                await mailer.SendOtpAsync(user.Email, issued.Code, "login");
                return Results.Ok(new
                {
                    message = "otp_required",
                    requiresOtp = true,
                    purpose = "login",
                    email = user.Email,
                    devCode = mailer.IsConfigured ? null : issued.Code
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
        group.MapPost("/forgotPasswords", async (ForgotPasswordRequest body, AppDbContext db, ILogger<Program> logger) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null) return HttpHelpers.Fail(404, "No account is registered with this email");

            var code = Random.Shared.Next(100000, 999999).ToString();
            user.ResetCode = code;
            user.ResetCodeExpiresAt = DateTime.UtcNow.AddMinutes(15);
            await db.SaveChangesAsync();
            logger.LogInformation("Password reset code for {Email}: {Code}", email, code);

            return Results.Ok(new
            {
                status = "success",
                message = "Reset code sent to your email",
                demoResetCode = code,
                note = "This demo API has no mail provider, so the code is returned here instead of being emailed."
            });
        })
        .WithSummary("Start a password reset")
        .Produces(200).Produces(404);

        group.MapPost("/verifyResetCode", async (VerifyResetCodeRequest body, AppDbContext db) =>
        {
            var code = body.resetCode?.Trim() ?? string.Empty;
            var user = await db.Users.FirstOrDefaultAsync(u => u.ResetCode == code);
            if (user is null || user.ResetCodeExpiresAt is null || user.ResetCodeExpiresAt < DateTime.UtcNow)
                return HttpHelpers.Fail(400, "That reset code is not valid or has expired");

            return Results.Ok(new { status = "success", message = "Code verified" });
        })
        .WithSummary("Check a reset code")
        .Produces(200).Produces(400);

        group.MapPut("/resetPassword", async (ResetPasswordRequest body, AppDbContext db, PasswordHasher hasher, TokenService tokens) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null) return HttpHelpers.Fail(404, "No account is registered with this email");
            if (user.ResetCode is null || user.ResetCodeExpiresAt is null || user.ResetCodeExpiresAt < DateTime.UtcNow)
                return HttpHelpers.Fail(400, "Start the reset again: the code has expired");
            if ((body.newPassword ?? string.Empty).Length < 6)
                return HttpHelpers.Fail(400, "Password must be at least 6 characters");

            user.PasswordHash = hasher.Hash(body.newPassword!);
            user.ResetCode = null;
            user.ResetCodeExpiresAt = null;
            await db.SaveChangesAsync();

            return Results.Ok(new { message = "success", token = tokens.CreateToken(user) });
        })
        .WithSummary("Set a new password with a verified code")
        .Produces(200).Produces(400).Produces(404);

        group.MapPost("/verifyOtp", async (VerifyOtpRequest body, AppDbContext db, OtpService otp, TokenService tokens, JwtOptions jwtOptions) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null) return HttpHelpers.Fail(404, "No account is registered with this email");
            if (string.IsNullOrWhiteSpace(body.code)) return HttpHelpers.Fail(400, "Enter the 6-digit code");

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

        group.MapPost("/resendOtp", async (ResendOtpRequest body, AppDbContext db, OtpService otp, IEmailSender mailer, JwtOptions jwtOptions) =>
        {
            var email = body.email?.Trim().ToLowerInvariant() ?? string.Empty;
            var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
            if (user is null) return HttpHelpers.Fail(404, "No account is registered with this email");

            var purpose = body.purpose == "login" ? "login" : "signup";
            var issued = otp.Issue(user, purpose, jwtOptions.Key);
            if (!issued.Allowed) return HttpHelpers.Fail(429, issued.Error ?? "Too many codes requested");
            await db.SaveChangesAsync();
            await mailer.SendOtpAsync(user.Email, issued.Code, purpose);

            return Results.Ok(new
            {
                status = "success",
                message = "A new code is on its way",
                devCode = mailer.IsConfigured ? null : issued.Code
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
