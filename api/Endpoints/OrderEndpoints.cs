using FreshCart.Api.Data;
using FreshCart.Api.Models;
using FreshCart.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace FreshCart.Api.Endpoints;

public record ShippingAddress(string? details, string? phone, string? city);
public record CreateOrderRequest(ShippingAddress? shippingAddress);

public static class OrderEndpoints
{
    public static void MapOrderEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/v1/orders").WithTags("Orders").RequireAuthorization().RequireRateLimiting("write");

        group.MapPost("/{cartId}", async (string cartId, CreateOrderRequest body, HttpRequest request, HttpContext http, AppDbContext db) =>
        {
            var userId = http.User.CurrentUserId()!;
            var cart = await db.Carts.Include(c => c.Items).ThenInclude(i => i.Product)
                .FirstOrDefaultAsync(c => c.Id == cartId && c.UserId == userId);
            if (cart is null) return HttpHelpers.Fail(404, "Cart not found");
            if (cart.Items.Count == 0) return HttpHelpers.Fail(400, "The cart is empty");

            var address = body.shippingAddress;
            if (address is null || string.IsNullOrWhiteSpace(address.details) ||
                string.IsNullOrWhiteSpace(address.phone) || string.IsNullOrWhiteSpace(address.city))
                return HttpHelpers.Fail(400, "shippingAddress.details, phone and city are required");

            // Refuse before writing anything: an order may never take units the shelf does not have.
            var short_ = cart.Items
                .Where(i => i.Product is null || i.Product.Quantity < i.Count)
                .Select(i => i.Product?.Title ?? "A product in your cart")
                .ToArray();
            if (short_.Length > 0)
                return HttpHelpers.Fail(409, $"Not enough stock for: {string.Join(", ", short_)}. Lower the quantity and try again.");

            var subtotal = cart.Items.Sum(i => i.Price * i.Count);
            var quote = Pricing.For(subtotal);

            var order = new Order
            {
                UserId = userId,
                ShippingDetails = address.details!.Trim(),
                ShippingPhone = address.phone!.Trim(),
                ShippingCity = address.city!.Trim(),
                PaymentMethodType = "cash",
                IsPaid = false,
                Subtotal = quote.Subtotal,
                ShippingPrice = quote.Shipping,
                TaxPrice = quote.Tax,
                TotalOrderPrice = quote.Total
            };

            foreach (var line in cart.Items)
            {
                var product = line.Product!;
                order.Items.Add(new OrderItem
                {
                    OrderId = order.Id,
                    ProductId = product.Id,
                    Title = product.Title,
                    ImageCover = product.ImageCover,
                    Count = line.Count,
                    Price = line.Price
                });
                // Real stock movement: the order takes units out of stock and adds to "sold".
                product.Quantity = Math.Max(0, product.Quantity - line.Count);
                product.Sold += line.Count;
                product.UpdatedAt = DateTime.UtcNow;
            }

            db.Orders.Add(order);
            db.CartItems.RemoveRange(cart.Items);
            await db.SaveChangesAsync();

            return Results.Json(new
            {
                status = "success",
                message = "Order created successfully",
                data = Mappers.OrderDto(order, request.BaseUrl())
            }, statusCode: 201);
        })
        .WithSummary("Turn the cart into an order and empty the cart")
        .Produces(201).Produces(400).Produces(404);

        group.MapGet("/user/{userId}", async (string userId, HttpRequest request, HttpContext http, AppDbContext db) =>
        {
            if (userId != http.User.CurrentUserId()) return HttpHelpers.Fail(403, "You can only read your own orders");

            var orders = await db.Orders.Include(o => o.Items)
                .Where(o => o.UserId == userId)
                .OrderByDescending(o => o.CreatedAt)
                .ToListAsync();
            var baseUrl = request.BaseUrl();
            return Results.Ok(orders.Select(o => Mappers.OrderDto(o, baseUrl)).ToArray());
        })
        .WithSummary("Order history for a user")
        .Produces(200).Produces(403);

        group.MapGet("/{id}", async (string id, HttpRequest request, HttpContext http, AppDbContext db) =>
        {
            var userId = http.User.CurrentUserId()!;
            var order = await db.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == id && o.UserId == userId);
            if (order is null) return HttpHelpers.Fail(404, "Order not found");
            return Results.Ok(new { status = "success", data = Mappers.OrderDto(order, request.BaseUrl()) });
        })
        .WithSummary("One order")
        .Produces(200).Produces(404);
    }
}
