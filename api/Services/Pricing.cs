namespace FreshCart.Api.Services;

/// <summary>
/// One place that decides what a shop order costs. The cart screen and the stored order both call
/// this, so the number a customer reads and the number that gets saved are the same number.
/// </summary>
public static class Pricing
{
    /// <summary>Delivery is free from this subtotal up; below it a flat fee applies.</summary>
    public const decimal FreeShippingFrom = 5_000m;
    public const decimal FlatShipping = 60m;

    /// <summary>Egyptian VAT.</summary>
    public const decimal VatRate = 0.14m;

    public readonly record struct Quote(decimal Subtotal, decimal Shipping, decimal Tax, decimal Total);

    public static Quote For(decimal subtotal)
    {
        var rounded = decimal.Round(subtotal, 2, MidpointRounding.AwayFromZero);
        var shipping = rounded >= FreeShippingFrom || rounded == 0 ? 0m : FlatShipping;
        var tax = decimal.Round(rounded * VatRate, 2, MidpointRounding.AwayFromZero);
        return new Quote(rounded, shipping, tax, rounded + shipping + tax);
    }
}
