using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using RogAdmin.Application.Dtos.Commerce;
using RogAdmin.Application.Interfaces;

namespace RogAdmin.Api.Controllers.Public;

[ApiController]
[Route("api/public/orders")]
[OutputCache(NoStore = true)]
public class OrdersController(IOrderService orderService) : ControllerBase
{
    /// <summary>Tạo đơn hàng từ storefront. Bắt buộc khách hàng đã đăng nhập tài khoản ROG Elite.</summary>
    [HttpPost]
    [Authorize(Roles = "Customer")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<ActionResult<CreateOrderResponse>> Create(
        [FromBody] CreateOrderRequest request,
        CancellationToken ct)
    {
        var customerId = GetCustomerId();
        if (customerId is null)
        {
            return Unauthorized(new { message = "Vui lòng đăng nhập hoặc đăng ký thành viên trước khi đặt hàng." });
        }

        var order = await orderService.CreateAsync(request, customerId, ct);
        return StatusCode(StatusCodes.Status201Created, new CreateOrderResponse(
            order.OrderCode,
            order.Total,
            order.Status,
            order.CreatedAt));
    }

    /// <summary>Danh sách đơn hàng của khách hàng đang đăng nhập.</summary>
    [HttpGet("mine")]
    [Authorize(Roles = "Customer")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<ActionResult<IReadOnlyList<OrderDto>>> Mine(CancellationToken ct)
    {
        var customerId = GetCustomerId();
        if (customerId is null)
        {
            return Unauthorized();
        }

        return Ok(await orderService.GetByCustomerAsync(customerId.Value, ct));
    }

    /// <summary>Tra cứu chi tiết đơn hàng theo mã (chỉ chủ đơn hoặc Admin/Editor được xem).</summary>
    [HttpGet("{code}")]
    [Authorize(Roles = "Customer,Admin,Editor")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<ActionResult<OrderDto>> GetByCode(string code, CancellationToken ct)
    {
        var isAdminOrEditor = User.IsInRole("Admin") || User.IsInRole("Editor");
        var customerId = isAdminOrEditor ? null : GetCustomerId();
        if (!isAdminOrEditor && customerId is null)
        {
            return Unauthorized(new { message = "Vui lòng đăng nhập để xem thông tin đơn hàng." });
        }

        var order = await orderService.GetByCodeAsync(code, customerId, ct);
        return order is null ? NotFound(new { message = "Không tìm thấy đơn hàng hoặc bạn không có quyền xem." }) : Ok(order);
    }

    /// <summary>Khách hàng hủy đơn hàng của chính mình (chỉ hủy được khi trạng thái là Pending).</summary>
    [HttpPut("{code}/cancel")]
    [Authorize(Roles = "Customer")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Cancel(string code, CancellationToken ct)
    {
        var customerId = GetCustomerId();
        if (customerId is null)
        {
            return Unauthorized();
        }

        var success = await orderService.CancelAsync(code, customerId.Value, ct);
        if (!success)
        {
            return BadRequest(new { message = "Không thể hủy đơn hàng này. Đơn hàng không thuộc tài khoản của bạn hoặc đã qua bước xác nhận." });
        }
        return Ok(new { success = true, message = "Đã hủy đơn hàng thành công." });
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
}
