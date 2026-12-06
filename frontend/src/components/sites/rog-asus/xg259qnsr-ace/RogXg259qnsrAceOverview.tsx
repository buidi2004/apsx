"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RogApi } from "@/lib/api-client";
import RogProductAwards from "@/components/sites/rog-asus/universal/RogProductAwards";
import { buildSpecConfigHref } from "../RogPurchaseBar";
import "./xg259-style.css";
import { XG259_FEATURES_HTML } from "./xg259-html";
import { initXg259Runtime } from "./xg259-runtime";

export default function RogXg259qnsrAceOverview({
  productName = "ROG Strix XG259QNSR Ace",
  price = "14.990.000 ₫",
  basePath = "/vn/monitors/23-to-24-5-inches/rog-strix-xg259qnsr-ace",
}: {
  productName?: string;
  price?: string;
  basePath?: string;
}) {
  const router = useRouter();
  const [currentPrice, setCurrentPrice] = useState(price);

  useEffect(() => {
    RogApi.getBatchPricing(["monitors/23-to-24-5-inches/rog-strix-xg259qnsr-ace"]).then((res) => {
      if (res && res.length > 0 && res[0].formattedPrice) {
        setCurrentPrice(res[0].formattedPrice);
      }
    }).catch(() => {});

    let cleanup: (() => void) | undefined;
    initXg259Runtime().then((c) => {
      cleanup = c;
    });

    return () => {
      if (cleanup) cleanup();
    };
  }, []);

  return (
    <article className="rog-xg259-container">
      {/* 1:1 Breadcrumbs */}
      <div className="rog-xg259-crumb-wrap">
        <nav className="rog-xg259-crumb" aria-label="Breadcrumb">
          <Link href="/">Trang chủ</Link>
          <span className="sep">›</span>
          <Link href="/vn/monitors-group/">Gaming Màn hình</Link>
          <span className="sep">›</span>
          <Link href="/vn/monitors/23-to-24-5-inches-group/">23 đến 24.5 Inches</Link>
          <span className="sep">›</span>
          <span className="current">{productName}</span>
        </nav>
      </div>

      {/* 1:1 Sticky Subbar */}
      <div
        id="productTabBarContainer"
        className="rog-xg259-subbar productTabBarContainer ProductTabBar__productTabBarContainer__O9P3C"
        style={{ position: "sticky", top: 50, zIndex: 999, fontSize: "16px", lineHeight: "18.4px" }}
      >
        <div className="rog-xg259-subbar-inner">
          <div className="rog-xg259-subbar-left">
            <img
              src="https://dlcdnwebimgs.asus.com/gain/B276CBB3-24EB-4015-B005-87C455818976/w717/h525/fwebp"
              alt={productName}
              className="rog-xg259-subbar-thumb"
            />
            <span className="rog-xg259-subbar-title">{productName}</span>
          </div>

          <div className="rog-xg259-subbar-center">
            <Link href={basePath} className="rog-xg259-tab active">
              Tính năng
            </Link>
            <Link href={`${basePath}/spec`} className="rog-xg259-tab">
              Thông số kỹ thuật
            </Link>
            <Link href={`${basePath}/award`} className="rog-xg259-tab">
              Giải thưởng
            </Link>
            <Link href={`${basePath}/gallery`} className="rog-xg259-tab">
              Thư viện
            </Link>
            <Link href={`${basePath}/wtb`} className="rog-xg259-tab">
              Nơi mua
            </Link>
            <Link href={`${basePath}/helpdesk`} className="rog-xg259-tab">
              Hỗ trợ
            </Link>
          </div>

          <div className="rog-xg259-subbar-right">
            <span className="rog-xg259-subbar-price">{currentPrice}</span>
            <button
              type="button"
              className="rog-xg259-buy-btn"
              onClick={() => router.push(buildSpecConfigHref(basePath))}
            >
              LỰA CHỌN
            </button>
          </div>
        </div>
      </div>

      {/* 1:1 Extracted Features Content (Banner, 8 Sections, FAQ, Recommended) */}
      <div
        className="rog-xg259-content-root"
        dangerouslySetInnerHTML={{ __html: XG259_FEATURES_HTML }}
      />

      {/* Official Awards & Media Reviews */}
      <RogProductAwards productName={productName} />
    </article>
  );
}

