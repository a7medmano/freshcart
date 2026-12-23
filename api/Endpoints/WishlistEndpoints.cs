using FreshCart.Api.Data;
using FreshCart.Api.Models;
using FreshCart.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace FreshCart.Api.Endpoints;

public static class WishlistEndpoints
{
    public static void MapWishlistEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/v1/wishlist").WithTags("Wishlist").RequireAuthorization().RequireRateLimiting("write");

        group.MapGet("", async (HttpRequest request, HttpContext http, AppDbContext db) =>
        {
            var userId = http.User.CurrentUserId()!;
            var items = await db.WishlistItems.Include(w => w.Product!).ThenInclude(p => p.Category)
                .Include(w => w.Product!).ThenInclude(p => p.Brand)
                .Where(w => w.UserId == userId).OrderBy(w => w.CreatedAt).ToListAsync();
            var baseUrl = request.BaseUrl();
            return Results.Ok(new
            {
                status = "success",
                count = items.Count,
                data = items.Select(w => Mappers.ProductDto(w.Product!, baseUrl)).ToArray()
            });
        })
        .WithSummary("The signed-in user's wish list")
        .Produces(200);

        group.MapPost("", async (AddToCartRequest body, HttpContext http, AppDbContext db) =>
        {
            var userId = http.User.CurrentUserId()!;
            if (string.IsNullOrWhiteSpace(body.productId)) return HttpHelpers.Fail(400, "productId is required");
            if (await db.Products.FindAsync(body.productId) is null) return HttpHelpers.Fail(404, "Product not found");

            if (!await db.WishlistItems.AnyAsync(w => w.UserId == userId && w.ProductId == body.productId))
            {
                db.WishlistItems.Add(new WishlistItem { UserId = userId, ProductId = body.productId! });
                await db.SaveChangesAsync();
            }

            var ids = await db.WishlistItems.Where(w => w.UserId == userId).Select(w => w.ProductId).ToListAsync();
            return Results.Ok(new { status = "success", message = "Product added to wish list", data = ids });
        })
        .WithSummary("Add a product to the wish list")
        .Produces(200).Produces(404);

        group.MapDelete("/{productId}", async (string productId, HttpContext http, AppDbContext db) =>
        {
            var userId = http.User.CurrentUserId()!;
            var item = await db.WishlistItems.FirstOrDefaultAsync(w => w.UserId == userId && w.ProductId == productId);
            if (item is not null)
            {
                db.WishlistItems.Remove(item);
                await db.SaveChangesAsync();
            }
            var ids = await db.WishlistItems.Where(w => w.UserId == userId).Select(w => w.ProductId).ToListAsync();
            return Results.Ok(new { status = "success", message = "Product removed from wish list", data = ids });
        })
        .WithSummary("Remove a product from the wish list")
        .Produces(200);
    }
}
