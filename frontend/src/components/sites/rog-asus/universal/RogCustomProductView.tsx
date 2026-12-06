"use client";

/* eslint-disable @next/next/no-img-element */
import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import RogNavbar from "@/components/sites/rog-asus/RogNavbar";
import RogFooter from "@/components/sites/rog-asus/RogFooter";
import RogChatWidget from "@/components/sites/rog-asus/RogChatWidget";
import { useCart, formatVnd } from "@/lib/cart";
import { CONFIG_OPTIONS, RogInlineConfigurator } from "../RogPurchaseBar";
import { RogApi, type ProductDetailDto, type PublicReviewDto } from "@/lib/api-client";

interface Props {
  product: ProductDetailDto;
  isSpecPage?: boolean;
}

export default function RogCustomProductView({ product, isSpecPage = false }: Props) {
  const router = useRouter();
  const { addLine } = useCart();
  const cleanSlug = product.slug.replace(/^\/+|\/+$/g, "").replace(/\/spec$/i, "");

  const [selectedImg, setSelectedImg] = useState<string>(
    product.keyVisualUrl || product.thumbnailUrl || "/sites/rog-asus/img/detail/scar18-kv.webp"
  );
  const [addedNotice, setAddedNotice] = useState(false);
  const [highlightDiff, setHighlightDiff] = useState(false);
  const [compareMap, setCompareMap] = useState<Record<string, boolean>>({});
  const [activeAnchor, setActiveAnchor] = useState<string>("spec-sec-overview");

  // Reviews state
  const [reviews, setReviews] = useState<PublicReviewDto[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewerName, setReviewerName] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewContent, setReviewContent] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    RogApi.getProductReviews(cleanSlug)
      .then((data) => {
        if (!cancelled) setReviews(data || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReviewsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cleanSlug]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewContent.trim()) return;
    try {
      setSubmittingReview(true);
      await RogApi.submitProductReview(cleanSlug, reviewContent.trim(), reviewRating, reviewerName.trim() || undefined);
      setReviewSuccessMsg("Cảm ơn bạn! Đánh giá đã được gửi và sẽ hiển thị sau khi quản trị viên phê duyệt.");
      setReviewContent("");
    } catch {
      alert("Gửi đánh giá không thành công, vui lòng thử lại sau.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const images = useMemo(() => {
    const list: string[] = [];
    if (product.keyVisualUrl) list.push(product.keyVisualUrl);
    if (product.thumbnailUrl && !list.includes(product.thumbnailUrl)) list.push(product.thumbnailUrl);
    if (product.galleryImages) {
      for (const img of product.galleryImages) {
        if (img && !list.includes(img)) list.push(img);
      }
    }
    if (list.length === 0) list.push("/sites/rog-asus/img/detail/scar18-kv.webp");
    return list;
  }, [product.keyVisualUrl, product.thumbnailUrl, product.galleryImages]);

  const safePrice = product.price > 0 ? product.price : 24990000;
  const isInStock = product.stockStatus === "InStock" || product.stockStatus === 0 || product.stockStatus === "0";
  const isOutOfStock = product.stockStatus === "OutOfStock" || product.stockStatus === 1 || product.stockStatus === "1";

  const handleAddToCart = () => {
    addLine({
      slug: cleanSlug,
      name: product.name,
      image: product.thumbnailUrl || images[0],
      price: safePrice,
      href: `/vn/${cleanSlug}`,
      selectedSpecs: product.modelCode || undefined,
    });
    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 3000);
  };

  const handleBuyNow = () => {
    const el = document.getElementById("chon-cau-hinh");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    addLine({
      slug: cleanSlug,
      name: product.name,
      image: product.thumbnailUrl || images[0],
      price: safePrice,
      href: `/vn/${cleanSlug}`,
      selectedSpecs: product.modelCode || undefined,
    });
    router.push("/vn/checkout");
  };

  // Group real specs from Backend DB
  const specSections = useMemo(() => {
    const map = new Map<string, { key: string; value: string; diffValues?: [string, string] }[]>();

    // Always include Overview / Configuration Comparison Group first (like ROG Phone 7 /spec screenshot)
    map.set("TỔNG QUAN & PHIÊN BẢN", [
      {
        key: "Phiên bản cấu hình",
        value: "Cấu hình Tiêu chuẩn (Nguyên bản hãng)",
        diffValues: ["Tiêu chuẩn (Mặc định)", "Nâng cấp Pro (+32GB RAM / +2TB SSD)"],
      },
      {
        key: "Giá bán lẻ đề xuất",
        value: formatVnd(safePrice),
        diffValues: [formatVnd(safePrice), formatVnd(safePrice + CONFIG_OPTIONS[1].extraPrice)],
      },
      {
        key: "Mã sản phẩm (SKU)",
        value: product.modelCode || cleanSlug.split("/").pop()?.toUpperCase() || "CHÍNH HÃNG",
      },
      {
        key: "Tình trạng kho",
        value: isOutOfStock ? "Tạm hết hàng" : isInStock ? `Còn hàng (${product.stockQuantity ?? 15} sẵn kho)` : "Đặt trước (Pre-Order)",
      },
      {
        key: "Bảo hành chính hãng",
        value: "24 tháng tiêu chuẩn tại TT Bảo hành ủy quyền",
        diffValues: ["24 tháng tiêu chuẩn", "36 tháng VIP ROG Care (+1 năm)"],
      },
    ]);

    if (product.specs && product.specs.length > 0) {
      for (const sp of product.specs) {
        const grp = (sp.group || "THÔNG SỐ KỸ THUẬT").toUpperCase();
        if (!map.has(grp)) map.set(grp, []);
        const keyLower = sp.key.toLowerCase();
        let diffPair: [string, string] | undefined;
        if (keyLower === "ram" || keyLower.includes("bộ nhớ ram")) {
          diffPair = [sp.value, `${sp.value} + Tùy chọn nâng cấp +32GB DDR5`];
        } else if (keyLower.includes("ổ cứng") || keyLower.includes("lưu trữ") || keyLower.includes("dung lượng")) {
          diffPair = [sp.value, `${sp.value} / Tùy chọn mở rộng +2TB SSD`];
        }
        map.get(grp)!.push({
          key: sp.key,
          value: sp.value,
          diffValues: diffPair,
        });
      }
    } else if (product.tagline) {
      map.set("CẤU HÌNH NỔI BẬT", [
        { key: "Thông số tóm tắt", value: product.tagline },
        { key: "Ưu đãi đi kèm", value: product.discountLabel || "Trả góp 0% · Giao hàng toàn quốc miễn phí" },
      ]);
    }

    return Array.from(map.entries()).map(([group, rows], idx) => ({
      id: `spec-sec-${idx}-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      group,
      rows,
    }));
  }, [product.specs, product.modelCode, product.stockQuantity, product.tagline, product.discountLabel, safePrice, cleanSlug, isInStock, isOutOfStock]);

  const variantCols = [
    {
      id: "std",
      title: `${product.name}`,
      subtitle: "Phiên bản Tiêu chuẩn",
      price: safePrice,
      img: images[0],
    },
    {
      id: "pro",
      title: `${product.name} (Pro Option)`,
      subtitle: "Nâng cấp +32GB RAM / Bảo hành VIP",
      price: safePrice + CONFIG_OPTIONS[1].extraPrice,
      img: images[1] || images[0],
    },
  ];

  const selectedCompareCount = Object.values(compareMap).filter(Boolean).length;

  return (
    <div className="rog-page" style={{ backgroundColor: isSpecPage ? "#ffffff" : "#0b0b10", color: isSpecPage ? "#181818" : "#fff", minHeight: "100vh" }}>
      <RogNavbar />

      {/* Top Sticky Subbar matching ROG official /spec header */}
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 45,
          background: "#0d0d12",
          borderBottom: "1px solid #242432",
          color: "#fff",
        }}
      >
        <div
          style={{
            maxWidth: "1360px",
            margin: "0 auto",
            padding: "0 20px",
            height: "54px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          <div style={{ fontWeight: 800, fontSize: "15px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "360px" }}>
            {product.name}
          </div>

          <nav style={{ display: "flex", alignItems: "center", gap: "20px", overflowX: "auto", fontSize: "13px" }}>
            <Link href={`/vn/${cleanSlug}`} style={{ color: !isSpecPage ? "#ff0036" : "#ccc", textDecoration: "none", whiteSpace: "nowrap", fontWeight: !isSpecPage ? 700 : 500, borderBottom: !isSpecPage ? "2px solid #ff0036" : "none", padding: "16px 0" }}>
              Tính năng
            </Link>
            <Link href={`/vn/${cleanSlug}/spec`} style={{ color: isSpecPage ? "#ff0036" : "#ccc", textDecoration: "none", whiteSpace: "nowrap", fontWeight: isSpecPage ? 700 : 500, borderBottom: isSpecPage ? "2px solid #ff0036" : "none", padding: "16px 0" }}>
              Thông số kỹ thuật
            </Link>
            <a href="#danh-gia" style={{ color: "#ccc", textDecoration: "none", whiteSpace: "nowrap" }}>
              Đánh giá ({reviews.length})
            </a>
            <a href="#thu-vien-anh" style={{ color: "#ccc", textDecoration: "none", whiteSpace: "nowrap" }}>
              Thư viện ({images.length})
            </a>
            <Link href="/vn/where-to-buy" style={{ color: "#ccc", textDecoration: "none", whiteSpace: "nowrap" }}>
              Nơi mua
            </Link>
            <Link href="/vn/support" style={{ color: "#ccc", textDecoration: "none", whiteSpace: "nowrap" }}>
              Hỗ trợ
            </Link>
          </nav>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", shrink: 0 } as React.CSSProperties}>
            <span style={{ color: "#ff335c", fontWeight: 900, fontSize: "14px", whiteSpace: "nowrap" }}>
              {formatVnd(safePrice)}
            </span>
            <button
              type="button"
              onClick={handleBuyNow}
              style={{
                background: "#ff0036",
                color: "#fff",
                border: "none",
                borderRadius: "3px",
                padding: "7px 14px",
                fontSize: "12px",
                fontWeight: 800,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              CHỌN CẤU HÌNH
            </button>
          </div>
        </div>
      </div>

      {isSpecPage ? (
        /* ================= OFFICIAL ROG WHITE VARIANT SPEC MATRIX (MATCHES SCREENSHOT) ================= */
        <main style={{ backgroundColor: "#ffffff", color: "#181818", paddingBottom: "40px" }}>
          {/* Breadcrumb */}
          <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "18px 20px 6px", fontSize: "12px", color: "#666" }}>
            <Link href="/vn" style={{ color: "#444", textDecoration: "none" }}>Trang chủ</Link>
            <span style={{ margin: "0 8px" }}>›</span>
            <Link href={`/vn/${product.categorySlug || "laptops"}-group/allmodels`} style={{ color: "#444", textDecoration: "none", textTransform: "capitalize" }}>
              {product.categorySlug || "Sản phẩm"}
            </Link>
            <span style={{ margin: "0 8px" }}>›</span>
            <Link href={`/vn/${cleanSlug}`} style={{ color: "#444", textDecoration: "none" }}>{product.name}</Link>
            <span style={{ margin: "0 8px" }}>›</span>
            <span style={{ color: "#ff0036", fontWeight: 700 }}>Thông số kỹ thuật & Cấu hình</span>
          </div>

          <div style={{ maxWidth: "1240px", margin: "0 auto", padding: "16px 20px 32px", display: "flex", gap: "24px", alignItems: "flex-start" }}>
            {/* Left Floating Diamond Navigation Rail (matches left sidebar in screenshot) */}
            <aside
              style={{
                position: "sticky",
                top: "86px",
                width: "36px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "12px",
                paddingTop: "12px",
                flexShrink: 0,
              }}
              aria-label="Mục thông số kỹ thuật"
            >
              <a
                href="#chon-cau-hinh"
                title="Chọn cấu hình & Mua ngay"
                style={{
                  color: "#ff0036",
                  textDecoration: "none",
                  fontSize: "16px",
                  fontWeight: 900,
                  borderBottom: "1px solid #d1d5db",
                  paddingBottom: "8px",
                  marginBottom: "2px",
                }}
              >
                ☰
              </a>
              {specSections.map((sec) => {
                const active = activeAnchor === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    title={sec.group}
                    onClick={() => {
                      setActiveAnchor(sec.id);
                      document.getElementById(sec.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    style={{
                      background: "transparent",
                      border: "none",
                      cursor: "pointer",
                      padding: "2px",
                      fontSize: "13px",
                      color: active ? "#ff0036" : "#9ca3af",
                      transform: active ? "scale(1.25)" : "scale(1)",
                      transition: "all 0.15s",
                    }}
                  >
                    {active ? "◆" : "◇"}
                  </button>
                );
              })}
            </aside>

            {/* Right Main Comparison & Specification Sheet */}
            <div style={{ flex: 1, minWidth: 0 }}>
              {/* Variant Product Columns Header (Exact Screenshot Style) */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                  gap: "32px",
                  maxWidth: "820px",
                  margin: "12px auto 28px",
                  textAlign: "left",
                }}
              >
                {variantCols.map((vc) => {
                  const checked = !!compareMap[vc.id];
                  return (
                    <div key={vc.id} style={{ display: "flex", flexDirection: "column" }}>
                      <div
                        style={{
                          height: "200px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          marginBottom: "18px",
                          background: "#fafafa",
                          borderRadius: "8px",
                          padding: "16px",
                          border: "1px solid #f0f0f0",
                        }}
                      >
                        <img
                          src={vc.img}
                          alt={vc.title}
                          style={{ maxHeight: "170px", maxWidth: "100%", objectFit: "contain" }}
                        />
                      </div>
                      <h1 style={{ fontSize: "19px", fontWeight: 800, margin: "0 0 4px", color: "#111827", lineHeight: 1.3 }}>
                        {vc.title}
                      </h1>
                      <div style={{ fontSize: "12.5px", color: "#6b7280", marginBottom: "8px" }}>
                        {vc.subtitle}
                      </div>
                      <div style={{ fontSize: "18px", fontWeight: 900, color: "#ff0036", marginBottom: "14px" }}>
                        {formatVnd(vc.price)}
                      </div>
                      <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "12px", fontWeight: 700, color: "#374151", cursor: "pointer", userSelect: "none" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => setCompareMap((prev) => ({ ...prev, [vc.id]: e.target.checked }))}
                          style={{ width: "16px", height: "16px", accentColor: "#ff0036" }}
                        />
                        SO SÁNH
                      </label>
                    </div>
                  );
                })}
              </div>

              {/* Highlight Differences Toggle Bar (Matches Screenshot Toggle) */}
              <div
                style={{
                  maxWidth: "820px",
                  margin: "0 auto 12px",
                  padding: "14px 0",
                  borderBottom: "1px solid #e5e7eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "12px",
                }}
              >
                <button
                  type="button"
                  onClick={() => setHighlightDiff((v) => !v)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "10px",
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "#1f2937",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      width: "46px",
                      height: "22px",
                      background: highlightDiff ? "#ff0036" : "#111827",
                      color: "#fff",
                      borderRadius: "2px",
                      padding: "2px",
                      fontSize: "9px",
                      fontWeight: 900,
                      justifyContent: highlightDiff ? "flex-end" : "flex-start",
                      transition: "all 0.2s",
                    }}
                  >
                    <span
                      style={{
                        background: "#fff",
                        color: "#111",
                        padding: "1px 4px",
                        borderRadius: "1px",
                        lineHeight: 1.2,
                      }}
                    >
                      {highlightDiff ? "ON" : "OFF"}
                    </span>
                  </span>
                  <span>Làm nổi bật sự khác biệt</span>
                </button>

                <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                  {selectedCompareCount > 0 && (
                    <Link
                      href={`/vn/compare?m1=${encodeURIComponent(product.name)}`}
                      style={{
                        background: "#111827",
                        color: "#fff",
                        padding: "6px 12px",
                        borderRadius: "4px",
                        fontSize: "12px",
                        fontWeight: 700,
                        textDecoration: "none",
                      }}
                    >
                      ⚖️ So sánh chi tiết ({selectedCompareCount})
                    </Link>
                  )}
                  <a
                    href="#chon-cau-hinh"
                    style={{
                      background: "#ff0036",
                      color: "#fff",
                      padding: "7px 14px",
                      borderRadius: "4px",
                      fontSize: "12px",
                      fontWeight: 800,
                      textDecoration: "none",
                    }}
                  >
                    ⚙ Chọn Option & Mua ngay ↓
                  </a>
                </div>
              </div>

              {/* Full Grouped Specifications Table (All 20-45 Real Specs) */}
              <div style={{ maxWidth: "820px", margin: "0 auto" }}>
                {specSections.map((sec) => (
                  <section
                    key={sec.id}
                    id={sec.id}
                    style={{
                      padding: "28px 0 18px",
                      borderBottom: "1px solid #d1d5db",
                      scrollMarginTop: "70px",
                    }}
                  >
                    <h2
                      style={{
                        fontSize: "18px",
                        fontWeight: 600,
                        letterSpacing: "0.5px",
                        color: "#111827",
                        margin: "0 0 18px",
                        textTransform: "uppercase",
                      }}
                    >
                      {sec.group}
                    </h2>

                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      {sec.rows.map((row, rIdx) => {
                        const isDiff = Boolean(row.diffValues && row.diffValues[0] !== row.diffValues[1]);
                        const vLeft = row.diffValues ? row.diffValues[0] : row.value;
                        const vRight = row.diffValues ? row.diffValues[1] : row.value;
                        const highlighted = highlightDiff && isDiff;
                        return (
                          <div
                            key={`${row.key}-${rIdx}`}
                            style={{
                              padding: highlighted ? "10px 12px" : "6px 0",
                              borderRadius: highlighted ? "6px" : "0",
                              backgroundColor: highlighted ? "#fff1f2" : "transparent",
                              borderLeft: highlighted ? "3px solid #ff0036" : "none",
                            }}
                          >
                            <div style={{ fontSize: "12px", fontWeight: 700, color: highlighted ? "#be123c" : "#6b7280", marginBottom: "6px" }}>
                              {row.key}
                            </div>
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                gap: "32px",
                                fontSize: "14px",
                                lineHeight: 1.55,
                                color: highlighted ? "#9f1239" : "#1f2937",
                                fontWeight: highlighted ? 700 : 400,
                              }}
                            >
                              <div>{vLeft}</div>
                              <div>{vRight}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </div>

          {/* Inline Full-Page Configurator Section (#chon-cau-hinh) */}
          <div style={{ background: "#0b0b10", padding: "24px 0 40px", marginTop: "16px" }}>
            <RogInlineConfigurator
              product={{
                slug: cleanSlug,
                name: product.name,
                image: product.thumbnailUrl || product.keyVisualUrl || "",
                price: safePrice,
                oldPrice: product.oldPrice,
                discountLabel: product.discountLabel,
                href: `/vn/${cleanSlug}`,
                modelCode: product.modelCode,
                inStock: !isOutOfStock,
                stockQuantity: product.stockQuantity,
                tagline: product.tagline,
                specs: product.specs,
              }}
              overviewHref={`/vn/${cleanSlug}`}
            />

            {/* Product Gallery */}
            {images.length > 0 && (
              <section id="thu-vien-anh" style={{ maxWidth: "1280px", margin: "0 auto", padding: "20px 20px 36px", color: "#fff" }}>
                <h2 style={{ fontSize: "20px", fontWeight: 900, marginBottom: "18px", display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ color: "#ff0036" }}>{"//"}</span> THƯ VIỆN HÌNH ẢNH SẢN PHẨM
                </h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "14px" }}>
                  {images.map((im, idx) => (
                    <div key={`${im}-${idx}`} style={{ background: "#14141e", border: "1px solid #262638", borderRadius: "8px", padding: "12px", display: "flex", alignItems: "center", justifyContent: "center", height: "170px" }}>
                      <img src={im} alt={`${product.name} ${idx + 1}`} style={{ maxHeight: "145px", maxWidth: "100%", objectFit: "contain" }} />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Reviews Section */}
            <section id="danh-gia" style={{ maxWidth: "1280px", margin: "0 auto", padding: "24px 20px 20px", color: "#fff", borderTop: "1px solid #232334" }}>
              <div style={{ marginBottom: "24px" }}>
                <h2 style={{ fontSize: "22px", fontWeight: 900, margin: "0 0 6px" }}>
                  <span style={{ color: "#ff0036" }}>{"//"}</span> ĐÁNH GIÁ TỪ KHÁCH HÀNG
                </h2>
                <p style={{ color: "#9ca3af", fontSize: "13px", margin: 0 }}>
                  {reviews.length > 0 ? `${reviews.length} nhận xét đã được kiểm duyệt` : "Chưa có đánh giá nào cho sản phẩm này"}
                </p>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "24px" }}>
                <div>
                  {reviewsLoading ? (
                    <p style={{ color: "#888" }}>Đang tải đánh giá…</p>
                  ) : reviews.length === 0 ? (
                    <div style={{ background: "#13131c", border: "1px solid #232334", borderRadius: "8px", padding: "24px", color: "#888" }}>
                      Hãy là người đầu tiên nhận xét về {product.name}!
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {reviews.map((rev) => (
                        <div key={rev.id} style={{ background: "#13131c", border: "1px solid #232334", borderRadius: "8px", padding: "16px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                            <strong>{rev.authorName || "Khách hàng ROG"}</strong>
                            <span style={{ color: "#eab308" }}>{"★".repeat(Math.max(1, Math.min(5, rev.rating)))}</span>
                          </div>
                          <p style={{ color: "#ccc", fontSize: "13px", margin: 0 }}>{rev.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div style={{ background: "#13131c", border: "1px solid #232334", borderRadius: "8px", padding: "20px" }}>
                  <h3 style={{ fontSize: "15px", fontWeight: 800, margin: "0 0 12px" }}>Viết nhận xét của bạn</h3>
                  {reviewSuccessMsg ? (
                    <div style={{ color: "#4ade80", fontSize: "13px" }}>✓ {reviewSuccessMsg}</div>
                  ) : (
                    <form onSubmit={handleSubmitReview} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      <input type="text" value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} placeholder="Tên của bạn" style={{ background: "#0b0b10", border: "1px solid #333", color: "#fff", padding: "8px 12px", borderRadius: "4px", fontSize: "13px" }} />
                      <select value={reviewRating} onChange={(e) => setReviewRating(Number(e.target.value))} style={{ background: "#0b0b10", border: "1px solid #333", color: "#eab308", padding: "8px 12px", borderRadius: "4px", fontSize: "13px" }}>
                        <option value={5}>★★★★★ (5 sao)</option>
                        <option value={4}>★★★★☆ (4 sao)</option>
                        <option value={3}>★★★☆☆ (3 sao)</option>
                        <option value={2}>★★☆☆☆ (2 sao)</option>
                        <option value={1}>★☆☆☆☆ (1 sao)</option>
                      </select>
                      <textarea value={reviewContent} onChange={(e) => setReviewContent(e.target.value)} required rows={3} placeholder="Chia sẻ cảm nhận..." style={{ background: "#0b0b10", border: "1px solid #333", color: "#fff", padding: "8px 12px", borderRadius: "4px", fontSize: "13px" }} />
                      <button type="submit" disabled={submittingReview} style={{ background: "#ff0036", color: "#fff", border: "none", padding: "10px 18px", fontWeight: 800, borderRadius: "4px", cursor: "pointer" }}>
                        {submittingReview ? "Đang gửi..." : "Gửi đánh giá"}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </section>
          </div>
        </main>
      ) : (
        /* ================= OVERVIEW VIEW FOR DB / CUSTOM PRODUCTS ================= */
        <main style={{ maxWidth: "1280px", margin: "0 auto", padding: "36px 24px 80px" }}>
          {/* Breadcrumb */}
          <div style={{ fontSize: "13px", color: "#888", marginBottom: "24px" }}>
            <Link href="/vn" style={{ color: "#aaa", textDecoration: "none" }}>Trang chủ</Link>
            <span style={{ margin: "0 8px" }}>›</span>
            <Link href={`/vn/${product.categorySlug || "laptops"}-group/allmodels`} style={{ color: "#ff0036", textTransform: "capitalize", textDecoration: "none" }}>
              {product.categorySlug || "Sản phẩm"}
            </Link>
            <span style={{ margin: "0 8px" }}>›</span>
            <span style={{ color: "#eee" }}>{product.name}</span>
          </div>

          {/* Product Hero Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "48px", marginBottom: "48px" }}>
            <div>
              <div style={{
                background: "radial-gradient(circle at center, #1e1e2d 0%, #0d0d14 100%)",
                border: "1px solid #232334",
                borderRadius: "8px",
                padding: "32px",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                minHeight: "380px",
                marginBottom: "16px",
              }}>
                <img src={selectedImg} alt={product.name} style={{ maxWidth: "100%", maxHeight: "360px", objectFit: "contain" }} />
              </div>

              {images.length > 1 && (
                <div id="thu-vien-anh" style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "8px" }}>
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedImg(img)}
                      style={{
                        border: selectedImg === img ? "2px solid #ff0036" : "1px solid #232334",
                        background: "#13131c",
                        borderRadius: "6px",
                        padding: "4px",
                        cursor: "pointer",
                        width: "72px",
                        height: "54px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <img src={img} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "12px", flexWrap: "wrap" }}>
                <span style={{ background: "#ff0036", color: "#fff", fontSize: "11px", fontWeight: 800, padding: "2px 8px", borderRadius: "3px" }}>
                  ROG OFFICIAL
                </span>
                {product.modelCode && (
                  <span style={{ color: "#888", fontSize: "12px", fontFamily: "monospace" }}>
                    MÃ: {product.modelCode}
                  </span>
                )}
              </div>

              <h1 style={{ fontSize: "30px", fontWeight: 900, lineHeight: 1.2, margin: "0 0 14px" }}>
                {product.name}
              </h1>

              {product.tagline && (
                <p style={{ color: "#aaa", fontSize: "15px", lineHeight: 1.6, margin: "0 0 22px" }}>
                  {product.tagline}
                </p>
              )}

              <div style={{ background: "#14141e", border: "1px solid #232334", borderRadius: "8px", padding: "20px", marginBottom: "24px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "16px", flexWrap: "wrap", marginBottom: "8px" }}>
                  <span style={{ fontSize: "28px", fontWeight: 900, color: "#ff0036" }}>
                    {product.price > 0 ? formatVnd(product.price) : "Liên hệ báo giá"}
                  </span>
                  {product.oldPrice && product.oldPrice > product.price && (
                    <span style={{ fontSize: "16px", color: "#777", textDecoration: "line-through" }}>
                      {formatVnd(product.oldPrice)}
                    </span>
                  )}
                  {product.discountLabel && (
                    <span style={{ background: "#3d131b", color: "#ff4466", border: "1px solid #ff0036", fontSize: "12px", fontWeight: 700, padding: "3px 8px", borderRadius: "4px" }}>
                      {product.discountLabel}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: "13px", color: "#888" }}>
                  Tình trạng:{" "}
                  {isInStock ? (
                    <span style={{ color: "#22c55e", fontWeight: 700 }}>
                      ● Còn hàng tại kho{typeof product.stockQuantity === "number" ? ` (${product.stockQuantity} SP)` : ""}
                    </span>
                  ) : isOutOfStock ? (
                    <span style={{ color: "#ef4444", fontWeight: 700 }}>● Tạm hết hàng</span>
                  ) : (
                    <span style={{ color: "#f59e0b", fontWeight: 700 }}>● Đặt trước (Pre-Order)</span>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "18px" }}>
                <button
                  type="button"
                  onClick={handleAddToCart}
                  style={{
                    background: "transparent",
                    color: "#ff0036",
                    border: "2px solid #ff0036",
                    borderRadius: "4px",
                    padding: "13px 22px",
                    fontSize: "13px",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  🛒 THÊM VÀO GIỎ
                </button>

                <Link
                  href={`/vn/${cleanSlug}/spec#chon-cau-hinh`}
                  style={{
                    background: "#ff0036",
                    color: "#fff",
                    border: "none",
                    borderRadius: "4px",
                    padding: "13px 24px",
                    fontSize: "13px",
                    fontWeight: 800,
                    textDecoration: "none",
                    boxShadow: "0 4px 14px rgba(255, 0, 54, 0.4)",
                  }}
                >
                  ⚙ XEM THÔNG SỐ & CHỌN CẤU HÌNH ➔
                </Link>
              </div>

              {addedNotice && (
                <div style={{ background: "rgba(34, 197, 94, 0.15)", border: "1px solid #22c55e", color: "#4ade80", padding: "10px 16px", borderRadius: "6px", fontSize: "13px" }}>
                  ✓ Đã thêm <strong>{product.name}</strong> vào giỏ hàng thành công!
                </div>
              )}
            </div>
          </div>

          <RogInlineConfigurator
            product={{
              slug: cleanSlug,
              name: product.name,
              image: product.thumbnailUrl || product.keyVisualUrl || "",
              price: safePrice,
              oldPrice: product.oldPrice,
              discountLabel: product.discountLabel,
              href: `/vn/${cleanSlug}`,
              modelCode: product.modelCode,
              inStock: !isOutOfStock,
              stockQuantity: product.stockQuantity,
              tagline: product.tagline,
              specs: product.specs,
            }}
            showQuickLinks={false}
          />
        </main>
      )}

      <RogFooter />
      <RogChatWidget variant="greeting" />
    </div>
  );
}
