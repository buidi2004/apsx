"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import RogNavbar from "@/components/sites/rog-asus/RogNavbar";
import RogPromoBar from "@/components/sites/rog-asus/RogPromoBar";
import RogFooter from "@/components/sites/rog-asus/RogFooter";
import RogChatWidget from "@/components/sites/rog-asus/RogChatWidget";
import { formatVnd, useCart } from "@/lib/cart";
import {
  clearCustomerAuth,
  CUSTOMER_AUTH_CHANGED_EVENT,
  CUSTOMER_ORDERS_UPDATED_EVENT,
  getCustomerToken,
  RogApi,
  type CustomerProfileDto,
  type OrderDto,
} from "@/lib/api-client";

const STATUS_TABS = [
  { key: "ALL", label: "Tất cả" },
  { key: "Pending", label: "Chờ xác nhận" },
  { key: "Confirmed", label: "Đã xác nhận" },
  { key: "Shipping", label: "Đang giao" },
  { key: "Completed", label: "Hoàn tất" },
  { key: "Cancelled", label: "Đã hủy" },
] as const;

function getStatusBadgeStyle(status: string): { bg: string; border: string; color: string } {
  switch (status) {
    case "Confirmed":
      return { bg: "rgba(56,189,248,0.12)", border: "rgba(56,189,248,0.45)", color: "#7dd3fc" };
    case "Shipping":
      return { bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.45)", color: "#fcd34d" };
    case "Completed":
      return { bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.45)", color: "#86efac" };
    case "Cancelled":
      return { bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.45)", color: "#fca5a5" };
    default:
      return { bg: "rgba(161,161,170,0.12)", border: "rgba(161,161,170,0.35)", color: "#d4d4d8" };
  }
}

function getTierProgress(points: number) {
  if (points >= 5000) {
    return { nextLabel: "Đã đạt hạng cao nhất ROG Champion", percent: 100 };
  }
  if (points >= 2000) {
    const pct = Math.min(100, Math.max(5, Math.round(((points - 2000) / 3000) * 100)));
    return { nextLabel: `Còn ${5000 - points} điểm để lên Champion`, percent: pct };
  }
  const pct = Math.min(100, Math.max(5, Math.round((points / 2000) * 100)));
  return { nextLabel: `Còn ${2000 - points} điểm để lên Master`, percent: pct };
}

export default function AccountPage() {
  const router = useRouter();
  const { addLine, count: cartCount } = useCart();
  const [profile, setProfile] = useState<CustomerProfileDto | null>(null);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters & actions
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [orderSearch, setOrderSearch] = useState("");
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [confirmCancelCode, setConfirmCancelCode] = useState<string | null>(null);

  // Edit profile state
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [fullNameInput, setFullNameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Change password state
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const loadAccount = useCallback((showSpinner: boolean) => {
    const token = getCustomerToken();
    if (!token) {
      queueMicrotask(() => {
        setProfile(null);
        setOrders([]);
        setLoading(false);
        setRefreshing(false);
      });
      return;
    }
    if (showSpinner) setLoading(true);
    else setRefreshing(true);

    Promise.all([RogApi.getCustomerMe(token), RogApi.getMyOrders(token)])
      .then(([me, myOrders]) => {
        setProfile(me);
        setFullNameInput((prev) => prev || me.fullName);
        setPhoneInput((prev) => prev || me.phoneNumber);
        setOrders(Array.isArray(myOrders) ? myOrders : []);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Không tải được tài khoản.");
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    loadAccount(true);
    const onAuth = () => loadAccount(true);
    const onOrders = () => loadAccount(false);
    const onFocus = () => loadAccount(false);
    window.addEventListener(CUSTOMER_AUTH_CHANGED_EVENT, onAuth);
    window.addEventListener(CUSTOMER_ORDERS_UPDATED_EVENT, onOrders);
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(() => {
      if (getCustomerToken()) loadAccount(false);
    }, 20000);

    return () => {
      window.removeEventListener(CUSTOMER_AUTH_CHANGED_EVENT, onAuth);
      window.removeEventListener(CUSTOMER_ORDERS_UPDATED_EVENT, onOrders);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
    };
  }, [loadAccount]);

  const orderStats = useMemo(() => {
    const totalSpent = orders
      .filter((o) => o.status !== "Cancelled")
      .reduce((sum, o) => sum + o.total, 0);
    const pending = orders.filter((o) => o.status === "Pending").length;
    const shipping = orders.filter((o) => o.status === "Confirmed" || o.status === "Shipping").length;
    const completed = orders.filter((o) => o.status === "Completed").length;
    return { totalSpent, pending, shipping, completed };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.items.some((i) => i.productName.toLowerCase().includes(q)) ||
        (o.trackingNumber || "").toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, orderSearch]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullNameInput.trim()) {
      setProfileMsg({ text: "Họ tên không được để trống.", ok: false });
      return;
    }
    try {
      setProfileSaving(true);
      setProfileMsg(null);
      const updated = await RogApi.updateCustomerProfile({
        fullName: fullNameInput.trim(),
        phoneNumber: phoneInput.trim(),
      });
      setProfile(updated);
      setProfileMsg({ text: "Cập nhật thông tin thành công!", ok: true });
      window.setTimeout(() => setShowEditProfile(false), 1200);
    } catch (err) {
      setProfileMsg({ text: err instanceof Error ? err.message : "Lỗi khi cập nhật.", ok: false });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword) {
      setPwdMsg({ text: "Vui lòng nhập đầy đủ mật khẩu.", ok: false });
      return;
    }
    if (newPassword.length < 6) {
      setPwdMsg({ text: "Mật khẩu mới phải từ 6 ký tự trở lên.", ok: false });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdMsg({ text: "Mật khẩu xác nhận không khớp.", ok: false });
      return;
    }
    try {
      setPwdSaving(true);
      setPwdMsg(null);
      await RogApi.changeCustomerPassword({ oldPassword, newPassword });
      setPwdMsg({ text: "Đổi mật khẩu thành công!", ok: true });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      window.setTimeout(() => setShowChangePwd(false), 1200);
    } catch (err) {
      setPwdMsg({ text: err instanceof Error ? err.message : "Đổi mật khẩu thất bại.", ok: false });
    } finally {
      setPwdSaving(false);
    }
  };

  const handleCancelOrder = async (orderCode: string) => {
    try {
      setCancellingCode(orderCode);
      await RogApi.cancelOrder(orderCode);
      setConfirmCancelCode(null);
      loadAccount(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hủy đơn hàng thất bại.");
    } finally {
      setCancellingCode(null);
    }
  };

  const handleReorder = (order: OrderDto) => {
    for (const item of order.items) {
      addLine(
        {
          slug: item.productSlug,
          name: item.productName,
          image: "/sites/rog-asus/img/hot/strix-scar-18.webp",
          price: item.unitPrice,
          href: `/vn/${item.productSlug.replace(/^\/+/, "")}`,
          selectedSpecs: item.selectedSpecs || undefined,
        },
        item.quantity
      );
    }
    router.push("/vn/cart");
  };

  const logout = () => {
    clearCustomerAuth();
    router.push("/vn/account/login");
  };

  return (
    <div className="rog-page">
      <RogNavbar />
      <RogPromoBar />
      <main style={{ background: "#0a0a0c", color: "#fff", minHeight: "70vh", padding: "48px 20px 96px" }}>
        <div style={{ maxWidth: "1040px", margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "16px", flexWrap: "wrap", marginBottom: "24px" }}>
            <div>
              <span style={{ color: "#ff0036", fontSize: "12px", fontWeight: 800, letterSpacing: "3px" }}>
                {"// ROG ELITE MEMBER"}
              </span>
              <h1 style={{ fontSize: "clamp(26px, 4vw, 40px)", fontWeight: 900, margin: "8px 0 0", textTransform: "uppercase" }}>
                Tài khoản của tôi
              </h1>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
              {cartCount > 0 && (
                <Link
                  href="/vn/cart"
                  style={{ background: "#181822", border: "1px solid #ff0036", color: "#ff7a96", padding: "8px 14px", borderRadius: "3px", textDecoration: "none", fontSize: "12px", fontWeight: 800 }}
                >
                  🛒 Giỏ hàng ({cartCount})
                </Link>
              )}
              <Link href="/vn/store" style={{ color: "#ccc", fontSize: "13px", fontWeight: 700, textDecoration: "none" }}>
                ← Cửa hàng ROG
              </Link>
            </div>
          </div>

          {loading ? (
            <div style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "40px 24px", color: "#888" }}>
              Đang tải hồ sơ & lịch sử đơn hàng…
            </div>
          ) : !getCustomerToken() ? (
            <div style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "48px 24px", textAlign: "center" }}>
              <h2 style={{ fontSize: "20px", margin: "0 0 8px" }}>Bạn chưa đăng nhập</h2>
              <p style={{ color: "#888", margin: "0 0 22px" }}>Đăng nhập hoặc đăng ký để theo dõi đơn hàng, nhận thông báo duyệt đơn và tích điểm ROG Elite.</p>
              <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
                <Link href="/vn/account/login" style={{ background: "#ff0036", color: "#fff", padding: "12px 24px", fontWeight: 800, textDecoration: "none", borderRadius: "2px", textTransform: "uppercase", fontSize: "12px" }}>
                  Đăng nhập
                </Link>
                <Link href="/vn/account/register" style={{ border: "1px solid #444", color: "#ddd", padding: "12px 24px", fontWeight: 800, textDecoration: "none", borderRadius: "2px", textTransform: "uppercase", fontSize: "12px" }}>
                  Đăng ký
                </Link>
              </div>
            </div>
          ) : error && !profile ? (
            <div style={{ background: "#20040a", border: "1px solid #ff0036", color: "#ff809b", padding: "16px", borderRadius: "4px" }}>
              {error}
              <button type="button" onClick={logout} style={{ marginLeft: "12px", background: "transparent", color: "#fff", border: "1px solid #666", padding: "6px 12px", cursor: "pointer", borderRadius: "2px" }}>
                Đăng xuất
              </button>
            </div>
          ) : profile ? (
            <>
              <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "16px", marginBottom: "24px" }}>
                <div style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "20px", display: "flex", flexDirection: "column" }}>
                  <div style={{ color: "#888", fontSize: "11px", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 700 }}>Hồ sơ thành viên</div>
                  <div style={{ fontSize: "20px", fontWeight: 900, marginTop: "6px" }}>{profile.fullName}</div>
                  <div style={{ color: "#aaa", fontSize: "13px", marginTop: "2px" }}>{profile.email}</div>
                  <div style={{ color: "#888", fontSize: "12px", marginTop: "4px" }}>{profile.phoneNumber || "Chưa cập nhật SĐT"}</div>
                  <div style={{ display: "flex", gap: "8px", marginTop: "auto", paddingTop: "14px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => {
                        setFullNameInput(profile.fullName);
                        setPhoneInput(profile.phoneNumber);
                        setProfileMsg(null);
                        setShowEditProfile(!showEditProfile);
                        setShowChangePwd(false);
                      }}
                      style={{ background: "#1e1e28", border: "1px solid #3a3a48", color: "#eee", fontSize: "11px", fontWeight: 700, padding: "6px 10px", cursor: "pointer", borderRadius: "3px" }}
                    >
                      {showEditProfile ? "Đóng" : "Sửa thông tin"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPwdMsg(null);
                        setShowChangePwd(!showChangePwd);
                        setShowEditProfile(false);
                      }}
                      style={{ background: "#1e1e28", border: "1px solid #3a3a48", color: "#eee", fontSize: "11px", fontWeight: 700, padding: "6px 10px", cursor: "pointer", borderRadius: "3px" }}
                    >
                      {showChangePwd ? "Đóng" : "Đổi mật khẩu"}
                    </button>
                    <button
                      type="button"
                      onClick={logout}
                      style={{ background: "transparent", color: "#ff809b", border: "1px solid #3f222a", padding: "6px 10px", cursor: "pointer", borderRadius: "3px", fontSize: "11px", fontWeight: 700 }}
                    >
                      Đăng xuất
                    </button>
                  </div>
                </div>

                {(() => {
                  const tierInfo = getTierProgress(profile.points);
                  return (
                    <div style={{ background: "linear-gradient(145deg, #161018 0%, #111116 70%)", border: "1px solid #35222b", borderRadius: "6px", padding: "20px", display: "flex", flexDirection: "column" }}>
                      <div style={{ color: "#888", fontSize: "11px", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 700 }}>Hạng ROG Elite</div>
                      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginTop: "6px" }}>
                        <span style={{ fontSize: "22px", fontWeight: 900, color: "#ff0036", textTransform: "uppercase" }}>{profile.tier}</span>
                        <span style={{ color: "#fff", fontSize: "15px", fontWeight: 800 }}>{profile.points.toLocaleString("vi-VN")} điểm</span>
                      </div>
                      <div style={{ height: "7px", background: "#23232f", borderRadius: "999px", overflow: "hidden", marginTop: "12px" }}>
                        <div style={{ width: `${tierInfo.percent}%`, height: "100%", background: "linear-gradient(90deg, #ff0036, #ff6b81)", borderRadius: "999px" }} />
                      </div>
                      <div style={{ color: "#aaa", fontSize: "12px", marginTop: "10px" }}>{tierInfo.nextLabel}</div>
                    </div>
                  );
                })()}

                <div style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "20px", display: "flex", flexDirection: "column" }}>
                  <div style={{ color: "#888", fontSize: "11px", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 700 }}>Thống kê mua sắm</div>
                  <div style={{ fontSize: "20px", fontWeight: 900, marginTop: "6px", color: "#5ddb8a" }}>{formatVnd(orderStats.totalSpent)}</div>
                  <div style={{ color: "#888", fontSize: "12px", marginTop: "2px" }}>Tổng {orders.length} đơn hàng đã đặt</div>
                  <div style={{ display: "flex", gap: "8px", marginTop: "auto", paddingTop: "12px", flexWrap: "wrap", fontSize: "11px" }}>
                    <span style={{ background: "#1b1b24", border: "1px solid #2e2e3a", padding: "3px 8px", borderRadius: "3px", color: "#d4d4d8" }}>
                      Chờ duyệt: <strong>{orderStats.pending}</strong>
                    </span>
                    <span style={{ background: "#1b1b24", border: "1px solid #2e2e3a", padding: "3px 8px", borderRadius: "3px", color: "#fcd34d" }}>
                      Đang xử lý/giao: <strong>{orderStats.shipping}</strong>
                    </span>
                    <span style={{ background: "#1b1b24", border: "1px solid #2e2e3a", padding: "3px 8px", borderRadius: "3px", color: "#86efac" }}>
                      Hoàn tất: <strong>{orderStats.completed}</strong>
                    </span>
                  </div>
                </div>
              </section>

              {showEditProfile && (
                <section style={{ background: "#15151c", border: "1px solid #333", borderRadius: "6px", padding: "20px", marginBottom: "24px" }}>
                  <h3 style={{ fontSize: "14px", textTransform: "uppercase", letterSpacing: "1px", margin: "0 0 12px", color: "#ff0036" }}>Chỉnh sửa thông tin cá nhân</h3>
                  <form onSubmit={handleSaveProfile} style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "420px" }}>
                    <div>
                      <label htmlFor="acc-fullname" style={{ display: "block", fontSize: "12px", color: "#888", marginBottom: "4px" }}>Họ và tên</label>
                      <input
                        id="acc-fullname"
                        type="text"
                        value={fullNameInput}
                        onChange={(e) => setFullNameInput(e.target.value)}
                        required
                        style={{ width: "100%", background: "#0a0a0c", border: "1px solid #333", color: "#fff", padding: "9px 10px", borderRadius: "4px", fontSize: "13px" }}
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-phone" style={{ display: "block", fontSize: "12px", color: "#888", marginBottom: "4px" }}>Số điện thoại</label>
                      <input
                        id="acc-phone"
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="09xxxxxxxx"
                        style={{ width: "100%", background: "#0a0a0c", border: "1px solid #333", color: "#fff", padding: "9px 10px", borderRadius: "4px", fontSize: "13px" }}
                      />
                    </div>
                    {profileMsg && (
                      <div style={{ color: profileMsg.ok ? "#4ade80" : "#ef4444", fontSize: "12px" }}>{profileMsg.text}</div>
                    )}
                    <button
                      type="submit"
                      disabled={profileSaving}
                      style={{ alignSelf: "flex-start", background: "#ff0036", color: "#fff", border: "none", padding: "9px 18px", fontWeight: 700, borderRadius: "2px", cursor: profileSaving ? "not-allowed" : "pointer", fontSize: "12px" }}
                    >
                      {profileSaving ? "Đang lưu…" : "Lưu thay đổi"}
                    </button>
                  </form>
                </section>
              )}

              {showChangePwd && (
                <section style={{ background: "#15151c", border: "1px solid #333", borderRadius: "6px", padding: "20px", marginBottom: "24px" }}>
                  <h3 style={{ fontSize: "14px", textTransform: "uppercase", letterSpacing: "1px", margin: "0 0 12px", color: "#ff0036" }}>Đổi mật khẩu tài khoản</h3>
                  <form onSubmit={handleChangePassword} style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "420px" }}>
                    <div>
                      <label htmlFor="acc-oldpwd" style={{ display: "block", fontSize: "12px", color: "#888", marginBottom: "4px" }}>Mật khẩu hiện tại</label>
                      <input
                        id="acc-oldpwd"
                        type="password"
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        required
                        style={{ width: "100%", background: "#0a0a0c", border: "1px solid #333", color: "#fff", padding: "9px 10px", borderRadius: "4px", fontSize: "13px" }}
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-newpwd" style={{ display: "block", fontSize: "12px", color: "#888", marginBottom: "4px" }}>Mật khẩu mới (tối thiểu 6 ký tự)</label>
                      <input
                        id="acc-newpwd"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        style={{ width: "100%", background: "#0a0a0c", border: "1px solid #333", color: "#fff", padding: "9px 10px", borderRadius: "4px", fontSize: "13px" }}
                      />
                    </div>
                    <div>
                      <label htmlFor="acc-confpwd" style={{ display: "block", fontSize: "12px", color: "#888", marginBottom: "4px" }}>Xác nhận mật khẩu mới</label>
                      <input
                        id="acc-confpwd"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        style={{ width: "100%", background: "#0a0a0c", border: "1px solid #333", color: "#fff", padding: "9px 10px", borderRadius: "4px", fontSize: "13px" }}
                      />
                    </div>
                    {pwdMsg && (
                      <div style={{ color: pwdMsg.ok ? "#4ade80" : "#ef4444", fontSize: "12px" }}>{pwdMsg.text}</div>
                    )}
                    <button
                      type="submit"
                      disabled={pwdSaving}
                      style={{ alignSelf: "flex-start", background: "#ff0036", color: "#fff", border: "none", padding: "9px 18px", fontWeight: 700, borderRadius: "2px", cursor: pwdSaving ? "not-allowed" : "pointer", fontSize: "12px" }}
                    >
                      {pwdSaving ? "Đang đổi…" : "Cập nhật mật khẩu"}
                    </button>
                  </form>
                </section>
              )}

              <section style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
                  <h2 style={{ fontSize: "15px", textTransform: "uppercase", letterSpacing: "1px", margin: 0 }}>
                    Lịch sử đơn hàng ({filteredOrders.length}/{orders.length})
                  </h2>
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Tìm mã đơn, tên SP, mã vận đơn…"
                      style={{ background: "#0b0b0f", border: "1px solid #2e2e3a", color: "#fff", padding: "7px 12px", borderRadius: "3px", fontSize: "12px", minWidth: "220px", outline: "none" }}
                    />
                    <button
                      type="button"
                      onClick={() => loadAccount(false)}
                      disabled={refreshing}
                      style={{ background: "#1c1c26", border: "1px solid #323242", color: "#e4e4e7", padding: "7px 12px", borderRadius: "3px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                    >
                      {refreshing ? "Đang cập nhật…" : "↻ Làm mới"}
                    </button>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px" }}>
                  {STATUS_TABS.map((tab) => {
                    const active = statusFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setStatusFilter(tab.key)}
                        style={{
                          padding: "6px 12px",
                          fontSize: "12px",
                          fontWeight: 700,
                          borderRadius: "3px",
                          border: active ? "1px solid #ff0036" : "1px solid #2a2a36",
                          background: active ? "rgba(255,0,54,0.16)" : "#17171f",
                          color: active ? "#ff7a96" : "#a1a1aa",
                          cursor: "pointer",
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {error && (
                  <div style={{ background: "#20040a", border: "1px solid #ff0036", color: "#ff809b", padding: "10px 14px", borderRadius: "4px", fontSize: "12px", marginBottom: "14px" }}>
                    {error}
                  </div>
                )}

                {filteredOrders.length === 0 ? (
                  <div style={{ color: "#888", padding: "24px 0", textAlign: "center" }}>
                    {orders.length === 0 ? (
                      <>
                        Chưa có đơn hàng nào.{" "}
                        <Link href="/vn/store" style={{ color: "#ff0036", textDecoration: "none", fontWeight: 700 }}>
                          Mua sắm ngay →
                        </Link>
                      </>
                    ) : (
                      "Không có đơn hàng nào khớp bộ lọc hiện tại."
                    )}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {filteredOrders.map((order) => {
                      const badge = getStatusBadgeStyle(order.status);
                      const firstItem = order.items[0];
                      const extraItems = Math.max(0, order.items.length - 1);
                      return (
                        <article
                          key={order.orderCode}
                          style={{ background: "#17171f", border: "1px solid #282834", borderRadius: "5px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                                <Link href={`/vn/orders/${order.orderCode}`} style={{ fontWeight: 900, fontSize: "15px", color: "#fff", textDecoration: "none" }}>
                                  #{order.orderCode}
                                </Link>
                                <span
                                  style={{
                                    background: badge.bg,
                                    border: `1px solid ${badge.border}`,
                                    color: badge.color,
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    padding: "2px 8px",
                                    borderRadius: "3px",
                                  }}
                                >
                                  {order.statusText || order.status}
                                </span>
                              </div>
                              <div style={{ color: "#aaa", fontSize: "13px", marginTop: "6px" }}>
                                {firstItem ? `${firstItem.productName} × ${firstItem.quantity}` : `${order.items.length} sản phẩm`}
                                {extraItems > 0 ? ` và ${extraItems} sản phẩm khác` : ""}
                              </div>
                              <div style={{ color: "#71717a", fontSize: "12px", marginTop: "4px" }}>
                                {new Date(order.createdAt).toLocaleString("vi-VN")}
                                {order.shippingCarrier ? ` · ${order.shippingCarrier}` : ""}
                                {order.trackingNumber ? ` (${order.trackingNumber})` : ""}
                              </div>
                            </div>

                            <div style={{ textAlign: "right" }}>
                              <div style={{ color: "#ff0036", fontWeight: 900, fontSize: "17px" }}>{formatVnd(order.total)}</div>
                              {order.discountAmount && order.discountAmount > 0 ? (
                                <div style={{ color: "#5ddb8a", fontSize: "11px", marginTop: "2px" }}>
                                  Đã giảm {formatVnd(order.discountAmount)}
                                </div>
                              ) : null}
                            </div>
                          </div>

                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap", borderTop: "1px solid #23232f", paddingTop: "10px" }}>
                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                              <Link
                                href={`/vn/orders/${order.orderCode}`}
                                style={{ background: "#232330", border: "1px solid #38384a", color: "#fff", padding: "6px 12px", borderRadius: "3px", fontSize: "12px", fontWeight: 700, textDecoration: "none" }}
                              >
                                Xem chi tiết →
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleReorder(order)}
                                style={{ background: "transparent", border: "1px solid #38384a", color: "#d4d4d8", padding: "6px 12px", borderRadius: "3px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                              >
                                ↻ Mua lại
                              </button>
                            </div>

                            {order.status === "Pending" && (
                              confirmCancelCode === order.orderCode ? (
                                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                  <span style={{ fontSize: "11px", color: "#fca5a5" }}>Hủy đơn này?</span>
                                  <button
                                    type="button"
                                    disabled={cancellingCode === order.orderCode}
                                    onClick={() => handleCancelOrder(order.orderCode)}
                                    style={{ background: "#ef4444", color: "#fff", border: "none", padding: "5px 10px", borderRadius: "3px", fontSize: "11px", fontWeight: 800, cursor: "pointer" }}
                                  >
                                    {cancellingCode === order.orderCode ? "Đang hủy…" : "Xác nhận hủy"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelCode(null)}
                                    style={{ background: "transparent", color: "#aaa", border: "1px solid #444", padding: "5px 8px", borderRadius: "3px", fontSize: "11px", cursor: "pointer" }}
                                  >
                                    Đóng
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelCode(order.orderCode)}
                                  style={{ background: "transparent", border: "1px solid rgba(239,68,68,0.5)", color: "#fca5a5", padding: "6px 12px", borderRadius: "3px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                                >
                                  ✕ Hủy đơn
                                </button>
                              )
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </main>
      <RogFooter />
      <RogChatWidget />
    </div>
  );
}
