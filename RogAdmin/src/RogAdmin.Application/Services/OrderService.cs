using Microsoft.EntityFrameworkCore;
using RogAdmin.Application.Common;
using RogAdmin.Application.Dtos.Commerce;
using RogAdmin.Application.Exceptions;
using RogAdmin.Application.Interfaces;
using RogAdmin.Domain.Entities;
using RogAdmin.Domain.Enums;

namespace RogAdmin.Application.Services;

public class OrderService(
    IRepository<Order> orderRepo,
    IRepository<Product> productRepo,
    IRepository<ProductPrice> priceRepo,
    IRepository<Coupon> couponRepo,
    IRepository<Customer> customerRepo,
    IRepository<CartItem> cartItemRepo,
    IUnitOfWork unitOfWork,
    IMessageBroker? broker = null) : IOrderService
{
    public async Task<OrderDto> CreateAsync(CreateOrderRequest request, int? customerId, CancellationToken ct = default)
    {
        if (!customerId.HasValue)
        {
            throw AppException.Unauthorized("Vui lòng đăng nhập hoặc đăng ký thành viên ROG Elite trước khi đặt hàng.");
        }

        var customer = await customerRepo.GetByIdAsync(customerId.Value, ct);
        if (customer is null)
        {
            throw AppException.Unauthorized("Tài khoản khách hàng không tồn tại.");
        }
        if (!customer.IsActive)
        {
            throw new AppException("Tài khoản thành viên của bạn đang tạm khóa, vui lòng liên hệ quản trị viên.", 403);
        }

        if (request.Items is null || request.Items.Count == 0)
        {
            throw AppException.BadRequest("Giỏ hàng đang trống.");
        }
        if (request.Items.Count > 20)
        {
            throw AppException.BadRequest("Một đơn hàng chỉ được tối đa 20 sản phẩm.");
        }

        var resolvedName = string.IsNullOrWhiteSpace(request.CustomerName) ? customer.FullName : request.CustomerName.Trim();
        var resolvedEmail = string.IsNullOrWhiteSpace(request.Email) ? customer.Email : request.Email.Trim().ToLowerInvariant();
        var resolvedPhone = string.IsNullOrWhiteSpace(request.Phone) ? customer.PhoneNumber : request.Phone.Trim();

        var order = new Order
        {
            OrderCode = await GenerateOrderCodeAsync(ct),
            CustomerId = customer.Id,
            CustomerName = resolvedName,
            Email = resolvedEmail,
            Phone = resolvedPhone,
            Address = request.Address.Trim(),
            Note = request.Note?.Trim() ?? string.Empty,
            Status = OrderStatus.Pending,
        };

        foreach (var line in request.Items)
        {
            var quantity = Math.Clamp(line.Quantity, 1, 10);
            var slug = NormalizeSlug(line.Slug);

            var product = await productRepo.Query()
                .AsNoTracking()
                .Include(p => p.Price)
                .FirstOrDefaultAsync(p => p.Slug == slug && p.IsActive, ct);

            long unitPrice;
            string productName;
            int? productId;

            if (product is not null)
            {
                productId = product.Id;
                productName = product.Name;
                unitPrice = (long)(product.Price?.Price ?? 0) + CalculateOptionSurcharge(line.SelectedSpecs);
            }
            else
            {
                productId = null;
                productName = line.Name?.Trim() ?? string.Empty;
                unitPrice = line.UnitPrice ?? 0;
            }

            // Storefront có một số thẻ sản phẩm tĩnh chưa seed vào catalog.
            // Chỉ chấp nhận giá dự phòng khi client gửi kèm và giá đó hợp lệ.
            if (unitPrice <= 0)
            {
                throw AppException.BadRequest($"Sản phẩm '{productName}' chưa có giá bán.");
            }
            if (string.IsNullOrWhiteSpace(productName))
            {
                throw AppException.BadRequest("Thiếu tên sản phẩm trong giỏ hàng.");
            }

            order.Items.Add(new OrderItem
            {
                ProductId = productId,
                ProductSlug = slug,
                ProductName = productName,
                SelectedSpecs = line.SelectedSpecs?.Trim() ?? string.Empty,
                UnitPrice = unitPrice,
                Quantity = quantity,
                LineTotal = unitPrice * quantity,
            });
        }

        order.Subtotal = order.Items.Sum(i => i.LineTotal);
        order.ShippingFee = 0;

        // Xử lý mã giảm giá (Coupon / Voucher) nếu có
        long discountAmount = 0;
        if (!string.IsNullOrWhiteSpace(request.CouponCode))
        {
            var code = request.CouponCode.Trim().ToUpperInvariant();
            var coupon = await couponRepo.Query()
                .FirstOrDefaultAsync(c => c.Code == code && c.IsActive, ct);

            if (coupon != null)
            {
                var now = DateTime.UtcNow;
                var validDates = (coupon.ValidFrom == null || coupon.ValidFrom <= now) &&
                                 (coupon.ValidTo == null || coupon.ValidTo >= now);
                var validLimit = coupon.UsageLimit <= 0 || coupon.UsedCount < coupon.UsageLimit;
                var validMinOrder = order.Subtotal >= (long)coupon.MinOrderValue;

                if (validDates && validLimit && validMinOrder)
                {
                    if (coupon.DiscountType == DiscountType.Percentage)
                    {
                        var calc = (long)Math.Round((decimal)order.Subtotal * coupon.DiscountValue / 100m);
                        if (coupon.MaxDiscountAmount.HasValue && calc > (long)coupon.MaxDiscountAmount.Value)
                        {
                            calc = (long)coupon.MaxDiscountAmount.Value;
                        }
                        discountAmount = calc;
                    }
                    else
                    {
                        discountAmount = (long)coupon.DiscountValue;
                    }

                    discountAmount = Math.Min(discountAmount, order.Subtotal);
                    order.DiscountAmount = discountAmount;
                    order.CouponCode = coupon.Code;
                    coupon.UsedCount += 1;
                    couponRepo.Update(coupon);
                }
            }
        }

        order.Total = Math.Max(0, order.Subtotal + order.ShippingFee - order.DiscountAmount);

        // Giảm số lượng tồn kho định lượng cho từng sản phẩm
        foreach (var item in order.Items)
        {
            if (item.ProductId.HasValue)
            {
                var pr = await priceRepo.Query().FirstOrDefaultAsync(p => p.ProductId == item.ProductId.Value, ct);
                if (pr != null)
                {
                    pr.StockQuantity = Math.Max(0, pr.StockQuantity - item.Quantity);
                    if (pr.StockQuantity == 0)
                    {
                        pr.StockStatus = StockStatus.OutOfStock;
                    }
                    priceRepo.Update(pr);
                }
            }
        }

        // Xóa giỏ hàng lưu trên DB của thành viên sau khi đặt hàng thành công
        var dbCartItems = await cartItemRepo.FindAsync(ci => ci.CustomerId == customer.Id, ct);
        foreach (var ci in dbCartItems)
        {
            cartItemRepo.Remove(ci);
        }

        await orderRepo.AddAsync(order, ct);
        await unitOfWork.SaveChangesAsync(ct);

        if (broker is not null)
        {
            await broker.PublishAsync(
                BrokerTopics.OrdersCreated,
                order.OrderCode,
                new
                {
                    order.Id,
                    order.OrderCode,
                    order.CustomerName,
                    order.Total,
                    ItemsCount = order.Items.Count,
                    Status = order.Status.ToString()
                },
                ct);
        }

        return ToDto(order);
    }

    public async Task<OrderDto?> GetByCodeAsync(string orderCode, int? customerId = null, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(orderCode))
        {
            return null;
        }

        var code = orderCode.Trim().ToUpperInvariant();
        var order = await orderRepo.Query()
            .AsNoTracking()
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.OrderCode == code, ct);

        if (order is null) return null;
        if (customerId.HasValue && order.CustomerId != customerId.Value)
        {
            return null;
        }

        return ToDto(order);
    }

    public async Task<IReadOnlyList<OrderDto>> GetByCustomerAsync(int customerId, CancellationToken ct = default)
    {
        var orders = await orderRepo.Query()
            .AsNoTracking()
            .Include(o => o.Items)
            .Where(o => o.CustomerId == customerId)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync(ct);

        return orders.Select(ToDto).ToList();
    }

    public async Task<PagedResult<AdminOrderSummaryDto>> GetAdminOrdersAsync(
        string? search,
        OrderStatus? status,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        IQueryable<Order> query = orderRepo.Query().AsNoTracking().Include(o => o.Items);

        if (status.HasValue)
        {
            query = query.Where(o => o.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLowerInvariant();
            query = query.Where(o =>
                o.OrderCode.ToLower().Contains(s) ||
                o.CustomerName.ToLower().Contains(s) ||
                o.Phone.ToLower().Contains(s) ||
                o.Email.ToLower().Contains(s));
        }

        var total = await query.CountAsync(ct);
        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var items = orders.Select(o => new AdminOrderSummaryDto(
            o.Id,
            o.OrderCode,
            o.CustomerName,
            o.Email,
            o.Phone,
            o.Address,
            o.Total,
            o.Status.ToString(),
            StatusText(o.Status),
            o.Items.Count,
            o.CreatedAt,
            o.ShippingCarrier ?? "",
            o.TrackingNumber ?? ""
        )).ToList();

        return new PagedResult<AdminOrderSummaryDto>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = total
        };
    }

    public async Task<AdminOrderDetailDto?> GetAdminOrderDetailAsync(int id, CancellationToken ct = default)
    {
        var order = await orderRepo.Query()
            .AsNoTracking()
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id, ct);

        if (order is null) return null;

        return new AdminOrderDetailDto(
            order.Id,
            order.OrderCode,
            order.CustomerId,
            order.CustomerName,
            order.Email,
            order.Phone,
            order.Address,
            order.Note,
            order.Subtotal,
            order.ShippingFee,
            order.Total,
            order.Status.ToString(),
            StatusText(order.Status),
            order.CreatedAt,
            order.Items
                .OrderBy(i => i.Id)
                .Select(i => new OrderItemDto(
                    i.ProductId,
                    i.ProductSlug,
                    i.ProductName,
                    i.SelectedSpecs,
                    i.UnitPrice,
                    i.Quantity,
                    i.LineTotal))
                .ToList(),
            order.ShippingCarrier ?? "",
            order.TrackingNumber ?? "",
            order.InternalNotes,
            order.CouponCode,
            order.DiscountAmount
        );
    }

    public async Task<bool> UpdateOrderStatusAsync(
        int id,
        OrderStatus newStatus,
        string? carrier = null,
        string? trackingNumber = null,
        string? internalNotes = null,
        CancellationToken ct = default)
    {
        var order = await orderRepo.Query()
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order is null) return false;

        var previousStatus = order.Status;
        order.Status = newStatus;
        if (!string.IsNullOrWhiteSpace(carrier)) order.ShippingCarrier = carrier.Trim();
        if (!string.IsNullOrWhiteSpace(trackingNumber)) order.TrackingNumber = trackingNumber.Trim();
        if (internalNotes != null) order.InternalNotes = internalNotes.Trim();
        order.UpdatedAt = DateTime.UtcNow;

        if (previousStatus != OrderStatus.Cancelled && newStatus == OrderStatus.Cancelled)
        {
            await RestoreInventoryAsync(order.Items, ct);
        }

        if (previousStatus != OrderStatus.Completed && newStatus == OrderStatus.Completed && order.CustomerId.HasValue)
        {
            var customer = await customerRepo.GetByIdAsync(order.CustomerId.Value, ct);
            if (customer is not null)
            {
                var earnedPoints = (int)Math.Max(10, Math.Min(5000, order.Total / 1_000_000L * 10));
                customer.Points += earnedPoints;
                customer.Tier = customer.Points >= 5000
                    ? CustomerTier.Champion
                    : customer.Points >= 2000
                        ? CustomerTier.Master
                        : CustomerTier.Elite;
                customer.UpdatedAt = DateTime.UtcNow;
                customerRepo.Update(customer);
            }
        }

        orderRepo.Update(order);
        await unitOfWork.SaveChangesAsync(ct);

        if (broker is not null)
        {
            await broker.PublishAsync(
                BrokerTopics.OrdersStatusChanged,
                order.OrderCode,
                new
                {
                    order.Id,
                    order.OrderCode,
                    PreviousStatus = previousStatus.ToString(),
                    NewStatus = newStatus.ToString(),
                    order.Total
                },
                ct);
        }

        return true;
    }

    public async Task<bool> UpdateOrderShippingAsync(
        int id,
        string? carrier,
        string? trackingNumber,
        string? internalNotes,
        CancellationToken ct = default)
    {
        var order = await orderRepo.GetByIdAsync(id, ct);
        if (order is null) return false;

        if (carrier != null) order.ShippingCarrier = carrier.Trim();
        if (trackingNumber != null) order.TrackingNumber = trackingNumber.Trim();
        if (internalNotes != null) order.InternalNotes = internalNotes.Trim();
        order.UpdatedAt = DateTime.UtcNow;
        orderRepo.Update(order);
        await unitOfWork.SaveChangesAsync(ct);

        if (broker is not null)
        {
            await broker.PublishAsync(
                BrokerTopics.OrdersStatusChanged,
                order.OrderCode,
                new
                {
                    order.Id,
                    order.OrderCode,
                    Event = "ShippingUpdated",
                    order.ShippingCarrier,
                    order.TrackingNumber,
                    Status = order.Status.ToString()
                },
                ct);
        }

        return true;
    }

    public async Task<bool> DeleteOrderAsync(int id, CancellationToken ct = default)
    {
        var order = await orderRepo.GetByIdAsync(id, ct);
        if (order is null) return false;

        orderRepo.Remove(order);
        await unitOfWork.SaveChangesAsync(ct);
        return true;
    }

    public async Task<bool> CancelAsync(string orderCode, int customerId, CancellationToken ct = default)
    {
        var code = orderCode.Trim().ToUpperInvariant();
        var order = await orderRepo.Query()
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.OrderCode == code && o.CustomerId == customerId, ct);
        if (order is null) return false;
        if (order.Status != OrderStatus.Pending) return false;

        order.Status = OrderStatus.Cancelled;
        order.UpdatedAt = DateTime.UtcNow;
        await RestoreInventoryAsync(order.Items, ct);
        orderRepo.Update(order);
        await unitOfWork.SaveChangesAsync(ct);

        if (broker is not null)
        {
            await broker.PublishAsync(
                BrokerTopics.OrdersStatusChanged,
                order.OrderCode,
                new
                {
                    order.Id,
                    order.OrderCode,
                    PreviousStatus = nameof(OrderStatus.Pending),
                    NewStatus = nameof(OrderStatus.Cancelled),
                    order.Total
                },
                ct);
        }

        return true;
    }

    private async Task RestoreInventoryAsync(IEnumerable<OrderItem> items, CancellationToken ct)
    {
        foreach (var item in items)
        {
            if (!item.ProductId.HasValue) continue;
            var pr = await priceRepo.Query().FirstOrDefaultAsync(p => p.ProductId == item.ProductId.Value, ct);
            if (pr is not null)
            {
                pr.StockQuantity += item.Quantity;
                if (pr.StockQuantity > 0 && pr.StockStatus == StockStatus.OutOfStock)
                {
                    pr.StockStatus = StockStatus.InStock;
                }
                priceRepo.Update(pr);
            }
        }
    }

    private async Task<string> GenerateOrderCodeAsync(CancellationToken ct)
    {
        for (var attempt = 0; attempt < 10; attempt++)
        {
            var suffix = Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
            var code = $"ROG-{DateTime.UtcNow:yyyyMMdd}-{suffix}";
            var exists = await orderRepo.Query().AnyAsync(o => o.OrderCode == code, ct);
            if (!exists)
            {
                return code;
            }
        }

        throw new InvalidOperationException("Không sinh được mã đơn hàng duy nhất.");
    }

    private static string NormalizeSlug(string slug)
    {
        var value = (slug ?? string.Empty).Trim().Trim('/');
        if (value.StartsWith("vn/", StringComparison.OrdinalIgnoreCase))
        {
            value = value[3..];
        }
        return value;
    }

    private static OrderDto ToDto(Order order) => new(
        order.OrderCode,
        order.CustomerName,
        order.Email,
        order.Phone,
        order.Address,
        order.Note,
        order.Subtotal,
        order.ShippingFee,
        order.Total,
        order.Status.ToString(),
        StatusText(order.Status),
        order.CreatedAt,
        order.Items
            .OrderBy(i => i.Id)
            .Select(i => new OrderItemDto(
                i.ProductId,
                i.ProductSlug,
                i.ProductName,
                i.SelectedSpecs,
                i.UnitPrice,
                i.Quantity,
                i.LineTotal))
            .ToList(),
        order.ShippingCarrier ?? "",
        order.TrackingNumber ?? "",
        order.CouponCode,
        order.DiscountAmount);

    private static long CalculateOptionSurcharge(string? selectedSpecs)
    {
        if (string.IsNullOrWhiteSpace(selectedSpecs)) return 0;
        long extra = 0;
        if (selectedSpecs.Contains("Nâng cấp +32GB DDR5 RAM", StringComparison.OrdinalIgnoreCase)) extra += 3_500_000;
        if (selectedSpecs.Contains("Nâng cấp +2TB PCIe Gen5 SSD", StringComparison.OrdinalIgnoreCase)) extra += 4_900_000;
        if (selectedSpecs.Contains("Gói Bảo Hành VIP ROG Care +1 Năm", StringComparison.OrdinalIgnoreCase)) extra += 2_490_000;
        return extra;
    }

    private static string StatusText(OrderStatus status) => status switch
    {
        OrderStatus.Pending => "Chờ xác nhận",
        OrderStatus.Confirmed => "Đã xác nhận",
        OrderStatus.Shipping => "Đang giao hàng",
        OrderStatus.Completed => "Hoàn tất",
        OrderStatus.Cancelled => "Đã hủy",
        _ => "Không xác định",
    };
}
