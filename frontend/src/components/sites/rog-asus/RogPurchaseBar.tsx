"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart, formatVnd } from "@/lib/cart";
import { getCustomerToken, RogApi, type ProductDetailDto, type PublicCouponDto } from "@/lib/api-client";

export interface PurchaseProductInput {
  slug: string;
  name: string;
  image: string;
  price: number;
  oldPrice?: number | null;
  discountLabel?: string | null;
  href: string;
  modelCode?: string;
  inStock?: boolean;
  stockQuantity?: number;
  tagline?: string;
  specs?: { group: string; key: string; value: string }[];
}

export const CONFIG_OPTIONS = [
  { id: "std", label: "Cấu hình Tiêu chuẩn (Mặc định)", extraPrice: 0 },
  { id: "ram32", label: "Nâng cấp +32GB DDR5 RAM", extraPrice: 3500000 },
  { id: "ssd2tb", label: "Nâng cấp +2TB PCIe Gen5 SSD", extraPrice: 4900000 },
  { id: "care", label: "Gói Bảo Hành VIP ROG Care +1 Năm", extraPrice: 2490000 },
];

export const ADDON_ACCESSORIES = [
  {
    slug: "mice-mouse-pads/rog-harpe-ace-aim-lab-edition",
    name: "Chuột Gaming ROG Harpe Ace Aim Lab (Ưu đãi kèm máy)",
    price: 2490000,
    oldPrice: 3290000,
    image: "/sites/rog-asus/img/products/chuot-lot-chuot.webp",
    href: "/vn/mice-mouse-pads-group",
  },
  {
    slug: "headsets-audio/rog-delta-ii",
    name: "Tai nghe Gaming ROG Delta II (Ưu đãi kèm máy)",
    price: 3990000,
    oldPrice: 4890000,
    image: "/sites/rog-asus/img/products/tai-nghe-audio.webp",
    href: "/vn/headsets-audio-group",
  },
  {
    slug: "apparel-bags-gear/rog-ranger-bp2701",
    name: "Balo Gaming ROG Ranger BP2701 Chống Nước",
    price: 1290000,
    oldPrice: 1890000,
    image: "/sites/rog-asus/img/products/apparel-bags-gear.webp",
    href: "/vn/apparel-bags-gear-group",
  },
];

/** Chuyển mọi link/slug sản phẩm sang đường dẫn trang Thông số & Cấu hình (/spec). */
export function buildSpecHref(hrefOrSlug: string, fallbackSlug?: string): string {
  const raw = (hrefOrSlug || "").trim();
  let clean = "";
  if (raw.startsWith("/vn/")) {
    clean = raw.slice(4);
  } else if (/^https?:\/\/[^/]+\/vn\//i.test(raw)) {
    clean = raw.replace(/^https?:\/\/[^/]+\/vn\//i, "");
  } else if (!raw.startsWith("http") && raw) {
    clean = raw;
  } else if (fallbackSlug) {
    clean = fallbackSlug;
  }

  clean = clean
    .split("#")[0]
    .split("?")[0]
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/(spec|gallery|award|wtb|helpdesk)$/i, "");

  if (!clean) {
    return "/vn/laptops/rog-zephyrus/rog-zephyrus-g16-2025-gu605/spec";
  }
  return `/vn/${clean}/spec`;
}

export function buildSpecConfigHref(hrefOrSlug: string, fallbackSlug?: string): string {
  return `${buildSpecHref(hrefOrSlug, fallbackSlug)}#chon-cau-hinh`;
}

/**
 * Khối chọn cấu hình, phụ kiện, mã giảm giá và đặt mua trực tiếp dạng nguyên trang (không dùng popup).
 */
export function RogInlineConfigurator({
  product,
  overviewHref,
  showQuickLinks = true,
}: {
  product: PurchaseProductInput;
  overviewHref?: string;
  showQuickLinks?: boolean;
}) {
  const router = useRouter();
  const { addLine } = useCart();
  const [selectedOpt, setSelectedOpt] = useState(CONFIG_OPTIONS[0]);
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>({});
  const [qty, setQty] = useState(1);
  const [coupons, setCoupons] = useState<PublicCouponDto[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [addedMsg, setAddedMsg] = useState(false);

  useEffect(() => {
    RogApi.getPublicCoupons()
      .then((list) => {
        if (Array.isArray(list)) setCoupons(list);
      })
      .catch(() => {});
  }, []);

  const basePrice = product.price > 0 ? product.price : 29990000;
  const mainUnitPrice = basePrice + selectedOpt.extraPrice;
  const chosenAddons = ADDON_ACCESSORIES.filter((a) => selectedAddons[a.slug]);
  const addonsTotal = chosenAddons.reduce((sum, a) => sum + a.price, 0);
  const grandTotal = mainUnitPrice * qty + addonsTotal;

  const commitToCart = () => {
    addLine(
      {
        slug: product.slug,
        name: product.name,
        image: product.image,
        price: mainUnitPrice,
        href: product.href,
        selectedSpecs: [product.modelCode, selectedOpt.label].filter(Boolean).join(" · "),
      },
      qty
    );
    for (const addon of chosenAddons) {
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
      );
    }
  };

  const handleAddOnly = () => {
    commitToCart();
    setAddedMsg(true);
  };

  const handleBuyNow = () => {
    commitToCart();
    router.push("/vn/checkout");
  };

  const cleanSlug = product.slug.replace(/^\/+|\/+$/g, "").replace(/\/spec$/i, "");
  const targetOverviewHref = overviewHref || `/vn/${cleanSlug}`;

  return (
    <section
      id="chon-cau-hinh"
      style={{
        maxWidth: "1280px",
        margin: "36px auto 48px",
        padding: "0 20px",
      }}
    >
      <div
        style={{
          background: "linear-gradient(180deg, #13131d 0%, #0b0b11 100%)",
          border: "1px solid #2b2b3f",
          borderRadius: "12px",
          padding: "28px",
          color: "#fff",
          boxShadow: "0 14px 40px rgba(0,0,0,0.45)",
        }}
      >
        {/* Top Product Summary Banner */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "20px",
            borderBottom: "1px solid #242436",
            paddingBottom: "22px",
          }}
        >
          <div style={{ display: "flex", gap: "18px", alignItems: "center", flex: "1 1 360px", minWidth: 0 }}>
            {product.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={product.image}
                alt={product.name}
                style={{
                  width: "112px",
                  height: "84px",
                  objectFit: "contain",
                  background: "#07070b",
                  border: "1px solid #262638",
                  borderRadius: "8px",
                  padding: "8px",
                  flexShrink: 0,
                }}
              />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginBottom: "6px" }}>
                <span style={{ color: "#ff0036", fontSize: "11px", fontWeight: 900, letterSpacing: "1.5px" }}>
                  {"// CHỌN CẤU HÌNH, PHỤ KIỆN & ĐẶT MUA TRỰC TIẾP"}
                </span>
                {product.modelCode && (
                  <span style={{ background: "#1d1d2b", border: "1px solid #303046", color: "#cbd5e1", fontSize: "11px", fontFamily: "monospace", padding: "2px 8px", borderRadius: "4px" }}>
                    SKU: {product.modelCode}
                  </span>
                )}
                <span
                  style={{
                    background: product.inStock === false ? "rgba(239,68,68,0.16)" : "rgba(34,197,94,0.14)",
                    border: `1px solid ${product.inStock === false ? "#ef4444" : "#22c55e"}`,
                    color: product.inStock === false ? "#f87171" : "#4ade80",
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: "4px",
                  }}
                >
                  {product.inStock === false
                    ? "● Tạm hết hàng"
                    : `● Còn hàng${typeof product.stockQuantity === "number" ? ` (${product.stockQuantity} sẵn kho)` : ""}`}
                </span>
              </div>

              <h2 style={{ margin: "0 0 6px", fontSize: "22px", fontWeight: 900, lineHeight: 1.25 }}>
                {product.name}
              </h2>

              {product.tagline && (
                <p style={{ margin: "0 0 8px", fontSize: "13px", color: "#9ca3af", lineHeight: 1.5 }}>
                  {product.tagline}
                </p>
              )}

              <div style={{ display: "flex", alignItems: "baseline", gap: "12px", flexWrap: "wrap" }}>
                <span style={{ color: "#ff0036", fontWeight: 900, fontSize: "24px" }}>
                  {formatVnd(mainUnitPrice)}
                </span>
                {product.oldPrice && product.oldPrice > basePrice && (
                  <span style={{ color: "#71717a", fontSize: "14px", textDecoration: "line-through" }}>
                    {formatVnd(product.oldPrice + selectedOpt.extraPrice)}
                  </span>
                )}
                {product.discountLabel && (
                  <span style={{ background: "#3d131b", color: "#ff4d73", border: "1px solid #ff0036", fontSize: "11px", fontWeight: 800, padding: "2px 8px", borderRadius: "4px" }}>
                    {product.discountLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          {showQuickLinks && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
              <Link
                href={targetOverviewHref}
                style={{
                  background: "#191926",
                  border: "1px solid #32324a",
                  color: "#e2e8f0",
                  padding: "8px 12px",
                  borderRadius: "6px",
                  fontSize: "12px",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Tổng quan sản phẩm
              </Link>
              <Link
                href={`/vn/${cleanSlug}/gallery`}
                style={{
                  background: "#191926",
                  border: "1px solid #32324a",
                  color: "#e2e8f0",
                  padding: "8px 12px",
                  borderRadius: "6px",
                  fontSize: "12px",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Thư viện ảnh
              </Link>
              <Link
                href={`/vn/compare?m1=${encodeURIComponent(product.name)}`}
                style={{
                  background: "#191926",
                  border: "1px solid #32324a",
                  color: "#e2e8f0",
                  padding: "8px 12px",
                  borderRadius: "6px",
                  fontSize: "12px",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                ⚖️ So sánh
              </Link>
            </div>
          )}
        </div>

        {/* Highlights row: Warranty + Shipping + Support */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "10px",
            marginTop: "18px",
          }}
        >
          <div style={{ background: "#161622", border: "1px solid #252538", borderRadius: "6px", padding: "10px 12px", fontSize: "12px", color: "#d1d5db" }}>
            <strong style={{ color: "#fff", display: "block", marginBottom: "2px" }}>🛡️ Bảo hành chính hãng 24 tháng</strong>
            Hỗ trợ tận nơi tại ASUS ROG Service Center toàn quốc
          </div>
          <div style={{ background: "#161622", border: "1px solid #252538", borderRadius: "6px", padding: "10px 12px", fontSize: "12px", color: "#d1d5db" }}>
            <strong style={{ color: "#fff", display: "block", marginBottom: "2px" }}>🚚 Giao hàng hỏa tốc miễn phí</strong>
            Kiểm tra nguyên seal chính hãng trước khi nhận máy
          </div>
          <div style={{ background: "#161622", border: "1px solid #252538", borderRadius: "6px", padding: "10px 12px", fontSize: "12px", color: "#d1d5db" }}>
            <strong style={{ color: "#fff", display: "block", marginBottom: "2px" }}>💳 Trả góp 0% & Điểm ROG Elite</strong>
            Tích điểm đổi quà & ưu đãi nâng cấp linh kiện kèm máy
          </div>
        </div>

        {/* 2-Column Configurator Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "24px",
            marginTop: "22px",
          }}
        >
          {/* Left: Configuration Options */}
          <div>
            <div style={{ fontSize: "12px", fontWeight: 800, color: "#aaa", marginBottom: "10px", textTransform: "uppercase" }}>
              1. Chọn Option / Cấu hình & Bảo hành
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "8px" }}>
              {CONFIG_OPTIONS.map((opt) => {
                const active = selectedOpt.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedOpt(opt)}
                    style={{
                      textAlign: "left",
                      padding: "11px 14px",
                      borderRadius: "6px",
                      border: active ? "1.5px solid #ff0036" : "1px solid #282838",
                      background: active ? "rgba(255,0,54,0.12)" : "#181824",
                      color: "#fff",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    <span style={{ fontSize: "13px", fontWeight: 700 }}>{opt.label}</span>
                    <span style={{ fontSize: "12px", fontWeight: 700, color: active ? "#ff7a96" : "#9ca3af", whiteSpace: "nowrap" }}>
                      {opt.extraPrice === 0 ? "Bao gồm sẵn" : `+${formatVnd(opt.extraPrice)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Add-on Accessories */}
          <div>
            <div style={{ fontSize: "12px", fontWeight: 800, color: "#aaa", marginBottom: "10px", textTransform: "uppercase" }}>
              2. Phụ kiện ROG mua kèm giảm giá
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {ADDON_ACCESSORIES.map((addon) => {
                const checked = !!selectedAddons[addon.slug];
                return (
                  <label
                    key={addon.slug}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      padding: "11px 12px",
                      borderRadius: "6px",
                      border: checked ? "1.5px solid #22c55e" : "1px solid #282838",
                      background: checked ? "rgba(34,197,94,0.1)" : "#181824",
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedAddons((prev) => ({ ...prev, [addon.slug]: e.target.checked }))
                        }
                      />
                      <span style={{ fontSize: "13px", fontWeight: 600 }}>{addon.name}</span>
                    </span>
                    <span style={{ fontSize: "13px", fontWeight: 700, color: "#4ade80", whiteSpace: "nowrap" }}>
                      +{formatVnd(addon.price)}{" "}
                      <span style={{ color: "#777", textDecoration: "line-through", fontSize: "11px" }}>
                        {formatVnd(addon.oldPrice)}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Promotions & Coupons */}
        {coupons.length > 0 && (
          <div style={{ marginTop: "20px", background: "#161622", border: "1px dashed #ff0036", borderRadius: "8px", padding: "14px" }}>
            <div style={{ fontSize: "12px", fontWeight: 800, color: "#ff4d73", marginBottom: "8px", textTransform: "uppercase" }}>
              3. Khuyến mãi & Mã giảm giá hiện có (Áp dụng tại Checkout)
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {coupons.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(c.code);
                    setCopiedCode(c.code);
                    setTimeout(() => setCopiedCode(null), 1500);
                  }}
                  style={{
                    background: "#23141c",
                    border: "1px solid #ff0036",
                    color: "#fff",
                    borderRadius: "4px",
                    padding: "6px 10px",
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  <strong>{c.code}</strong> · {c.title}{" "}
                  <span style={{ color: "#ff859f" }}>
                    {copiedCode === c.code ? "✓ Đã copy" : "(Copy mã)"}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quantity + Summary + Actions */}
        <div
          style={{
            marginTop: "22px",
            borderTop: "1px solid #242436",
            paddingTop: "18px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ fontSize: "13px", color: "#aaa" }}>Số lượng:</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              style={{ width: "32px", height: "32px", background: "#232334", color: "#fff", border: "1px solid #35354f", borderRadius: "4px", cursor: "pointer", fontWeight: 800 }}
            >
              -
            </button>
            <strong style={{ minWidth: "24px", textAlign: "center", fontSize: "15px" }}>{qty}</strong>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(10, q + 1))}
              style={{ width: "32px", height: "32px", background: "#232334", color: "#fff", border: "1px solid #35354f", borderRadius: "4px", cursor: "pointer", fontWeight: 800 }}
            >
              +
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap" }}>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "11px", color: "#9ca3af" }}>
                Tạm tính ({selectedOpt.label}
                {chosenAddons.length > 0 ? ` + ${chosenAddons.length} phụ kiện` : ""})
              </div>
              <div style={{ fontSize: "26px", fontWeight: 900, color: "#ff0036" }}>
                {formatVnd(grandTotal)}
              </div>
            </div>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={handleAddOnly}
                style={{
                  padding: "13px 20px",
                  background: "transparent",
                  border: "2px solid #ff0036",
                  color: "#ff0036",
                  fontWeight: 800,
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontSize: "13px",
                }}
              >
                🛒 THÊM VÀO GIỎ HÀNG
              </button>
              <button
                type="button"
                onClick={handleBuyNow}
                style={{
                  padding: "13px 24px",
                  background: "#ff0036",
                  border: "none",
                  color: "#fff",
                  fontWeight: 800,
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontSize: "13px",
                  boxShadow: "0 4px 14px rgba(255,0,54,0.4)",
                }}
              >
                {getCustomerToken() ? "MUA NGAY & THANH TOÁN ➔" : "MUA NGAY (ĐĂNG NHẬP THANH TOÁN) ➔"}
              </button>
            </div>
          </div>
        </div>

        {addedMsg && (
          <div style={{ marginTop: "14px", background: "rgba(34,197,94,0.15)", border: "1px solid #22c55e", color: "#4ade80", padding: "12px 16px", borderRadius: "6px", fontSize: "13px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
            <span>✓ Đã thêm cấu hình <strong>{selectedOpt.label}</strong> vào giỏ hàng!</span>
            <Link href="/vn/cart" style={{ color: "#fff", fontWeight: 800, textDecoration: "underline" }}>
              Xem giỏ hàng & thanh toán →
            </Link>
          </div>
        )}
      </div>

      {/* Extra DB specs if product also has admin-managed specs */}
      {product.specs && product.specs.length > 0 && (
        <div
          style={{
            marginTop: "20px",
            background: "#101018",
            border: "1px solid #242436",
            borderRadius: "10px",
            padding: "20px 24px",
            color: "#fff",
          }}
        >
          <h3 style={{ margin: "0 0 14px", fontSize: "15px", fontWeight: 800, color: "#ff4d73", textTransform: "uppercase" }}>
            {"//"} Thông tin kỹ thuật bổ sung từ hệ thống cửa hàng
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "10px" }}>
            {product.specs.map((sp, idx) => (
              <div key={`${sp.key}-${idx}`} style={{ background: "#161622", border: "1px solid #222233", borderRadius: "6px", padding: "10px 12px", fontSize: "12px" }}>
                <div style={{ color: "#9ca3af", marginBottom: "2px" }}>
                  [{sp.group}] {sp.key}
                </div>
                <div style={{ color: "#f8fafc", fontWeight: 700 }}>{sp.value}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function useResolvedPurchaseProduct(slugPath: string, initialProduct?: ProductDetailDto | null): PurchaseProductInput | null {
  const [product, setProduct] = useState<PurchaseProductInput | null>(() => {
    if (!initialProduct) return null;
    return {
      slug: initialProduct.slug,
      name: initialProduct.name,
      image: initialProduct.thumbnailUrl || initialProduct.keyVisualUrl || "/sites/rog-asus/img/hot/strix-scar-18.webp",
      price: initialProduct.price > 0 ? initialProduct.price : 24990000,
      oldPrice: initialProduct.oldPrice,
      discountLabel: initialProduct.discountLabel,
      href: `/vn/${initialProduct.slug}`,
      modelCode: initialProduct.modelCode,
      inStock: initialProduct.stockStatus !== "OutOfStock" && initialProduct.stockStatus !== 1 && initialProduct.stockStatus !== "1",
      stockQuantity: initialProduct.stockQuantity,
      tagline: initialProduct.tagline,
      specs: initialProduct.specs,
    };
  });

  useEffect(() => {
    if (initialProduct) return;
    const clean = slugPath.replace(/^\/vn\//, "").replace(/^\/+/, "").replace(/\/+$/, "");
    if (!clean) return;
    const isNonProduct = /^(terms-of-notice|privacy|official-site|support|about-rog|warranty|articles|news)\b/i.test(clean);
    if (isNonProduct) return;

    let cancelled = false;
    const buildDomFallback = (): PurchaseProductInput => {
      const productSlug = clean.replace(/\/(spec|gallery|award|wtb|helpdesk)$/i, "");
      const titleFromDom =
        document.querySelector("h1")?.textContent?.trim() ||
        document.title.split("|")[0]?.trim() ||
        productSlug.split("/").pop()?.replace(/-/g, " ").toUpperCase() ||
        "ASUS ROG Product";
      const imgFromDom =
        document.querySelector(".rog-universal-main-container img")?.getAttribute("src") ||
        "/sites/rog-asus/img/hot/strix-scar-18.webp";
      return {
        slug: productSlug,
        name: titleFromDom,
        image: imgFromDom,
        price: 24990000,
        href: `/vn/${productSlug}`,
        inStock: true,
      };
    };

    const lookupSlug = clean.replace(/\/(spec|gallery|award|wtb|helpdesk)$/i, "");
    RogApi.getProductItem(lookupSlug)
      .then((item) => {
        if (cancelled) return;
        if (item) {
          setProduct({
            slug: item.slug || lookupSlug,
            name: item.name,
            image: item.thumbnailUrl || item.keyVisualUrl || "/sites/rog-asus/img/hot/strix-scar-18.webp",
            price: item.price > 0 ? item.price : 24990000,
            oldPrice: item.oldPrice,
            discountLabel: item.discountLabel,
            href: `/vn/${item.slug || lookupSlug}`,
            modelCode: item.modelCode,
            inStock: item.stockStatus !== "OutOfStock" && item.stockStatus !== 1 && item.stockStatus !== "1",
            stockQuantity: item.stockQuantity,
            tagline: item.tagline,
            specs: item.specs,
          });
        } else {
          setProduct(buildDomFallback());
        }
      })
      .catch(() => {
        if (!cancelled) setProduct(buildDomFallback());
      });

    return () => {
      cancelled = true;
    };
  }, [slugPath, initialProduct]);

  return product;
}

/**
 * Khối cấu hình nguyên trang tự động fetch thông tin từ DB + HTML cho các trang /spec & detail.
 */
export function RogInlineSpecConfigurator({
  slugPath,
  initialProduct,
}: {
  slugPath: string;
  initialProduct?: ProductDetailDto | null;
}) {
  const product = useResolvedPurchaseProduct(slugPath, initialProduct);

  useEffect(() => {
    if (product && typeof window !== "undefined" && window.location.hash === "#chon-cau-hinh") {
      document.getElementById("chon-cau-hinh")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [product]);

  if (!product) {
    return <section id="chon-cau-hinh" style={{ minHeight: "120px" }} />;
  }
  return <RogInlineConfigurator product={product} />;
}

/**
 * Thanh mua hàng nhanh dính đáy trang — điều hướng/cuộn xuống trang cấu hình #chon-cau-hinh (KHÔNG mở popup).
 */
export function RogUniversalBuyBar({ slugPath }: { slugPath: string }) {
  const router = useRouter();
  const { addLine } = useCart();
  const product = useResolvedPurchaseProduct(slugPath);
  const [addedToast, setAddedToast] = useState(false);

  if (!product) return null;

  const handleGoConfigure = () => {
    const inlineEl = typeof document !== "undefined" ? document.getElementById("chon-cau-hinh") : null;
    if (inlineEl) {
      inlineEl.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      router.push(buildSpecConfigHref(product.href, product.slug));
    }
  };

  return (
    <div
      style={{
        position: "sticky",
        bottom: 0,
        zIndex: 60,
        background: "rgba(12, 12, 18, 0.96)",
        backdropFilter: "blur(8px)",
        borderTop: "1px solid #2b2b3d",
        padding: "12px 24px",
        color: "#fff",
      }}
    >
      <div
        style={{
          maxWidth: "1240px",
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
          {product.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.image}
              alt={product.name}
              style={{ width: "44px", height: "34px", objectFit: "contain", background: "#000", borderRadius: "4px" }}
            />
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "360px" }}>
              {product.name}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", flexWrap: "wrap" }}>
              <span style={{ color: "#ff0036", fontWeight: 900 }}>
                {product.price > 0 ? formatVnd(product.price) : "Liên hệ / Đặt cấu hình"}
              </span>
              {product.discountLabel && (
                <span style={{ background: "#3d131b", color: "#ff4d73", padding: "1px 6px", borderRadius: "3px", fontSize: "11px", fontWeight: 700 }}>
                  {product.discountLabel}
                </span>
              )}
              {addedToast && (
                <Link href="/vn/cart" style={{ color: "#4ade80", fontSize: "12px", fontWeight: 700, textDecoration: "underline" }}>
                  ✓ Đã thêm vào giỏ (Xem)
                </Link>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => {
              addLine({
                slug: product.slug,
                name: product.name,
                image: product.image,
                price: product.price > 0 ? product.price : 29990000,
                href: product.href,
                selectedSpecs: product.modelCode || undefined,
              });
              setAddedToast(true);
              setTimeout(() => setAddedToast(false), 3000);
            }}
            style={{
              background: "transparent",
              color: "#ff0036",
              border: "1.5px solid #ff0036",
              borderRadius: "4px",
              padding: "9px 16px",
              fontSize: "12px",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            🛒 THÊM VÀO GIỎ
          </button>
          <button
            type="button"
            onClick={handleGoConfigure}
            style={{
              background: "#ff0036",
              color: "#fff",
              border: "none",
              borderRadius: "4px",
              padding: "9px 18px",
              fontSize: "12px",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            CHỌN CẤU HÌNH & MUA NGAY
          </button>
        </div>
      </div>
    </div>
  );
}
