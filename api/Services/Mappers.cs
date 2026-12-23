using FreshCart.Api.Models;

namespace FreshCart.Api.Services;

/// <summary>
/// Response shapes match the API the Angular client already speaks, so the front end only had to
/// change its base URL and the checkout call. Image paths become absolute URLs using the request host.
/// </summary>
public static class Mappers
{
    public static string Absolute(string? path, string baseUrl)
    {
        if (string.IsNullOrWhiteSpace(path)) return string.Empty;
        if (path.StartsWith("http://") || path.StartsWith("https://")) return path;
        return baseUrl.TrimEnd('/') + "/" + path.TrimStart('/');
    }

    public static object CategoryDto(Category c, string baseUrl) => new
    {
        _id = c.Id,
        name = c.Name,
        slug = c.Slug,
        image = Absolute(c.Image, baseUrl)
    };

    public static object BrandDto(Brand b, string baseUrl) => new
    {
        _id = b.Id,
        name = b.Name,
        slug = b.Slug,
        image = Absolute(b.Image, baseUrl)
    };

    public static object ProductDto(Product p, string baseUrl) => new
    {
        _id = p.Id,
        id = p.Id,
        title = p.Title,
        slug = p.Slug,
        description = p.Description,
        quantity = p.Quantity,
        price = p.Price,
        priceAfterDiscount = p.PriceAfterDiscount,
        imageCover = Absolute(p.ImageCover, baseUrl),
        images = p.Images.Select(i => Absolute(i, baseUrl)).ToArray(),
        category = p.Category is null ? null : CategoryDto(p.Category, baseUrl),
        brand = p.Brand is null ? null : BrandDto(p.Brand, baseUrl),
        ratingsAverage = p.RatingsAverage,
        ratingsQuantity = p.RatingsQuantity,
        sold = p.Sold,
        createdAt = p.CreatedAt,
        updatedAt = p.UpdatedAt
    };

    public static object CartDto(Cart cart, string baseUrl) => new
    {
        _id = cart.Id,
        cartOwner = cart.UserId,
        products = cart.Items
            .Where(i => i.Product is not null)
            .Select(i => new
            {
                count = i.Count,
                _id = i.Id,
                price = i.Price,
                product = ProductDto(i.Product!, baseUrl)
            }).ToArray(),
        totalCartPrice = cart.Items.Where(i => i.Product is not null).Sum(i => i.Price * i.Count),
        createdAt = cart.CreatedAt,
        updatedAt = cart.UpdatedAt
    };

    public static object OrderDto(Order o, string baseUrl) => new
    {
        _id = o.Id,
        id = o.Id,
        user = o.UserId,
        cartItems = o.Items.Select(i => new
        {
            _id = i.Id,
            count = i.Count,
            price = i.Price,
            product = new
            {
                _id = i.ProductId,
                title = i.Title,
                imageCover = Absolute(i.ImageCover, baseUrl)
            }
        }).ToArray(),
        shippingAddress = new
        {
            details = o.ShippingDetails,
            phone = o.ShippingPhone,
            city = o.ShippingCity
        },
        subTotal = o.Subtotal,
        shippingPrice = o.ShippingPrice,
        taxPrice = o.TaxPrice,
        totalOrderPrice = o.TotalOrderPrice,
        paymentMethodType = o.PaymentMethodType,
        isPaid = o.IsPaid,
        paidAt = o.PaidAt,
        isDelivered = false,
        createdAt = o.CreatedAt,
        updatedAt = o.CreatedAt
    };
}
