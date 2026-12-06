"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import RogNavbar from "@/components/sites/rog-asus/RogNavbar";
import RogPromoBar from "@/components/sites/rog-asus/RogPromoBar";
import RogFooter from "@/components/sites/rog-asus/RogFooter";
import RogChatWidget from "@/components/sites/rog-asus/RogChatWidget";
import { formatVnd, useCart } from "@/lib/cart";
import {
  CUSTOMER_AUTH_CHANGED_EVENT,
  getCustomerToken,
  RogApi,
  type OrderDto,
} from "@/lib/api-client";

const ORDER_STEPS = [
  { key: "Pending", label: "Đặt hàng" },
  { key: "Confirmed", label: "Admin duyệt" },
  { key: "Shipping", label: "Đang giao" },
  { key: "Completed", label: "Hoàn tất" },
] as const;

function getStepIndex(status: string): number {
  switch (status) {
    case "Confirmed":
      return 1;
    case "Shipping":
      return 2;
    case "Completed":
      return 3;
    case "Cancelled":
      return -1;
    default:
      return 0;
  }
}

function getOrderHeaderCopy(status: string): { badge: string; badgeColor: string; subtitle: string } {
  switch (status) {
    case "Confirmed":
      return {
        badge: "✓ Admin đã xác nhận đơn hàng",
        badgeColor: "#38bdf8",
        subtitle: "Đơn hàng của bạn đã được Admin duyệt và đang chuẩn bị xuất kho.",
      };
    case "Shipping":
      return {
        badge: "🚚 Đơn hàng đang được vận chuyển",
        badgeColor: "#f59e0b",
        subtitle: "Đơn hàng đang trên đường giao tới địa chỉ của bạn.",
      };
    case "Completed":
      return {
        badge: "✓ Giao hàng hoàn tất",
        badgeColor: "#5ddb8a",
        subtitle: "Cảm ơn bạn đã mua sắm tại ASUS ROG Official Store!",
      };
    case "Cancelled":
      return {
        badge: "✕ Đơn hàng đã hủy",
        badgeColor: "#ef4444",
        subtitle: "Đơn hàng này đã bị hủy và tồn kho đã được hoàn lại.",
      };
    default:
      return {
        badge: "✓ Đã tiếp nhận đơn hàng",
        badgeColor: "#5ddb8a",
        subtitle: "Đơn hàng đang chờ Admin kiểm tra và xác nhận trong thời gian sớm nhất.",
      };
  }
}

export default function OrderDetailPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { addLine } = useCart();
  const code = decodeURIComponent(params?.code ?? "");
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);

  const handleCancelOrder = async () => {
    if (!order) return;
    if (!window.confirm(`Bạn có chắc chắn muốn hủy đơn hàng ${order.orderCode}?`)) return;
    try {
      setCancelling(true);
      await RogApi.cancelOrder(order.orderCode);
      setOrder((prev) => (prev ? { ...prev, status: "Cancelled", statusText: "Đã hủy" } : null));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Hủy đơn hàng thất bại.");
    } finally {
      setCancelling(false);
    }
  };

  const handleReorder = () => {
    if (!order) return;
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

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    const loadOrder = (showSpinner = true) => {
      const token = getCustomerToken();
      if (!token) {
        queueMicrotask(() => {
          if (!cancelled) {
            setNeedsAuth(true);
            setLoading(false);
          }
        });
        return;
      }
      setNeedsAuth(false);
      if (showSpinner) setLoading(true);
      RogApi.getOrder(code, token)
        .then((data) => {
          if (!cancelled) {
            setOrder(data);
            setError(null);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : "Không tìm thấy đơn hàng.";
            if (msg.includes("401")) setNeedsAuth(true);
            setError(msg);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    };

    loadOrder(true);
    const onAuth = () => loadOrder(true);
    const onFocus = () => loadOrder(false);
    window.addEventListener(CUSTOMER_AUTH_CHANGED_EVENT, onAuth);
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(() => {
      if (getCustomerToken()) loadOrder(false);
    }, 20000);
    return () => {
      cancelled = true;
      window.removeEventListener(CUSTOMER_AUTH_CHANGED_EVENT, onAuth);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
    };
  }, [code]);

  return (
    <div className="rog-page">
      <RogNavbar />
      <RogPromoBar />
      <main style={{ background: "#0a0a0c", color: "#fff", minHeight: "70vh", padding: "60px 24px 100px" }}>
        <div style={{ maxWidth: "900px", margin: "0 auto" }}>
          {loading ? (
            <p style={{ color: "#888" }}>Đang tải đơn hàng…</p>
          ) : needsAuth ? (
            <div style={{ background: "#111116", border: "1px solid #ff0036", borderRadius: "6px", padding: "48px 24px", textAlign: "center" }}>
              <h1 style={{ fontSize: "22px", margin: "0 0 8px" }}>Vui lòng đăng nhập để xem đơn hàng</h1>
              <p style={{ color: "#888", margin: "0 0 20px" }}>
                Chi tiết đơn hàng <strong>{code}</strong> được bảo mật theo tài khoản khách hàng đặt đơn.
              </p>
              <Link
                href={`/vn/account/login?redirect=${encodeURIComponent(`/vn/orders/${code}`)}`}
                style={{ display: "inline-block", background: "#ff0036", color: "#fff", padding: "12px 24px", fontWeight: 800, textDecoration: "none", borderRadius: "2px", textTransform: "uppercase", fontSize: "12px" }}
              >
                Đăng nhập thành viên →
              </Link>
            </div>
          ) : error || !order ? (
            <div style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "48px 24px", textAlign: "center" }}>
              <h1 style={{ fontSize: "22px", margin: "0 0 8px" }}>Không tìm thấy đơn hàng</h1>
              <p style={{ color: "#888" }}>{error ?? `Mã đơn ${code} không tồn tại.`}</p>
              <Link href="/vn/store" style={{ color: "#ff0036", fontWeight: 700, textDecoration: "none" }}>
                ← Về cửa hàng
              </Link>
            </div>
          ) : (
            <>
              {(() => {
                const headerCopy = getOrderHeaderCopy(order.status);
                const stepIdx = getStepIndex(order.status);
                return (
                  <div style={{ background: "linear-gradient(135deg, #1c0409 0%, #111116 70%)", border: "1px solid #ff0036", borderRadius: "6px", padding: "28px", marginBottom: "20px" }}>
                    <div style={{ color: headerCopy.badgeColor, fontWeight: 800, fontSize: "13px", letterSpacing: "2px", textTransform: "uppercase" }}>
                      {headerCopy.badge}
                    </div>
                    <h1 style={{ fontSize: "clamp(24px, 4vw, 34px)", fontWeight: 900, margin: "8px 0" }}>
                      Mã đơn: <span style={{ color: "#ff0036" }}>{order.orderCode}</span>
                    </h1>
                    <p style={{ color: "#aaa", margin: 0, lineHeight: 1.6 }}>
                      {headerCopy.subtitle} ({order.customerName} · {order.phone})
                    </p>
                    <div style={{ marginTop: "14px", display: "inline-block", background: "#2a0a10", border: "1px solid #ff0036", color: "#ff809b", fontSize: "12px", fontWeight: 700, padding: "4px 10px", borderRadius: "2px" }}>
                      Trạng thái: {order.statusText}
                    </div>

                    {stepIdx >= 0 && (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "8px", marginTop: "22px" }}>
                        {ORDER_STEPS.map((st, idx) => {
                          const reached = idx <= stepIdx;
                          return (
                            <div key={st.key} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                              <div style={{ height: "4px", borderRadius: "2px", background: reached ? "#ff0036" : "#2b2b38" }} />
                              <span style={{ fontSize: "11px", fontWeight: reached ? 800 : 600, color: reached ? "#fff" : "#666" }}>
                                {idx + 1}. {st.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              <section style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "24px", marginBottom: "20px" }}>
                <h2 style={{ fontSize: "15px", textTransform: "uppercase", letterSpacing: "1px", margin: "0 0 16px" }}>Sản phẩm</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {order.items.map((item, index) => (
                    <div key={`${item.productSlug}-${index}`} style={{ display: "flex", justifyContent: "space-between", gap: "16px", borderBottom: index < order.items.length - 1 ? "1px solid #222" : "none", paddingBottom: index < order.items.length - 1 ? "12px" : 0 }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{item.productName}</div>
                        {item.selectedSpecs && <div style={{ color: "#888", fontSize: "12px", marginTop: "4px" }}>{item.selectedSpecs}</div>}
                        <div style={{ color: "#888", fontSize: "12px", marginTop: "4px" }}>
                          {formatVnd(item.unitPrice)} × {item.quantity}
                        </div>
                      </div>
                      <div style={{ fontWeight: 800, whiteSpace: "nowrap" }}>{formatVnd(item.lineTotal)}</div>
                    </div>
                  ))}
                </div>
                <div style={{ borderTop: "1px solid #26262e", marginTop: "18px", paddingTop: "14px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px", color: "#aaa" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span>Tạm tính</span><span>{formatVnd(order.subtotal)}</span></div>
                  {order.discountAmount && order.discountAmount > 0 ? (
                    <div style={{ display: "flex", justifyContent: "space-between", color: "#5ddb8a" }}>
                      <span>Mã ưu đãi {order.couponCode ? `(${order.couponCode})` : ""}</span>
                      <span>-{formatVnd(order.discountAmount)}</span>
                    </div>
                  ) : null}
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span>Vận chuyển</span><span>{order.shippingFee === 0 ? "Miễn phí" : formatVnd(order.shippingFee)}</span></div>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "#fff", fontWeight: 900, fontSize: "18px" }}><span>Tổng cộng</span><span style={{ color: "#ff0036" }}>{formatVnd(order.total)}</span></div>
                </div>
              </section>

              <section style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "24px" }}>
                <h2 style={{ fontSize: "15px", textTransform: "uppercase", letterSpacing: "1px", margin: "0 0 12px" }}>Thông tin giao hàng</h2>
                <p style={{ margin: "0 0 6px", color: "#ccc" }}>{order.customerName} · {order.phone}</p>
                <p style={{ margin: "0 0 6px", color: "#ccc" }}>{order.email}</p>
                <p style={{ margin: 0, color: "#aaa", lineHeight: 1.6 }}>{order.address}</p>
                {order.note && <p style={{ margin: "10px 0 0", color: "#888", fontStyle: "italic" }}>Ghi chú: {order.note}</p>}
                {(order.shippingCarrier || order.trackingNumber) && (
                  <div style={{ marginTop: "14px", padding: "12px", background: "#181824", border: "1px solid #333348", borderRadius: "4px" }}>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>
                      📦 Thông tin vận chuyển
                    </div>
                    {order.shippingCarrier && <div style={{ color: "#fff", fontSize: "13px" }}>Đơn vị vận chuyển: <strong>{order.shippingCarrier}</strong></div>}
                    {order.trackingNumber && <div style={{ color: "#ff809b", fontSize: "13px", marginTop: "2px" }}>Mã vận đơn: <strong>{order.trackingNumber}</strong></div>}
                  </div>
                )}
              </section>

              <div style={{ display: "flex", gap: "12px", marginTop: "20px", flexWrap: "wrap", alignItems: "center" }}>
                <Link href="/vn/store" style={{ background: "#ff0036", color: "#fff", padding: "12px 22px", fontWeight: 800, textDecoration: "none", borderRadius: "2px", textTransform: "uppercase", letterSpacing: "1px", fontSize: "12px" }}>
                  Tiếp tục mua sắm
                </Link>
                <Link href="/vn/account" style={{ border: "1px solid #444", color: "#ddd", padding: "12px 22px", fontWeight: 800, textDecoration: "none", borderRadius: "2px", textTransform: "uppercase", letterSpacing: "1px", fontSize: "12px" }}>
                  Tài khoản của tôi
                </Link>
                <button
                  type="button"
                  onClick={handleReorder}
                  style={{ background: "#1b1b24", border: "1px solid #3a3a4a", color: "#fff", padding: "12px 20px", fontWeight: 800, cursor: "pointer", borderRadius: "2px", textTransform: "uppercase", letterSpacing: "1px", fontSize: "12px" }}
                >
                  ↻ Mua lại
                </button>
                {order.status === "Pending" && (
                  <button
                    type="button"
                    onClick={handleCancelOrder}
                    disabled={cancelling}
                    style={{
                      background: "transparent",
                      border: "1px solid #ef4444",
                      color: "#ef4444",
                      padding: "11px 20px",
                      fontWeight: 800,
                      cursor: cancelling ? "not-allowed" : "pointer",
                      borderRadius: "2px",
                      textTransform: "uppercase",
                      letterSpacing: "1px",
                      fontSize: "12px",
                      marginLeft: "auto",
                      opacity: cancelling ? 0.6 : 1,
                    }}
                  >
                    {cancelling ? "Đang hủy…" : "✕ Hủy đơn hàng"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </main>
      <RogFooter />
      <RogChatWidget />
    </div>
  );
}
