using System.Text;
using FreshCart.Api.Data;
using FreshCart.Api.Endpoints;
using FreshCart.Api.Infrastructure;
using FreshCart.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

// Render (and most container hosts) inject the port to listen on.
var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(port))
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// Storage: DATABASE_URL (Postgres) in production, SQLite for local runs.
var databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
builder.Services.AddDbContext<AppDbContext>(options =>
{
    if (!string.IsNullOrWhiteSpace(databaseUrl))
        options.UseNpgsql(ConnectionStrings.FromDatabaseUrl(databaseUrl));
    else
        options.UseSqlite(builder.Configuration.GetConnectionString("Default") ?? "Data Source=freshcart.db");
});

var jwtOptions = JwtOptions.FromConfiguration(builder.Configuration);
builder.Services.AddSingleton(jwtOptions);
builder.Services.AddSingleton<TokenService>();
builder.Services.AddSingleton<PasswordHasher>();
builder.Services.AddSingleton<OtpService>();
builder.Services.AddSingleton<IEmailSender, EmailSender>();

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Key)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(2)
        };
        // The Angular client sends the JWT in a `token` header; Swagger and curl can use Bearer.
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var header = context.Request.Headers["token"].FirstOrDefault();
                if (!string.IsNullOrWhiteSpace(header)) context.Token = header;
                return Task.CompletedTask;
            }
        };
    });
builder.Services.AddAuthorization();

// Only the deployed front ends may call this API from a browser. CORS_ORIGINS replaces the list.
var corsOrigins = (Environment.GetEnvironmentVariable("CORS_ORIGINS")
                   ?? builder.Configuration["Cors:Origins"]
                   ?? "https://freshcart-ng.vercel.app,https://freshcart-ahmed.vercel.app,http://localhost:4200")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.WithOrigins(corsOrigins).AllowAnyHeader().AllowAnyMethod()));

// Remembers which password resets passed the code check, for the short window before the new password is set.
builder.Services.AddMemoryCache();

// Problem documents for every failure, including the ones no endpoint writes by hand.
builder.Services.AddProblemResponses();

// Render sits in front of the app, so the client address arrives in X-Forwarded-For; without
// this the limiter below would see one address for every visitor and throttle them together.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
    // Trust exactly one hop: Render's own proxy appends the real client address, so the right-most
    // entry is the one to believe. Without this a caller can send its own X-Forwarded-For and get a
    // fresh rate-limit bucket on every request.
    options.ForwardLimit = 1;
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        ClientAddress(context), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 20,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));
    // A single ceiling for the whole auth surface. The address a caller reports cannot be trusted
    // on this host, so the per-address buckets above are best-effort; this one bounds total traffic
    // no matter what the caller sends.
    options.AddPolicy("auth-ceiling", context => RateLimitPartition.GetFixedWindowLimiter(
        "auth-ceiling", _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 240,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));
    options.AddPolicy("write", context => RateLimitPartition.GetFixedWindowLimiter(
        ClientAddress(context), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 120,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));
});

static string ClientAddress(HttpContext context) =>
    context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "FreshCart API",
        Version = "v1",
        Description = "Products, cart, orders, wish list and JWT auth for the FreshCart Angular client."
    });
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "token",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste the JWT returned by /api/v1/auth/signin."
    });
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// First in the pipeline: HEAD behaves like GET, control characters are refused, and every failure
// leaves as a problem document. UseRouting is called explicitly so those run before route matching.
app.UseProblemResponses();
app.UseRouting();

// Response headers every browser should see on every answer. The API returns JSON, so the
// content policy can be strict; Swagger UI only runs in development and is not affected.
app.Use(async (context, next) =>
{
    var headers = context.Response.Headers;
    headers["X-Content-Type-Options"] = "nosniff";
    headers["Referrer-Policy"] = "no-referrer";
    headers["X-Frame-Options"] = "DENY";
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
    if (!app.Environment.IsDevelopment())
        headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
    await next();
});

app.UseForwardedHeaders();
app.UseCors();
app.UseRateLimiter();
app.UseStaticFiles();
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "FreshCart API v1");
        options.RoutePrefix = "swagger";
    });
}
app.UseAuthentication();
app.UseAuthorization();

await DbSeeder.InitialiseAsync(app.Services, app.Logger);

if (app.Environment.IsDevelopment())
    app.MapGet("/", () => Results.Redirect("/swagger"));
app.MapGet("/api/health", async (AppDbContext db) =>
{
    var products = await db.Products.CountAsync();
    return Results.Ok(new
    {
        status = "ok",
        products,
        storage = string.IsNullOrWhiteSpace(databaseUrl) ? "sqlite" : "postgres",
        timeUtc = DateTime.UtcNow
    });
}).WithTags("Health").WithSummary("Liveness plus the product count and the storage provider in use");

app.MapAuthEndpoints();
app.MapProductEndpoints();
app.MapCartEndpoints();
app.MapOrderEndpoints();
app.MapWishlistEndpoints();

// Unknown routes answer with a problem document, but a *known* route with the wrong method
// must keep answering 405 with Allow: a catch-all endpoint shadows the method check, so the
// 404 is written by middleware after routing instead of by a fallback endpoint.
app.Use(async (ctx, next) =>
{
    await next();
    if (ctx.Response.StatusCode == StatusCodes.Status404NotFound && !ctx.Response.HasStarted && ctx.GetEndpoint() is null)
    {
        // Written directly: WriteAsJsonAsync overwrites the content type with application/json,
        // and a problem document has to say application/problem+json.
        ctx.Response.ContentType = "application/problem+json";
        await ctx.Response.WriteAsync(System.Text.Json.JsonSerializer.Serialize(new
        {
            type = "https://tools.ietf.org/html/rfc9110#section-15.5.5",
            title = "Not found",
            status = StatusCodes.Status404NotFound,
            detail = $"No endpoint matches {ctx.Request.Method} {ctx.Request.Path}.",
            instance = ctx.Request.Path.Value,
            traceId = ctx.TraceIdentifier
        }));
    }
});

app.Run();
