using System.Text.Json;
using System.Text.Json.Serialization;
using FreshCart.Api.Models;
using FreshCart.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace FreshCart.Api.Data;

public static class DbSeeder
{
    public const string DemoEmail = "demo@freshcart.dev";

    private record SeedFile(List<SeedCategory> Categories, List<SeedBrand> Brands, List<SeedProduct> Products);
    private record SeedCategory(string _id, string name, string slug, string? image, List<string>? subcategories);
    private record SeedBrand(string _id, string name, string slug, string? image);
    private record SeedProduct(
        string id, string title, string slug, string description, int quantity, decimal price,
        string imageCover, List<string> images,
        SeedCategory category, SeedBrand brand,
        double ratingsAverage, int ratingsQuantity, int sold, DateTime? createdAt);

    /// <summary>Creates the schema (and waits for a slow Postgres) then seeds the catalogue once.</summary>
    public static async Task InitialiseAsync(IServiceProvider services, ILogger logger)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        for (var attempt = 1; attempt <= 10; attempt++)
        {
            try
            {
                // Postgres runs the migrations in this repo, so a schema change reaches production by
                // deploying rather than by someone running DDL by hand. SQLite (local runs) keeps
                // EnsureCreated, and MIGRATE_ON_STARTUP=false turns the migration path off entirely.
                var onPostgres = !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("DATABASE_URL"));
                if (onPostgres)
                {
                    // Applying migrations inside the web process crashed the container (exit 139,
                    // SIGSEGV) the first time it had one to apply, so the default is to report and
                    // do nothing: migrations are applied out of process before the instance starts.
                    // Set MIGRATE_ON_STARTUP=true only if that crash has been understood.
                    var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
                    if (pending.Count > 0)
                        logger.LogWarning("Pending migrations: {Migrations}. Apply them out of process (dotnet ef database update); MIGRATE_ON_STARTUP is off.",
                            string.Join(", ", pending));
                    else
                        logger.LogInformation("Schema is up to date; no migrations to apply.");

                    if (string.Equals(Environment.GetEnvironmentVariable("MIGRATE_ON_STARTUP"), "true", StringComparison.OrdinalIgnoreCase))
                    {
                        logger.LogInformation("MIGRATE_ON_STARTUP=true: applying {Count} migration(s).", pending.Count);
                        await db.Database.MigrateAsync();
                    }
                }
                else
                {
                    await db.Database.EnsureCreatedAsync();
                }
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning("Database not ready (attempt {Attempt}/10): {Message}", attempt, ex.Message);
                if (attempt == 10) throw;
                await Task.Delay(TimeSpan.FromSeconds(3));
            }
        }

        // A ready-to-use demo account, so anyone opening the deployed app can sign in without
        // registering. Its password comes from DEMO_PASSWORD: with the variable missing the account
        // is left alone rather than given a password anyone can read in this file.
        var demoPassword = Environment.GetEnvironmentVariable("DEMO_PASSWORD");
        if (string.IsNullOrWhiteSpace(demoPassword))
        {
            logger.LogInformation(
                "Demo account {Email} not seeded: DEMO_PASSWORD is not set in this environment.", DemoEmail);
        }
        else
        {
            var hasher = scope.ServiceProvider.GetRequiredService<PasswordHasher>();
            var demo = await db.Users.FirstOrDefaultAsync(u => u.Email == DemoEmail);
            if (demo is null)
            {
                db.Users.Add(new User
                {
                    Name = "Demo User",
                    Email = DemoEmail,
                    PasswordHash = hasher.Hash(demoPassword),
                    Phone = "01000000000",
                    Role = "user",
                    EmailConfirmed = true,
                    TwoFactorEnabled = false
                });
                await db.SaveChangesAsync();
                logger.LogInformation("Seeded demo account {Email}", DemoEmail);
            }
            else if (!hasher.Verify(demoPassword, demo.PasswordHash))
            {
                // The variable changed, so rotate the stored password instead of leaving the old one.
                demo.PasswordHash = hasher.Hash(demoPassword);
                await db.SaveChangesAsync();
                logger.LogInformation("Rotated the demo account password for {Email}", DemoEmail);
            }
        }

        if (await db.Products.AnyAsync())
        {
            logger.LogInformation("Catalogue already seeded ({Count} products).", await db.Products.CountAsync());
            return;
        }

        var path = Path.Combine(AppContext.BaseDirectory, "Data", "seed-products.json");
        if (!File.Exists(path)) path = Path.Combine(Directory.GetCurrentDirectory(), "Data", "seed-products.json");
        if (!File.Exists(path))
        {
            logger.LogWarning("seed-products.json not found, skipping seed.");
            return;
        }

        var json = await File.ReadAllTextAsync(path);
        var seed = JsonSerializer.Deserialize<SeedFile>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        if (seed is null) return;

        foreach (var c in seed.Categories)
        {
            db.Categories.Add(new Category { Id = c._id, Name = c.name, Slug = c.slug, Image = c.image });
            // The shop's category page lists a category's subcategories; they live here as children.
            foreach (var sub in c.subcategories ?? new List<string>())
            {
                var slug = sub.ToLowerInvariant().Replace(' ', '-').Replace("'", string.Empty);
                db.Categories.Add(new Category
                {
                    Id = $"{c._id}-{slug}",
                    Name = sub,
                    Slug = slug,
                    Image = c.image,
                    ParentId = c._id
                });
            }
        }

        foreach (var b in seed.Brands)
            db.Brands.Add(new Brand { Id = b._id, Name = b.name, Slug = b.slug, Image = b.image });

        foreach (var p in seed.Products)
        {
            db.Products.Add(new Product
            {
                Id = p.id,
                Title = p.title,
                Slug = p.slug,
                Description = p.description ?? string.Empty,
                Quantity = p.quantity,
                Price = p.price,
                ImageCover = p.imageCover,
                Images = p.images ?? new List<string>(),
                CategoryId = p.category._id,
                BrandId = p.brand._id,
                RatingsAverage = p.ratingsAverage,
                RatingsQuantity = p.ratingsQuantity,
                Sold = p.sold,
                CreatedAt = p.createdAt ?? DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });
        }

        await db.SaveChangesAsync();
        logger.LogInformation("Seeded {Products} products, {Categories} categories, {Brands} brands.",
            seed.Products.Count, seed.Categories.Count, seed.Brands.Count);
    }
}
