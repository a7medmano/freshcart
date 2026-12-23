namespace FreshCart.Api.Models;

public class User
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string Role { get; set; } = "user";
    public bool EmailConfirmed { get; set; }
    public bool TwoFactorEnabled { get; set; }
    public string? OtpCodeHash { get; set; }
    public DateTime? OtpExpiresAt { get; set; }
    public int OtpAttempts { get; set; }
    public string? OtpPurpose { get; set; }
    public DateTime? OtpLastSentAt { get; set; }
    public DateTime? OtpWindowStart { get; set; }
    public int OtpSendCount { get; set; }
    public string? ResetCode { get; set; }
    public DateTime? ResetCodeExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Category
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Image { get; set; }
    /// <summary>Set on a subcategory: the category it belongs to.</summary>
    public string? ParentId { get; set; }
    public List<Product> Products { get; set; } = new();
}

public class Brand
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Image { get; set; }
    public List<Product> Products { get; set; } = new();
}

public class Product
{
    public string Id { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int Quantity { get; set; }
    public decimal Price { get; set; }
    public decimal? PriceAfterDiscount { get; set; }
    /// <summary>Stored as a path ("/images/products/x.jpg"); the API turns it into an absolute URL on the way out.</summary>
    public string ImageCover { get; set; } = string.Empty;
    /// <summary>Same as ImageCover: relative paths, JSON-serialised in the DB.</summary>
    public List<string> Images { get; set; } = new();
    public string CategoryId { get; set; } = string.Empty;
    public Category? Category { get; set; }
    public string BrandId { get; set; } = string.Empty;
    public Brand? Brand { get; set; }
    public double RatingsAverage { get; set; }
    public int RatingsQuantity { get; set; }
    public int Sold { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class Cart
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string UserId { get; set; } = string.Empty;
    public List<CartItem> Items { get; set; } = new();
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class CartItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string CartId { get; set; } = string.Empty;
    public Cart? Cart { get; set; }
    public string ProductId { get; set; } = string.Empty;
    public Product? Product { get; set; }
    public int Count { get; set; }
    public decimal Price { get; set; }
}

public class Order
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string UserId { get; set; } = string.Empty;
    public decimal TotalOrderPrice { get; set; }
    public decimal Subtotal { get; set; }
    public decimal ShippingPrice { get; set; }
    public decimal TaxPrice { get; set; }
    public string ShippingDetails { get; set; } = string.Empty;
    public string ShippingPhone { get; set; } = string.Empty;
    public string ShippingCity { get; set; } = string.Empty;
    public string PaymentMethodType { get; set; } = "cash";
    public bool IsPaid { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<OrderItem> Items { get; set; } = new();
}

public class OrderItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string OrderId { get; set; } = string.Empty;
    public Order? Order { get; set; }
    public string ProductId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string ImageCover { get; set; } = string.Empty;
    public int Count { get; set; }
    public decimal Price { get; set; }
}

public class WishlistItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string UserId { get; set; } = string.Empty;
    public string ProductId { get; set; } = string.Empty;
    public Product? Product { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
