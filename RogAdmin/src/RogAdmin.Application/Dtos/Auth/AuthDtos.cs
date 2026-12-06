using System.ComponentModel.DataAnnotations;
using RogAdmin.Application.Dtos.Commerce;

namespace RogAdmin.Application.Dtos.Auth;

public class LoginRequest
{
    [Required(ErrorMessage = "Vui lòng nhập tên đăng nhập.")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập mật khẩu.")]
    public string Password { get; set; } = string.Empty;
}

public class UnifiedLoginRequest
{
    [Required(ErrorMessage = "Vui lòng nhập email hoặc tên đăng nhập.")]
    public string Identifier { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập mật khẩu.")]
    public string Password { get; set; } = string.Empty;
}

public class AuthUserDto
{
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
}

public class LoginResponse
{
    public string Token { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public AuthUserDto User { get; set; } = new();
}

public class UnifiedLoginResponse
{
    public string AccountType { get; set; } = string.Empty; // "Admin" | "Customer"
    public string Token { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public AuthUserDto? AdminUser { get; set; }
    public CustomerProfileDto? Customer { get; set; }
}
