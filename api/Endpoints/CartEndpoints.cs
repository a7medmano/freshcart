using FreshCart.Api.Data;
using FreshCart.Api.Models;
using FreshCart.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace FreshCart.Api.Endpoints;

public record AddToCartRequest(string? productId);
public record UpdateCountRequest(int? count);

public static class CartEndpoints
{
    private static async Task<Cart> GetOrCreateCartAsync(AppDbContext db, string userId)
    {
        var cart = await db.Carts.Include(c => c.Items).ThenInclude(i => i.Product!).ThenInclude(p => p.Category)
            .Include(c => c.Items).ThenInclude(i => i.Product!).ThenInclude(p => p.Brand)
            .FirstOrDefaultAsync(c => c.UserId == userId);
        if (cart is not null) return cart;

        cart = new Cart { UserId = userId };
        db.Carts.Add(cart);
        await db.SaveChangesAsync();
        return cart;
    }

    private static async Task<Cart> ReloadAsync(AppDbContext db, string cartId) =>
        await db.Carts.Include(c => c.Items).ThenInclude(i => i.Product!).ThenInclude(p => p.Category)
            .Include(c => c.Items).ThenInclude(i => i.Product!).ThenInclude(p => p.Brand)
            .FirstAsync(c => c.Id == cartId);

    public static void MapCartEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/v2/cart").WithTags("Cart").RequireAuthorization().RequireRateLimiting("write");

        group.MapGet("", async (HttpRequest request, HttpContext http, AppDbContext db) =>
        {
            var userId = http.User.CurrentUserId()!;
            var cart = await GetOrCreateCartAsync(db, userId);
            cart = await ReloadAsync(db, cart.Id);
            return Results.Ok(new
            {
                status = "success",
                message = "Cart loaded",
                numOfCartItems = cart.Items.Sum(i => i.Count),
                data = Mappers.CartDto(cart, request.BaseUrl())
            });
        })
        .WithSummary("The signed-in user's cart")
        .Produces(200);

        group.MapPost("", async (AddToCartRequest body, HttpRequest request, HttpContext http, AppDbContext db) =>
        {
            var userId = http.User.CurrentUserId()!;
            if (string.IsNullOrWhiteSpace(body.productId)) return HttpHelpers.Fail(400, "productId is required");

            var product = await db.Products.FindAsync(body.productId);
            if (product is null) return HttpHelpers.Fail(404, "Product not found");
            if (product.Quantity <= 0) return HttpHelpers.Fail(409, "This product is out of stock");

            var cart = await GetOrCreateCartAsync(db, userId);
            var line = cart.Items.FirstOrDefault(i => i.ProductId == product.Id);
            if (line is null)
            {
                line = new CartItem { CartId = cart.Id, ProductId = product.Id, Count = 1, Price = product.PriceAfterDiscount ?? product.Price };
                db.CartItems.Add(line);
            }
            else
            {
                line.Count += 1;
                line.Price = product.PriceAfterDiscount ?? product.Price;
            }
            cart.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            var fresh = await ReloadAsync(db, cart.Id);
            return Results.Ok(new
            {
                status = "success",
                message = "Product added to cart",
                numOfCartItems = fresh.Items.Sum(i => i.Count),
                data = Mappers.CartDto(fresh, request.BaseUrl())
            });
        })
        .WithSummary("Add a product to the cart")
        .Produces(200).Produces(404).Produces(409);

        group.MapPut("/{productId}", async (string productId, UpdateCountRequest body, HttpRequest request, HttpContext http, AppDbContext db) =>
        {
            var userId = http.User.CurrentUserId()!;
            var cart = await GetOrCreateCartAsync(db, userId);
            var line = cart.Items.FirstOrDefault(i => i.ProductId == productId);
            if (line is null) return HttpHelpers.Fail(404, "This product is not in the cart");

            var count = body.count ?? 1;
            if (count <= 0)
            {
                db.CartItems.Remove(line);
            }
            else
            {
                line.Count = count;
            }
            cart.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            var fresh = await ReloadAsync(db, cart.Id);
            return Results.Ok(new
            {
                status = "success",
                message = count <= 0 ? "Item removed from cart" : "Cart updated",
                numOfCartItems = fresh.Items.Sum(i => i.Count),
                data = Mappers.CartDto(fresh, request.BaseUrl())
            });
        })
        .WithSummary("Set the quantity of one cart line")
        .Produces(200).Produces(404);

        group.MapDelete("/{productId}", async (string productId, HttpRequest request, HttpContext http, AppDbContext db) =>
        {
            var userId = http.User.CurrentUserId()!;
            var cart = await GetOrCreateCartAsync(db, userId);
            var line = cart.Items.FirstOrDefault(i => i.ProductId == productId);
            if (line is not null)
            {
                db.CartItems.Remove(line);
                cart.UpdatedAt = DateTime.UtcNow;
                await db.SaveChangesAsync();
            }

            var fresh = await ReloadAsync(db, cart.Id);
            return Results.Ok(new
            {
                status = "success",
                message = "Item removed from cart",
                numOfCartItems = fresh.Items.Sum(i => i.Count),
                data = Mappers.CartDto(fresh, request.BaseUrl())
            });
        })
        .WithSummary("Remove a product from the cart")
        .Produces(200);
    }
}
