using FreshCart.Api.Data;
using FreshCart.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace FreshCart.Api.Endpoints;

public static class ProductEndpoints
{
    public static void MapProductEndpoints(this WebApplication app)
    {
        app.MapGet("/api/v1/products", async (
            HttpRequest request, AppDbContext db,
            int page = 1, int limit = 40, string? keyword = null, string? category = null,
            string? brand = null, string? sort = null, decimal? minPrice = null, decimal? maxPrice = null) =>
        {
            page = page < 1 ? 1 : page;
            limit = limit is < 1 or > 100 ? 40 : limit;

            var query = db.Products.Include(p => p.Category).Include(p => p.Brand).AsQueryable();

            if (!string.IsNullOrWhiteSpace(keyword))
            {
                var k = keyword.Trim().ToLower();
                query = query.Where(p => p.Title.ToLower().Contains(k) || p.Description.ToLower().Contains(k));
            }
            if (!string.IsNullOrWhiteSpace(category))
            {
                var c = category.Trim().ToLower();
                query = query.Where(p => p.Category!.Name.ToLower() == c || p.CategoryId == category || p.Category!.Slug == c);
            }
            if (!string.IsNullOrWhiteSpace(brand))
            {
                var b = brand.Trim().ToLower();
                query = query.Where(p => p.Brand!.Name.ToLower() == b || p.BrandId == brand || p.Brand!.Slug == b);
            }
            if (minPrice is not null) query = query.Where(p => p.Price >= minPrice);
            if (maxPrice is not null) query = query.Where(p => p.Price <= maxPrice);

            query = sort switch
            {
                "price" => query.OrderBy(p => p.Price),
                "-price" => query.OrderByDescending(p => p.Price),
                "-ratingsAverage" => query.OrderByDescending(p => p.RatingsAverage),
                "-sold" => query.OrderByDescending(p => p.Sold),
                "-createdAt" => query.OrderByDescending(p => p.CreatedAt),
                _ => query.OrderBy(p => p.Title)
            };

            var total = await query.CountAsync();
            var items = await query.Skip((page - 1) * limit).Take(limit).ToListAsync();
            var pages = (int)Math.Ceiling(total / (double)limit);
            var baseUrl = request.BaseUrl();

            return Results.Ok(new
            {
                results = total,
                metadata = new
                {
                    currentPage = page,
                    numberOfPages = pages,
                    limit,
                    nextPage = page < pages ? page + 1 : (int?)null
                },
                data = items.Select(p => Mappers.ProductDto(p, baseUrl)).ToArray()
            });
        })
        .WithTags("Products")
        .WithSummary("List products with search, filtering, sorting and pagination")
        .Produces(200);

        app.MapGet("/api/v1/products/{id}", async (string id, HttpRequest request, AppDbContext db) =>
        {
            var product = await db.Products.Include(p => p.Category).Include(p => p.Brand)
                .FirstOrDefaultAsync(p => p.Id == id || p.Slug == id);
            if (product is null) return HttpHelpers.Fail(404, "Product not found");
            return Results.Ok(new { data = Mappers.ProductDto(product, request.BaseUrl()) });
        })
        .WithTags("Products")
        .WithSummary("One product by id or slug")
        .Produces(200).Produces(404);

        app.MapGet("/api/v1/categories", async (HttpRequest request, AppDbContext db) =>
        {
            // Top level only: a category's children are listed by the subcategories route.
            var categories = await db.Categories.Where(c => c.ParentId == null).OrderBy(c => c.Name).ToListAsync();
            var baseUrl = request.BaseUrl();
            return Results.Ok(new
            {
                results = categories.Count,
                data = categories.Select(c => Mappers.CategoryDto(c, baseUrl)).ToArray()
            });
        })
        .WithTags("Catalogue")
        .WithSummary("All categories")
        .Produces(200);

    app.MapGet("/api/v1/categories/{id}/subcategories", async (string id, HttpRequest request, AppDbContext db) =>
    {
        var parent = await db.Categories.FirstOrDefaultAsync(c => c.Id == id || c.Slug == id.ToLower());
        if (parent is null) return HttpHelpers.Fail(404, $"No category matches '{id}'.");
        var children = await db.Categories
            .Where(c => c.ParentId == parent.Id)
            .OrderBy(c => c.Name)
            .ToListAsync();
        var baseUrl = request.BaseUrl();
        return Results.Ok(new
        {
            results = children.Count,
            data = children.Select(c => Mappers.CategoryDto(c, baseUrl)).ToArray()
        });
    })
    .WithTags("Categories")
    .WithSummary("The subcategories inside a category")
    .Produces(200).Produces(404);

        app.MapGet("/api/v1/brands", async (HttpRequest request, AppDbContext db) =>
        {
            var brands = await db.Brands.OrderBy(b => b.Name).ToListAsync();
            var baseUrl = request.BaseUrl();
            return Results.Ok(new
            {
                results = brands.Count,
                data = brands.Select(b => Mappers.BrandDto(b, baseUrl)).ToArray()
            });
        })
        .WithTags("Catalogue")
        .WithSummary("All brands")
        .Produces(200);
    }
}
