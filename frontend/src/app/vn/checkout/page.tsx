"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import RogNavbar from "@/components/sites/rog-asus/RogNavbar";
import RogPromoBar from "@/components/sites/rog-asus/RogPromoBar";
import RogFooter from "@/components/sites/rog-asus/RogFooter";
import RogChatWidget from "@/components/sites/rog-asus/RogChatWidget";
import { formatVnd, useCart } from "@/lib/cart";
import {
  clearCustomerAuth,
  CUSTOMER_AUTH_CHANGED_EVENT,
  getCustomerToken,
  getCustomerUser,
  RogApi,
  saveCustomerAuth,
  type CustomerProfileDto,
} from "@/lib/api-client";

const inputStyle = {
  width: "100%",
  padding: "12px 14px",
  background: "#181820",
  border: "1px solid #333",
  color: "#fff",
  borderRadius: "2px",
  fontSize: "14px",
  outline: "none",
} as const;

const labelStyle = {
  display: "block",
  fontSize: "12px",
  fontWeight: 700,
  color: "#aaa",
  marginBottom: "6px",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
} as const;

export default function CheckoutPage() {
  const router = useRouter();
  const { lines, subtotal, ready, clear } = useCart();
  const [customer, setCustomer] = useState<CustomerProfileDto | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [registerForm, setRegisterForm] = useState({
    fullName: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
  });

  const [form, setForm] = useState({
    customerName: "",
    email: "",
    phone: "",
    address: "",
    note: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    title: string;
    discountAmount: number;
  } | null>(null);

  useEffect(() => {
    const syncAuth = () => {
      const token = getCustomerToken();
      const user = token ? getCustomerUser() : null;
      setCustomer(user);
      setAuthReady(true);
      if (user) {
        setForm((prev) => ({
          ...prev,
          customerName: prev.customerName || user.fullName,
          email: prev.email || user.email,
          phone: prev.phone || user.phoneNumber,
        }));
      }
    };
    queueMicrotask(syncAuth);
    window.addEventListener(CUSTOMER_AUTH_CHANGED_EVENT, syncAuth);
    return () => window.removeEventListener(CUSTOMER_AUTH_CHANGED_EVENT, syncAuth);
  }, []);

  const update = (field: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setValidatingCoupon(true);
    setCouponError(null);
    try {
      const res = await RogApi.validateCoupon(couponCode.trim(), subtotal);
      if (res.valid) {
        setAppliedCoupon({
          code: res.code,
          title: res.title,
          discountAmount: res.discountAmount,
        });
        setCouponError(null);
      } else {
        setAppliedCoupon(null);
        setCouponError(res.message || "Mã giảm giá không hợp lệ");
      }
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : "Lỗi kiểm tra mã giảm giá.");
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError(null);
  };

  const finalTotal = Math.max(0, subtotal - (appliedCoupon?.discountAmount ?? 0));

  const handleInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const auth = await RogApi.customerLogin(loginForm.email.trim(), loginForm.password);
      saveCustomerAuth(auth);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleInlineRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (registerForm.password !== registerForm.confirmPassword) {
      setAuthError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setAuthSubmitting(true);
    setAuthError(null);
    try {
      const auth = await RogApi.customerRegister({
        fullName: registerForm.fullName.trim(),
        email: registerForm.email.trim(),
        phoneNumber: registerForm.phoneNumber.trim(),
        password: registerForm.password,
      });
      saveCustomerAuth(auth);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Đăng ký thất bại.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getCustomerToken();
    if (!token || !customer) {
      setError("Vui lòng đăng nhập hoặc đăng ký tài khoản thành viên trước khi đặt hàng.");
      return;
    }
    if (lines.length === 0) {
      setError("Giỏ hàng đang trống.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const order = await RogApi.createOrder({
        customerName: form.customerName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        note: form.note.trim() || undefined,
        couponCode: appliedCoupon?.code,
        items: lines.map((line) => ({
          slug: line.slug,
          quantity: line.quantity,
          selectedSpecs: line.selectedSpecs,
          name: line.name,
          unitPrice: line.price,
        })),
      }, token);
      clear();
      router.push(`/vn/orders/${order.orderCode}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Không thể tạo đơn hàng. Vui lòng thử lại.";
      if (msg.includes("401") || msg.toLowerCase().includes("đăng nhập")) {
        clearCustomerAuth();
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rog-page">
      <RogNavbar />
      <RogPromoBar />
      <main style={{ background: "#0a0a0c", color: "#fff", minHeight: "70vh", padding: "60px 24px 100px" }}>
        <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
          <div style={{ marginBottom: "28px" }}>
            <span style={{ color: "#ff0036", fontSize: "12px", fontWeight: 800, letterSpacing: "3px" }}>
              {"// ROG OFFICIAL STORE"}
            </span>
            <h1 style={{ fontSize: "clamp(28px, 4vw, 42px)", fontWeight: 900, margin: "8px 0 0", textTransform: "uppercase" }}>
              Thanh toán
            </h1>
          </div>

          {ready && lines.length === 0 ? (
            <div style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "48px 24px", textAlign: "center" }}>
              <p style={{ color: "#aaa" }}>Giỏ hàng đang trống, chưa thể thanh toán.</p>
              <Link href="/vn/store" style={{ color: "#ff0036", fontWeight: 700, textDecoration: "none" }}>
                ← Quay lại cửa hàng
              </Link>
            </div>
          ) : !authReady ? (
            <p style={{ color: "#888" }}>Đang kiểm tra phiên đăng nhập thành viên…</p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(280px, 1fr)", gap: "24px", alignItems: "start" }}>
              {!customer ? (
                <section style={{ background: "#111116", border: "1px solid #ff0036", borderRadius: "6px", padding: "28px" }}>
                  <span style={{ color: "#ff0036", fontSize: "11px", fontWeight: 800, letterSpacing: "2px" }}>
                    {"// YÊU CẦU XÁC THỰC KHI ĐẶT HÀNG"}
                  </span>
                  <h2 style={{ fontSize: "20px", fontWeight: 900, margin: "8px 0 8px", textTransform: "uppercase" }}>
                    Đăng nhập hoặc Đăng ký để đặt hàng
                  </h2>
                  <p style={{ color: "#aaa", fontSize: "13px", lineHeight: 1.6, margin: "0 0 20px" }}>
                    Giỏ hàng của bạn đã được giữ nguyên. Vui lòng đăng nhập hoặc tạo tài khoản ROG Elite để hệ thống gắn đơn hàng vào hồ sơ, giúp Admin duyệt nhanh và gửi thông báo giao hàng trực tiếp cho bạn.
                  </p>

                  <div style={{ display: "flex", gap: "8px", marginBottom: "20px", borderBottom: "1px solid #26262e", paddingBottom: "12px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab("login");
                        setAuthError(null);
                      }}
                      style={{
                        flex: 1,
                        padding: "10px 14px",
                        background: authTab === "login" ? "#ff0036" : "#181820",
                        color: "#fff",
                        border: authTab === "login" ? "none" : "1px solid #333",
                        borderRadius: "3px",
                        fontWeight: 800,
                        fontSize: "12px",
                        textTransform: "uppercase",
                        cursor: "pointer",
                      }}
                    >
                      Đã có tài khoản · Đăng nhập
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab("register");
                        setAuthError(null);
                      }}
                      style={{
                        flex: 1,
                        padding: "10px 14px",
                        background: authTab === "register" ? "#ff0036" : "#181820",
                        color: "#fff",
                        border: authTab === "register" ? "none" : "1px solid #333",
                        borderRadius: "3px",
                        fontWeight: 800,
                        fontSize: "12px",
                        textTransform: "uppercase",
                        cursor: "pointer",
                      }}
                    >
                      Khách mới · Đăng ký (+100 điểm)
                    </button>
                  </div>

                  {authTab === "login" ? (
                    <form onSubmit={handleInlineLogin} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      <div>
                        <label style={labelStyle} htmlFor="checkout-login-email">Email thành viên *</label>
                        <input
                          id="checkout-login-email"
                          type="email"
                          required
                          style={inputStyle}
                          value={loginForm.email}
                          onChange={(e) => setLoginForm((p) => ({ ...p, email: e.target.value }))}
                          placeholder="email@example.com"
                        />
                      </div>
                      <div>
                        <label style={labelStyle} htmlFor="checkout-login-password">Mật khẩu *</label>
                        <input
                          id="checkout-login-password"
                          type="password"
                          required
                          style={inputStyle}
                          value={loginForm.password}
                          onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))}
                          placeholder="••••••••"
                        />
                      </div>
                      {authError && (
                        <div role="alert" style={{ background: "#20040a", border: "1px solid #ff0036", color: "#ff809b", padding: "10px 14px", fontSize: "13px", borderRadius: "2px" }}>
                          {authError}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={authSubmitting}
                        style={{ background: authSubmitting ? "#7a1b2c" : "#ff0036", color: "#fff", border: "none", padding: "14px", fontSize: "13px", fontWeight: 800, letterSpacing: "1px", textTransform: "uppercase", borderRadius: "2px", cursor: authSubmitting ? "wait" : "pointer" }}
                      >
                        {authSubmitting ? "Đang đăng nhập…" : "Đăng nhập & Tiếp tục thanh toán →"}
                      </button>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginTop: "4px" }}>
                        <Link href="/vn/account/forgot" style={{ color: "#aaa", textDecoration: "none" }}>
                          Quên mật khẩu?
                        </Link>
                        <Link href="/vn/account/login?redirect=/vn/checkout" style={{ color: "#ff5c7a", textDecoration: "none" }}>
                          Mở trang đăng nhập đầy đủ →
                        </Link>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleInlineRegister} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      <div>
                        <label style={labelStyle} htmlFor="checkout-reg-name">Họ và tên *</label>
                        <input
                          id="checkout-reg-name"
                          required
                          style={inputStyle}
                          value={registerForm.fullName}
                          onChange={(e) => setRegisterForm((p) => ({ ...p, fullName: e.target.value }))}
                          placeholder="Nguyễn Văn A"
                        />
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                        <div>
                          <label style={labelStyle} htmlFor="checkout-reg-email">Email *</label>
                          <input
                            id="checkout-reg-email"
                            type="email"
                            required
                            style={inputStyle}
                            value={registerForm.email}
                            onChange={(e) => setRegisterForm((p) => ({ ...p, email: e.target.value }))}
                            placeholder="email@example.com"
                          />
                        </div>
                        <div>
                          <label style={labelStyle} htmlFor="checkout-reg-phone">Số điện thoại *</label>
                          <input
                            id="checkout-reg-phone"
                            required
                            style={inputStyle}
                            value={registerForm.phoneNumber}
                            onChange={(e) => setRegisterForm((p) => ({ ...p, phoneNumber: e.target.value }))}
                            placeholder="0901234567"
                          />
                        </div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                        <div>
                          <label style={labelStyle} htmlFor="checkout-reg-pass">Mật khẩu (tối thiểu 6 ký tự) *</label>
                          <input
                            id="checkout-reg-pass"
                            type="password"
                            required
                            minLength={6}
                            style={inputStyle}
                            value={registerForm.password}
                            onChange={(e) => setRegisterForm((p) => ({ ...p, password: e.target.value }))}
                            placeholder="••••••••"
                          />
                        </div>
                        <div>
                          <label style={labelStyle} htmlFor="checkout-reg-confirm">Xác nhận mật khẩu *</label>
                          <input
                            id="checkout-reg-confirm"
                            type="password"
                            required
                            minLength={6}
                            style={inputStyle}
                            value={registerForm.confirmPassword}
                            onChange={(e) => setRegisterForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                            placeholder="••••••••"
                          />
                        </div>
                      </div>
                      {authError && (
                        <div role="alert" style={{ background: "#20040a", border: "1px solid #ff0036", color: "#ff809b", padding: "10px 14px", fontSize: "13px", borderRadius: "2px" }}>
                          {authError}
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={authSubmitting}
                        style={{ background: authSubmitting ? "#7a1b2c" : "#ff0036", color: "#fff", border: "none", padding: "14px", fontSize: "13px", fontWeight: 800, letterSpacing: "1px", textTransform: "uppercase", borderRadius: "2px", cursor: authSubmitting ? "wait" : "pointer" }}
                      >
                        {authSubmitting ? "Đang tạo tài khoản…" : "Đăng ký & Tiếp tục thanh toán →"}
                      </button>
                    </form>
                  )}
                </section>
              ) : (
                <form onSubmit={handleSubmit} style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", background: "rgba(34,197,94,0.09)", border: "1px solid rgba(34,197,94,0.35)", borderRadius: "4px", padding: "10px 14px", fontSize: "12px" }}>
                    <span style={{ color: "#86efac" }}>
                      ✓ Đặt hàng bằng tài khoản ROG Elite: <strong>{customer.fullName || customer.email}</strong> ({customer.tier})
                    </span>
                    <button
                      type="button"
                      onClick={() => clearCustomerAuth()}
                      style={{ background: "transparent", border: "1px solid #3f3f46", color: "#d4d4d8", fontSize: "11px", padding: "4px 8px", borderRadius: "2px", cursor: "pointer" }}
                    >
                      Đổi tài khoản
                    </button>
                  </div>

                  <h2 style={{ fontSize: "15px", textTransform: "uppercase", letterSpacing: "1px", margin: 0 }}>Thông tin giao hàng</h2>

                  <div>
                    <label style={labelStyle} htmlFor="customerName">Họ và tên *</label>
                    <input id="customerName" style={inputStyle} required value={form.customerName} onChange={(e) => update("customerName", e.target.value)} placeholder="Nguyễn Văn A" />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div>
                      <label style={labelStyle} htmlFor="email">Email *</label>
                      <input id="email" type="email" style={inputStyle} required value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="email@example.com" />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="phone">Số điện thoại *</label>
                      <input id="phone" style={inputStyle} required value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="0901234567" />
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle} htmlFor="address">Địa chỉ nhận hàng *</label>
                    <textarea id="address" style={{ ...inputStyle, minHeight: "76px", resize: "vertical" }} required value={form.address} onChange={(e) => update("address", e.target.value)} placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố" />
                  </div>

                  <div>
                    <label style={labelStyle} htmlFor="note">Ghi chú (không bắt buộc)</label>
                    <textarea id="note" style={{ ...inputStyle, minHeight: "64px", resize: "vertical" }} value={form.note} onChange={(e) => update("note", e.target.value)} placeholder="Thời gian nhận hàng, yêu cầu xuất hóa đơn…" />
                  </div>

                  {error && (
                    <div role="alert" style={{ background: "#20040a", border: "1px solid #ff0036", color: "#ff809b", padding: "10px 14px", fontSize: "13px", borderRadius: "2px" }}>
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    style={{ background: submitting ? "#7a1b2c" : "#ff0036", color: "#fff", border: "none", padding: "14px", fontSize: "13px", fontWeight: 800, letterSpacing: "1px", textTransform: "uppercase", borderRadius: "2px", cursor: submitting ? "wait" : "pointer" }}
                  >
                    {submitting ? "Đang tạo đơn hàng…" : "Đặt hàng (COD)"}
                  </button>
                  <p style={{ color: "#666", fontSize: "11px", lineHeight: 1.6, margin: 0 }}>
                    Bằng việc đặt hàng, bạn đồng ý với chính sách bảo mật và điều khoản mua bán của ASUS ROG Việt Nam.
                  </p>
                </form>
              )}

              <aside style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "20px", position: "sticky", top: "24px" }}>
                <h2 style={{ fontSize: "15px", textTransform: "uppercase", letterSpacing: "1px", margin: "0 0 16px" }}>Đơn hàng</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxHeight: "340px", overflowY: "auto" }}>
                  {lines.map((line) => (
                    <div key={`${line.slug}::${line.selectedSpecs ?? ""}`} style={{ display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "13px" }}>
                      <span style={{ color: "#ccc" }}>{line.name} <span style={{ color: "#777" }}>× {line.quantity}</span></span>
                      <span style={{ color: "#fff", whiteSpace: "nowrap" }}>{formatVnd(line.price * line.quantity)}</span>
                    </div>
                  ))}
                </div>
                <div style={{ borderTop: "1px solid #26262e", marginTop: "16px", paddingTop: "14px" }}>
                  <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#888", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    Mã ưu đãi / Voucher
                  </label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="VD: ROGVIP10, ROGMEGA"
                      disabled={!!appliedCoupon || validatingCoupon}
                      style={{
                        flex: 1,
                        background: "#0a0a0c",
                        border: "1px solid #333",
                        color: "#fff",
                        padding: "8px 10px",
                        fontSize: "12px",
                        borderRadius: "2px",
                        outline: "none",
                        letterSpacing: "1px",
                        textTransform: "uppercase",
                      }}
                    />
                    {appliedCoupon ? (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        style={{
                          background: "#333",
                          color: "#fff",
                          border: "none",
                          padding: "8px 12px",
                          fontSize: "11px",
                          fontWeight: 700,
                          borderRadius: "2px",
                          cursor: "pointer",
                        }}
                      >
                        Hủy
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        disabled={validatingCoupon || !couponCode.trim()}
                        style={{
                          background: "#ff0036",
                          color: "#fff",
                          border: "none",
                          padding: "8px 14px",
                          fontSize: "11px",
                          fontWeight: 800,
                          borderRadius: "2px",
                          cursor: validatingCoupon || !couponCode.trim() ? "not-allowed" : "pointer",
                          opacity: !couponCode.trim() ? 0.6 : 1,
                        }}
                      >
                        {validatingCoupon ? "…" : "Áp dụng"}
                      </button>
                    )}
                  </div>
                  {couponError && (
                    <div style={{ color: "#ff809b", fontSize: "11px", marginTop: "6px" }}>
                      {couponError}
                    </div>
                  )}
                  {appliedCoupon && (
                    <div style={{ color: "#5ddb8a", fontSize: "11px", marginTop: "6px" }}>
                      ✓ Đã áp dụng: {appliedCoupon.title}
                    </div>
                  )}
                </div>

                <div style={{ borderTop: "1px solid #26262e", marginTop: "16px", paddingTop: "14px", display: "flex", justifyContent: "space-between", color: "#aaa", fontSize: "13px" }}>
                  <span>Tạm tính</span><span>{formatVnd(subtotal)}</span>
                </div>
                {appliedCoupon && (
                  <div style={{ display: "flex", justifyContent: "space-between", color: "#5ddb8a", fontSize: "13px", marginTop: "8px" }}>
                    <span>Giảm giá ({appliedCoupon.code})</span>
                    <span>-{formatVnd(appliedCoupon.discountAmount)}</span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", color: "#aaa", fontSize: "13px", marginTop: "8px" }}>
                  <span>Vận chuyển</span><span style={{ color: "#5ddb8a" }}>Miễn phí</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 900, fontSize: "18px", marginTop: "14px" }}>
                  <span>Tổng</span><span style={{ color: "#ff0036" }}>{formatVnd(finalTotal)}</span>
                </div>
                <Link href="/vn/cart" style={{ display: "block", marginTop: "14px", color: "#888", fontSize: "12px", textDecoration: "none" }}>
                  ← Sửa giỏ hàng
                </Link>
              </aside>
            </div>
          )}
        </div>
      </main>
      <RogFooter />
      <RogChatWidget />
    </div>
  );
}
