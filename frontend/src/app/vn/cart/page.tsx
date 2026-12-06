/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RogNavbar from "@/components/sites/rog-asus/RogNavbar";
import RogPromoBar from "@/components/sites/rog-asus/RogPromoBar";
import RogFooter from "@/components/sites/rog-asus/RogFooter";
import RogChatWidget from "@/components/sites/rog-asus/RogChatWidget";
import { formatVnd, useCart, type CartLine } from "@/lib/cart";
import {
  CUSTOMER_AUTH_CHANGED_EVENT,
  getCustomerUser,
  RogApi,
  type CustomerProfileDto,
  type PublicCouponDto,
} from "@/lib/api-client";
import { ADDON_ACCESSORIES, CONFIG_OPTIONS } from "@/components/sites/rog-asus/RogPurchaseBar";

function detectCurrentOption(specs?: string) {
  const s = specs || "";
  return CONFIG_OPTIONS.find((opt) => opt.id !== "std" && s.includes(opt.label)) || CONFIG_OPTIONS[0];
}

function buildUpdatedSpecs(oldSpecs: string | undefined, nextLabel: string, nextId: string): string | undefined {
  let parts = (oldSpecs || "")
    .split("·")
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => !CONFIG_OPTIONS.some((o) => o.label === p));
  if (nextId !== "std") {
    parts = [...parts, nextLabel];
  } else if (parts.length === 0) {
    return nextLabel;
  }
  return parts.join(" · ");
}

export default function CartPage() {
  const { lines, count, subtotal, ready, addLine, removeLine, setQuantity, updateLineOption, clear } = useCart();
  const [customer, setCustomer] = useState<CustomerProfileDto | null>(null);
  const [coupons, setCoupons] = useState<PublicCouponDto[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const sync = () => setCustomer(getCustomerUser());
    queueMicrotask(sync);
    window.addEventListener(CUSTOMER_AUTH_CHANGED_EVENT, sync);
    RogApi.getPublicCoupons()
      .then((list) => {
        if (Array.isArray(list)) setCoupons(list.slice(0, 4));
      })
      .catch(() => {});
    return () => window.removeEventListener(CUSTOMER_AUTH_CHANGED_EVENT, sync);
  }, []);

  const handleOptionChange = (line: CartLine, nextOptId: string) => {
    const currentOpt = detectCurrentOption(line.selectedSpecs);
    const nextOpt = CONFIG_OPTIONS.find((o) => o.id === nextOptId) || CONFIG_OPTIONS[0];
    if (currentOpt.id === nextOpt.id) return;
    const basePrice = Math.max(0, line.price - currentOpt.extraPrice);
    const nextPrice = basePrice + nextOpt.extraPrice;
    const nextSpecs = buildUpdatedSpecs(line.selectedSpecs, nextOpt.label, nextOpt.id);
    updateLineOption(line.slug, line.selectedSpecs, nextSpecs, nextPrice);
  };

  const availableAddons = ADDON_ACCESSORIES.filter(
    (addon) => !lines.some((l) => l.slug === addon.slug)
  );

  return (
    <div className="rog-page">
      <RogNavbar />
      <RogPromoBar />
      <main style={{ background: "#0a0a0c", color: "#fff", minHeight: "70vh", padding: "48px 20px 96px" }}>
        <style>{`
          .rog-cart-grid {
            display: grid;
            grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr);
            gap: 24px;
            align-items: start;
          }
          .rog-cart-card {
            display: grid;
            grid-template-columns: 92px minmax(0, 1fr) auto;
            gap: 16px;
            background: #111116;
            border: 1px solid #26262e;
            border-radius: 6px;
            padding: 16px;
          }
          @media (max-width: 860px) {
            .rog-cart-grid {
              grid-template-columns: 1fr;
            }
          }
          @media (max-width: 540px) {
            .rog-cart-card {
              grid-template-columns: 72px minmax(0, 1fr);
            }
            .rog-cart-card-total {
              grid-column: 1 / -1;
              text-align: left !important;
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-top: 1px solid #1f1f28;
              padding-top: 10px;
            }
          }
        `}</style>
        <div style={{ maxWidth: "1140px", margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "16px", flexWrap: "wrap", marginBottom: "28px" }}>
            <div>
              <span style={{ color: "#ff0036", fontSize: "12px", fontWeight: 800, letterSpacing: "3px" }}>
                {"// ROG OFFICIAL STORE"}
              </span>
              <h1 style={{ fontSize: "clamp(26px, 4vw, 40px)", fontWeight: 900, margin: "8px 0 0", textTransform: "uppercase" }}>
                Giỏ hàng của bạn {ready && count > 0 ? `(${count})` : ""}
              </h1>
            </div>
            <Link href="/vn/store" style={{ color: "#ff0036", fontWeight: 700, textDecoration: "none", fontSize: "14px" }}>
              ← Tiếp tục mua sắm
            </Link>
          </div>

          {!ready ? (
            <div style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "40px 24px", color: "#888" }}>
              Đang tải giỏ hàng…
            </div>
          ) : lines.length === 0 ? (
            <div style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "60px 24px", textAlign: "center" }}>
              <div style={{ fontSize: "48px", marginBottom: "12px" }}>🛒</div>
              <h2 style={{ fontSize: "20px", margin: "0 0 8px" }}>Giỏ hàng đang trống</h2>
              <p style={{ color: "#888", margin: "0 0 24px" }}>
                Khách vãng lai và thành viên đều có thể thêm sản phẩm tự do để tính giá & cấu hình trước khi mua.
              </p>
              <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
                <Link
                  href="/vn/store"
                  style={{ display: "inline-block", background: "#ff0036", color: "#fff", padding: "12px 28px", fontWeight: 800, textDecoration: "none", borderRadius: "2px", textTransform: "uppercase", letterSpacing: "1px", fontSize: "12px" }}
                >
                  Đến cửa hàng
                </Link>
                {customer && (
                  <Link
                    href="/vn/account"
                    style={{ display: "inline-block", border: "1px solid #444", color: "#ddd", padding: "12px 24px", fontWeight: 700, textDecoration: "none", borderRadius: "2px", textTransform: "uppercase", letterSpacing: "1px", fontSize: "12px" }}
                  >
                    Xem đơn hàng đã đặt
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="rog-cart-grid">
              <section style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {lines.map((line) => {
                  const isAddon = line.selectedSpecs === "Phụ kiện mua kèm ưu đãi";
                  const currentOpt = detectCurrentOption(line.selectedSpecs);
                  return (
                    <article
                      key={`${line.slug}::${line.selectedSpecs ?? ""}`}
                      className="rog-cart-card"
                    >
                      <Link href={line.href} style={{ display: "block" }}>
                        <img
                          src={line.image || "/sites/rog-asus/img/hot/strix-scar-18.webp"}
                          alt={line.name}
                          style={{ width: "100%", height: "92px", objectFit: "contain", background: "#0b0b0e", borderRadius: "4px", padding: "4px" }}
                        />
                      </Link>
                      <div style={{ minWidth: 0 }}>
                        <Link href={line.href} style={{ color: "#fff", fontWeight: 800, textDecoration: "none", fontSize: "15px", lineHeight: 1.35, display: "inline-block" }}>
                          {line.name}
                        </Link>
                        <div style={{ color: "#888", fontSize: "12px", marginTop: "4px" }}>
                          Đơn giá: <strong style={{ color: "#ccc" }}>{formatVnd(line.price)}</strong>
                        </div>
                        {!isAddon ? (
                          <div style={{ marginTop: "8px", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <label htmlFor={`opt-${line.slug}-${line.selectedSpecs ?? "std"}`} style={{ fontSize: "11px", color: "#888", textTransform: "uppercase", fontWeight: 700 }}>
                              Option:
                            </label>
                            <select
                              id={`opt-${line.slug}-${line.selectedSpecs ?? "std"}`}
                              value={currentOpt.id}
                              onChange={(e) => handleOptionChange(line, e.target.value)}
                              style={{
                                background: "#181822",
                                border: "1px solid #303040",
                                color: "#fff",
                                fontSize: "12px",
                                padding: "5px 8px",
                                borderRadius: "3px",
                                outline: "none",
                                maxWidth: "100%",
                              }}
                            >
                              {CONFIG_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}{opt.extraPrice > 0 ? ` (+${formatVnd(opt.extraPrice)})` : ""}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <p style={{ color: "#4ade80", fontSize: "12px", margin: "6px 0 0", fontWeight: 600 }}>
                            ✓ {line.selectedSpecs}
                          </p>
                        )}
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "12px", flexWrap: "wrap" }}>
                          <div style={{ display: "flex", alignItems: "center", border: "1px solid #333", borderRadius: "2px", background: "#0b0b0e" }}>
                            <button type="button" aria-label="Giảm số lượng" onClick={() => setQuantity(line.slug, line.quantity - 1, line.selectedSpecs)} style={{ width: "32px", height: "30px", background: "transparent", color: "#fff", border: "none", cursor: "pointer", fontSize: "16px" }}>−</button>
                            <span style={{ width: "34px", textAlign: "center", fontSize: "13px", fontWeight: 700 }}>{line.quantity}</span>
                            <button type="button" aria-label="Tăng số lượng" onClick={() => setQuantity(line.slug, line.quantity + 1, line.selectedSpecs)} style={{ width: "32px", height: "30px", background: "transparent", color: "#fff", border: "none", cursor: "pointer", fontSize: "16px" }}>+</button>
                          </div>
                          <button type="button" onClick={() => removeLine(line.slug, line.selectedSpecs)} style={{ background: "transparent", color: "#ff6b81", border: "none", cursor: "pointer", fontSize: "12px", fontWeight: 600 }}>
                            ✕ Xóa
                          </button>
                        </div>
                      </div>
                      <div className="rog-cart-card-total" style={{ textAlign: "right", fontWeight: 900, color: "#ff0036", whiteSpace: "nowrap", fontSize: "16px" }}>
                        <span style={{ fontSize: "11px", color: "#777", fontWeight: 600, display: "block", marginBottom: "2px" }}>Thành tiền</span>
                        <span>{formatVnd(line.price * line.quantity)}</span>
                      </div>
                    </article>
                  );
                })}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginTop: "4px" }}>
                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      style={{ background: "transparent", color: "#888", border: "1px solid #333", padding: "8px 14px", borderRadius: "2px", cursor: "pointer", fontSize: "12px" }}
                    >
                      Xóa toàn bộ giỏ hàng
                    </button>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "#20040a", border: "1px solid #ff0036", padding: "6px 12px", borderRadius: "3px" }}>
                      <span style={{ fontSize: "12px", color: "#ff9bb0" }}>Xác nhận xóa tất cả {count} sản phẩm?</span>
                      <button
                        type="button"
                        onClick={() => {
                          clear();
                          setConfirmClear(false);
                        }}
                        style={{ background: "#ff0036", color: "#fff", border: "none", padding: "4px 10px", borderRadius: "2px", fontSize: "11px", fontWeight: 800, cursor: "pointer" }}
                      >
                        Xóa hết
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        style={{ background: "transparent", color: "#ccc", border: "1px solid #444", padding: "4px 10px", borderRadius: "2px", fontSize: "11px", cursor: "pointer" }}
                      >
                        Hủy
                      </button>
                    </div>
                  )}
                </div>

                {availableAddons.length > 0 && (
                  <div style={{ marginTop: "14px", background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "18px" }}>
                    <div style={{ fontSize: "12px", fontWeight: 800, color: "#ff4d73", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "12px" }}>
                      ⚡ Phụ kiện ROG mua kèm giảm giá
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
                      {availableAddons.map((addon) => (
                        <div key={addon.slug} style={{ background: "#17171f", border: "1px solid #2a2a38", borderRadius: "4px", padding: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
                          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                            <img src={addon.image} alt={addon.name} style={{ width: "44px", height: "44px", objectFit: "contain", background: "#0b0b0e", borderRadius: "3px" }} />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: "12px", fontWeight: 700, color: "#fff", lineHeight: 1.35 }}>{addon.name}</div>
                              <div style={{ fontSize: "12px", color: "#4ade80", fontWeight: 800, marginTop: "2px" }}>
                                {formatVnd(addon.price)}{" "}
                                <span style={{ color: "#777", textDecoration: "line-through", fontSize: "11px" }}>{formatVnd(addon.oldPrice)}</span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              addLine(
                                {
                                  slug: addon.slug,
                                  name: addon.name,
                                  image: addon.image,
                                  price: addon.price,
                                  href: addon.href,
                                  selectedSpecs: "Phụ kiện mua kèm ưu đãi",
                                },
                                1
                              )
                            }
                            style={{ marginTop: "auto", background: "#1f1f2b", border: "1px solid #ff0036", color: "#ff7a96", padding: "7px", fontSize: "11px", fontWeight: 800, borderRadius: "2px", cursor: "pointer", textTransform: "uppercase" }}
                          >
                            + Thêm vào giỏ
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <aside style={{ background: "#111116", border: "1px solid #26262e", borderRadius: "6px", padding: "20px", position: "sticky", top: "24px" }}>
                <h2 style={{ fontSize: "15px", textTransform: "uppercase", letterSpacing: "1px", margin: "0 0 16px" }}>Tóm tắt đơn hàng</h2>
                <div style={{ display: "flex", justifyContent: "space-between", color: "#aaa", fontSize: "13px", marginBottom: "8px" }}>
                  <span>Số lượng</span><span>{count} sản phẩm</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", color: "#aaa", fontSize: "13px", marginBottom: "8px" }}>
                  <span>Tạm tính</span><span>{formatVnd(subtotal)}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", color: "#aaa", fontSize: "13px", marginBottom: "16px" }}>
                  <span>Phí vận chuyển</span><span style={{ color: "#5ddb8a" }}>Miễn phí</span>
                </div>
                <div style={{ borderTop: "1px solid #26262e", paddingTop: "14px", display: "flex", justifyContent: "space-between", fontWeight: 900, fontSize: "18px" }}>
                  <span>Tổng cộng</span><span style={{ color: "#ff0036" }}>{formatVnd(subtotal)}</span>
                </div>

                {coupons.length > 0 && (
                  <div style={{ marginTop: "14px", background: "#161218", border: "1px dashed rgba(255,0,54,0.45)", borderRadius: "4px", padding: "10px 12px" }}>
                    <div style={{ fontSize: "11px", fontWeight: 800, color: "#ff5c7a", textTransform: "uppercase", marginBottom: "6px" }}>
                      Mã ưu đãi áp dụng tại Checkout
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {coupons.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(c.code);
                            setCopiedCode(c.code);
                            window.setTimeout(() => setCopiedCode(null), 1500);
                          }}
                          style={{ background: "#23141c", border: "1px solid #ff0036", color: "#fff", fontSize: "11px", padding: "4px 8px", borderRadius: "3px", cursor: "pointer" }}
                        >
                          <strong>{c.code}</strong> · {copiedCode === c.code ? "✓ Đã copy" : c.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {customer ? (
                  <div style={{ marginTop: "14px", background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.35)", borderRadius: "4px", padding: "10px 12px", fontSize: "12px", color: "#86efac" }}>
                    ✓ Đặt hàng bằng tài khoản: <strong>{customer.fullName || customer.email}</strong> ({customer.tier})
                  </div>
                ) : (
                  <div style={{ marginTop: "14px", background: "rgba(255,0,54,0.08)", border: "1px solid rgba(255,0,54,0.4)", borderRadius: "4px", padding: "10px 12px", fontSize: "12px", color: "#fda4af", lineHeight: 1.5 }}>
                    Khách vãng lai tự do thêm & chỉnh cấu hình giỏ hàng. Khi mua hàng bắt buộc <strong>Đăng nhập / Đăng ký thành viên</strong> để xác nhận & nhận thông báo đơn từ Admin.
                  </div>
                )}

                <Link
                  href="/vn/checkout"
                  style={{ display: "block", textAlign: "center", marginTop: "14px", background: "#ff0036", color: "#fff", padding: "14px", fontWeight: 800, textDecoration: "none", borderRadius: "2px", textTransform: "uppercase", letterSpacing: "1px", fontSize: "13px" }}
                >
                  {customer ? "Tiến hành thanh toán ➔" : "Đăng nhập & Thanh toán →"}
                </Link>

                {!customer && (
                  <div style={{ display: "flex", gap: "8px", marginTop: "10px", fontSize: "12px" }}>
                    <Link
                      href="/vn/account/login?redirect=/vn/checkout"
                      style={{ flex: 1, textAlign: "center", padding: "8px", border: "1px solid #333", color: "#fff", borderRadius: "2px", textDecoration: "none", fontWeight: 700 }}
                    >
                      Đăng nhập
                    </Link>
                    <Link
                      href="/vn/account/register?redirect=/vn/checkout"
                      style={{ flex: 1, textAlign: "center", padding: "8px", border: "1px solid #ff0036", color: "#ff5c7a", borderRadius: "2px", textDecoration: "none", fontWeight: 700 }}
                    >
                      Đăng ký mới
                    </Link>
                  </div>
                )}

                <p style={{ color: "#666", fontSize: "11px", lineHeight: 1.6, margin: "14px 0 0" }}>
                  Thanh toán khi nhận hàng (COD). Mọi đơn hàng được gắn tài khoản thành viên để Admin duyệt & báo trạng thái trực tiếp.
                </p>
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
