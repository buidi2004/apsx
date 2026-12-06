import {
  saveCustomerAuth,
  type CustomerProfileDto,
} from "./api-client";
import {
  saveAdminAuth,
  type AdminAuthUser,
} from "./admin-api";

export interface UnifiedLoginResponse {
  accountType: "Admin" | "Customer";
  token: string;
  expiresAtUtc: string;
  adminUser?: AdminAuthUser | null;
  customer?: CustomerProfileDto | null;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api/be";

/**
 * Đăng nhập chung cho cả thành viên ROG Elite (Customer) và Quản trị viên (Admin)
 * thông qua 1 API duy nhất POST /api/auth/unified-login.
 */
export async function unifiedLogin(
  identifier: string,
  password: string
): Promise<UnifiedLoginResponse> {
  const res = await fetch(`${API_BASE}/auth/unified-login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: identifier.trim(),
      password,
    }),
  });

  if (!res.ok) {
    let msg = `Đăng nhập thất bại (${res.status})`;
    try {
      const data = await res.json();
      msg = data?.message || data?.title || msg;
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }

  const data = (await res.json()) as UnifiedLoginResponse;
  if (data.accountType === "Admin" && data.adminUser) {
    saveAdminAuth({
      token: data.token,
      expiresAtUtc: data.expiresAtUtc,
      user: data.adminUser,
    });
  } else if (data.accountType === "Customer" && data.customer) {
    saveCustomerAuth({
      token: data.token,
      expiresAtUtc: data.expiresAtUtc,
      user: data.customer,
    });
  } else {
    throw new Error("Phản hồi đăng nhập không hợp lệ.");
  }

  return data;
}
