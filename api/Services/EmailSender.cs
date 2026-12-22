using System.Net;
using System.Net.Mail;

namespace FreshCart.Api.Services;

public interface IEmailSender
{
    bool IsConfigured { get; }
    Task SendOtpAsync(string to, string code, string purpose);
}

/// <summary>
/// Sends the verification code over SMTP (Gmail app password in production).
/// With no SMTP credentials configured it writes the code to the log instead, so local runs and
/// the deployed demo keep working before the mailbox is connected.
/// </summary>
public class EmailSender : IEmailSender
{
    private readonly ILogger<EmailSender> _logger;
    private readonly string? _host;
    private readonly int _port;
    private readonly string? _user;
    private readonly string? _password;
    private readonly string _from;

    public EmailSender(ILogger<EmailSender> logger, IConfiguration config)
    {
        _logger = logger;
        _host = Environment.GetEnvironmentVariable("SMTP_HOST") ?? config["Smtp:Host"];
        _port = int.TryParse(Environment.GetEnvironmentVariable("SMTP_PORT") ?? config["Smtp:Port"], out var p) ? p : 587;
        _user = Environment.GetEnvironmentVariable("SMTP_USER") ?? config["Smtp:User"];
        _password = Environment.GetEnvironmentVariable("SMTP_PASSWORD") ?? config["Smtp:Password"];
        _from = Environment.GetEnvironmentVariable("SMTP_FROM") ?? config["Smtp:From"] ?? _user ?? "no-reply@freshcart.dev";
    }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_host) && !string.IsNullOrWhiteSpace(_user) && !string.IsNullOrWhiteSpace(_password);

    public async Task SendOtpAsync(string to, string code, string purpose)
    {
        if (!IsConfigured)
        {
            _logger.LogWarning("SMTP is not configured. Verification code for {Email} ({Purpose}): {Code}", to, purpose, code);
            return;
        }

        var subject = "Your FreshCart verification code";
        var text = $"Your FreshCart verification code is {code}. It expires in 10 minutes. " +
                   "If you did not ask for this code, you can ignore this email.";
        var html = $@"<div style=""font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#222"">
  <p>Your FreshCart verification code is:</p>
  <p style=""font-size:28px;font-weight:bold;letter-spacing:6px;margin:16px 0"">{code}</p>
  <p>The code expires in 10 minutes. If you did not ask for it, you can ignore this email.</p>
</div>";

        using var message = new MailMessage(_from, to, subject, text) { IsBodyHtml = true };
        message.Body = html;
        message.BodyEncoding = System.Text.Encoding.UTF8;

        using var client = new SmtpClient(_host, _port)
        {
            EnableSsl = true,
            Credentials = new NetworkCredential(_user, _password)
        };

        try
        {
            await client.SendMailAsync(message);
            _logger.LogInformation("Verification code sent to {Email} ({Purpose})", to, purpose);
        }
        catch (Exception ex)
        {
            // Never fail signup because the mail server is unhappy; the code is still logged.
            _logger.LogError(ex, "Could not send the verification email to {Email}. Code: {Code}", to, code);
        }
    }
}
