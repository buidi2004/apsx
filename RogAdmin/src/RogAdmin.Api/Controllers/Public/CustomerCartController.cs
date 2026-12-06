using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;
using RogAdmin.Domain.Entities;
using RogAdmin.Infrastructure.Persistence;

namespace RogAdmin.Api.Controllers.Public;

public sealed record CartSyncLineDto(
    string Slug,
    int Quantity,
    string? SelectedSpecs
);

public sealed record SyncCustomerCartRequest(
    List<CartSyncLineDto> Items
);

public sealed record CustomerCartItemDto(
    int ProductId,
    string Slug,
    string Name,
    string Image,
    long Price,
    int Quantity,
    string SelectedSpecs
);

[ApiController]
[Route("api/public/cart")]
[Authorize(Roles = "Customer")]
[OutputCache(NoStore = true)]
public class CustomerCartController(RogAdminDbContext db) : ControllerBase
{
    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<ActionResult<IReadOnlyList<CustomerCartItemDto>>> Get(CancellationToken ct)
    {
        var customerId = GetCustomerId();
        if (customerId is null) return Unauthorized();

        var items = await db.CartItems
            .AsNoTracking()
            .Include(ci => ci.Product)
                .ThenInclude(p => p.Price)
            .Where(ci => ci.CustomerId == customerId.Value)
            .OrderByDescending(ci => ci.UpdatedAt)
            .Select(ci => new CustomerCartItemDto(
                ci.ProductId,
                ci.Product.Slug,
                ci.Product.Name,
                ci.Product.ThumbnailUrl,
                (long)(ci.Product.Price != null ? ci.Product.Price.Price : 0),
                ci.Quantity,
                ci.SelectedSpecs
            ))
            .ToListAsync(ct);

        return Ok(items);
    }

    [HttpPut]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Sync([FromBody] SyncCustomerCartRequest request, CancellationToken ct)
    {
        var customerId = GetCustomerId();
        if (customerId is null) return Unauthorized();

        var existing = await db.CartItems
            .Where(ci => ci.CustomerId == customerId.Value)
            .ToListAsync(ct);

        if (existing.Count > 0)
        {
            db.CartItems.RemoveRange(existing);
        }

        var lines = request.Items ?? [];
        if (lines.Count > 0)
        {
            var normalizedSlugs = lines
                .Select(l => NormalizeSlug(l.Slug))
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Distinct()
                .ToList();

            var productsBySlug = await db.Products
                .AsNoTracking()
                .Where(p => normalizedSlugs.Contains(p.Slug) && p.IsActive)
                .ToDictionaryAsync(p => p.Slug, p => p.Id, ct);

            var addedKeys = new HashSet<string>(StringComparer.Ordinal);
            foreach (var line in lines.Take(20))
            {
                var slug = NormalizeSlug(line.Slug);
                if (!productsBySlug.TryGetValue(slug, out var productId)) continue;

                var specs = (line.SelectedSpecs ?? string.Empty).Trim();
                if (specs.Length > 300) specs = specs[..300];
                var dedupeKey = $"{productId}:{specs}";
                if (!addedKeys.Add(dedupeKey)) continue;

                await db.CartItems.AddAsync(new CartItem
                {
                    CustomerId = customerId.Value,
                    ProductId = productId,
                    Quantity = Math.Clamp(line.Quantity, 1, 10),
                    SelectedSpecs = specs,
                }, ct);
            }
        }

        await db.SaveChangesAsync(ct);
        return Ok(new { success = true });
    }

    [HttpDelete]
    public async Task<IActionResult> Clear(CancellationToken ct)
    {
        var customerId = GetCustomerId();
        if (customerId is null) return Unauthorized();

        var existing = await db.CartItems
            .Where(ci => ci.CustomerId == customerId.Value)
            .ToListAsync(ct);

        if (existing.Count > 0)
        {
            db.CartItems.RemoveRange(existing);
            await db.SaveChangesAsync(ct);
        }

        return Ok(new { success = true });
    }

    private int? GetCustomerId()
    {
        if (User.Identity?.IsAuthenticated != true || !User.IsInRole("Customer"))
        {
            return null;
        }
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(raw, out var id) ? id : null;
    }

    private static string NormalizeSlug(string? slug)
    {
        var value = (slug ?? string.Empty).Trim().Trim('/');
        if (value.StartsWith("vn/", StringComparison.OrdinalIgnoreCase))
        {
            value = value[3..];
        }
        return value;
    }
}
