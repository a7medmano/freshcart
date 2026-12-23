using FreshCart.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace FreshCart.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Brand> Brands => Set<Brand>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Cart> Carts => Set<Cart>();
    public DbSet<CartItem> CartItems => Set<CartItem>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<WishlistItem> WishlistItems => Set<WishlistItem>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>().HasIndex(u => u.Email).IsUnique();

        b.Entity<Product>()
            .HasOne(p => p.Category).WithMany(c => c.Products).HasForeignKey(p => p.CategoryId);
        b.Entity<Product>()
            .HasOne(p => p.Brand).WithMany(c => c.Products).HasForeignKey(p => p.BrandId);

        b.Entity<Cart>().HasIndex(c => c.UserId).IsUnique();
        b.Entity<CartItem>().HasIndex(ci => new { ci.CartId, ci.ProductId }).IsUnique();
        b.Entity<WishlistItem>().HasIndex(w => new { w.UserId, w.ProductId }).IsUnique();
        // Order history reads one user's orders newest first; this is the index that serves it.
        b.Entity<Order>().HasIndex(o => new { o.UserId, o.CreatedAt });

        // SQLite has no real decimal type, so money is stored as a double there.
        // Postgres keeps numeric/decimal exactly, which is what production runs on.
        if (Database.IsSqlite())
        {
            b.Entity<Product>().Property(p => p.Price).HasConversion<double>();
            b.Entity<Product>().Property(p => p.PriceAfterDiscount).HasConversion<double?>();
            b.Entity<CartItem>().Property(c => c.Price).HasConversion<double>();
            b.Entity<Order>().Property(o => o.TotalOrderPrice).HasConversion<double>();
            b.Entity<OrderItem>().Property(o => o.Price).HasConversion<double>();
        }
    }
}
