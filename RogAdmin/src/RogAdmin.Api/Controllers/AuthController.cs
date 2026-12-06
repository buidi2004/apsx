using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using RogAdmin.Application.Dtos.Auth;
using RogAdmin.Application.Dtos.Commerce;
using RogAdmin.Application.Exceptions;
using RogAdmin.Application.Interfaces;

namespace RogAdmin.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(
    IAuthService authService,
    ICustomerAuthService customerAuthService) : ControllerBase
{
    /// <summary>Đăng nhập khu vực admin, trả về JWT dùng cho mọi endpoint /api/admin/*.
    /// Giới hạn 10 lần/phút cho mỗi IP (chống brute-force).</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var response = await authService.LoginAsync(request, ct);
        return Ok(response);
    }

    /// <summary>Đăng nhập chung cho cả User (Customer) và Admin bằng 1 API duy nhất.</summary>
    [HttpPost("unified-login")]
    [HttpPost("/api/public/auth/unified-login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    public async Task<ActionResult<UnifiedLoginResponse>> UnifiedLogin(
        [FromBody] UnifiedLoginRequest request,
        CancellationToken ct)
    {
        var identifier = request.Identifier.Trim();
        if (string.IsNullOrWhiteSpace(identifier) || string.IsNullOrWhiteSpace(request.Password))
        {
            throw AppException.BadRequest("Vui lòng nhập email/tên đăng nhập và mật khẩu.");
        }

        try
        {
            var adminRes = await authService.LoginAsync(
                new LoginRequest { Username = identifier, Password = request.Password },
                ct);
            return Ok(new UnifiedLoginResponse
            {
                AccountType = "Admin",
                Token = adminRes.Token,
                ExpiresAtUtc = adminRes.ExpiresAtUtc,
                AdminUser = adminRes.User,
            });
        }
        catch (AppException ex) when (ex.StatusCode == StatusCodes.Status401Unauthorized)
        {
            // Không khớp AdminUsers -> kiểm tra tiếp tài khoản khách hàng (Customers)
        }

        try
        {
            var custRes = await customerAuthService.LoginAsync(
                new CustomerLoginRequest { Email = identifier, Password = request.Password },
                ct);
            return Ok(new UnifiedLoginResponse
            {
                AccountType = "Customer",
                Token = custRes.Token,
                ExpiresAtUtc = custRes.ExpiresAtUtc,
                Customer = custRes.User,
            });
        }
        catch (AppException ex) when (ex.StatusCode == StatusCodes.Status401Unauthorized)
        {
            throw AppException.Unauthorized("Email/tên đăng nhập hoặc mật khẩu không đúng.");
        }
    }

    /// <summary>Lấy thông tin tài khoản admin đang đăng nhập từ JWT claims.</summary>
    [HttpGet("me")]
    [Authorize]
    public IActionResult Me()
    {
        var username = User.Identity?.Name ?? string.Empty;
        var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? string.Empty;
        return Ok(new { username, role });
    }
}
