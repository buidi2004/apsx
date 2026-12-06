"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RogApi } from "@/lib/api-client";
import { buildSpecConfigHref } from "../RogPurchaseBar";
import "./phone7-style.css";
import { PHONE7_FEATURES_HTML } from "./phone7-html";
import { initPhone7Runtime } from "./phone7-runtime";

export default function RogPhone7Overview({
  productName = "ROG Phone 7",
  price = "24.990.000 ₫",
  basePath = "/vn/phones/rog-phone-7",
}: {
  productName?: string;
  price?: string;
  basePath?: string;
}) {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [currentPrice, setCurrentPrice] = useState(price);

  useEffect(() => {
    RogApi.getBatchPricing(["phones/rog-phone-7"]).then((res) => {
      if (res && res.length > 0 && res[0].formattedPrice) {
        setCurrentPrice(res[0].formattedPrice);
      }
    }).catch(() => {});

    let cleanup: (() => void) | undefined;
    initPhone7Runtime().then((c) => {
      cleanup = c;
    });

    const awardsEl = document.getElementById("awardClone") || document.querySelector(".awardClone");
    if (awardsEl && !document.getElementById("awards")) {
      awardsEl.id = "awards";
    }

    // Intercept .btn__youtube or play button in section 2 to open responsive high-def modal
    const videoBtns = document.querySelectorAll<HTMLElement>(
      "#section__2 .btn__youtube, #section__2 .video__play__btn"
    );
    const handleVideoClick = (e: MouseEvent) => {
      e.preventDefault();
      setVideoModalOpen(true);
    };
    videoBtns.forEach((btn) => btn.addEventListener("click", handleVideoClick));

    return () => {
      if (cleanup) cleanup();
      videoBtns.forEach((btn) => btn.removeEventListener("click", handleVideoClick));
    };
  }, []);

  return (
    <article className="rog-phone7-container">
      {/* 1:1 Breadcrumbs */}
      <div className="rog-phone7-crumb-wrap">
        <nav className="rog-phone7-crumb" aria-label="Breadcrumb">
          <Link href="/">Trang chủ</Link>
          <span className="sep">›</span>
          <Link href="/vn/phones-group/">Điện thoại</Link>
          <span className="sep">›</span>
          <Link href="/vn/phones-group/allmodels">ROG Phone Series</Link>
          <span className="sep">›</span>
          <span className="current">{productName}</span>
        </nav>
      </div>

      {/* 1:1 Sticky Subbar */}
      <div
        id="productTabBarContainer"
        className="rog-phone7-subbar productTabBarContainer ProductTabBar__productTabBarContainer__O9P3C"
        style={{ position: "sticky", top: 50, zIndex: 999, fontSize: "16px", lineHeight: "18.4px" }}
      >
        <div className="rog-phone7-subbar-inner">
          <div className="rog-phone7-subbar-left">
            <img
              src="/sites/rog-asus/img/detail/rog-phone-7-thumb.webp"
              alt={productName}
              className="rog-phone7-subbar-thumb"
            />
            <div className="rog-phone7-subbar-title">{productName}</div>
          </div>

          <nav className="rog-phone7-subbar-tabs" aria-label="Tabs sản phẩm">
            <Link href={basePath} className="rog-phone7-tab-link is-active">
              Tính năng
            </Link>
            <Link href={`${basePath}/spec`} className="rog-phone7-tab-link">
              Thông số kỹ thuật
            </Link>
            <Link href={`${basePath}/award`} className="rog-phone7-tab-link">
              Giải thưởng
            </Link>
            <Link
              href={`${basePath}/gallery`}
              className="rog-phone7-tab-link"
            >
              Thư viện
            </Link>
            <Link href={`${basePath}/wtb`} className="rog-phone7-tab-link">
              Nơi mua
            </Link>
            <Link href={`${basePath}/helpdesk`} className="rog-phone7-tab-link">
              Hỗ trợ
            </Link>
          </nav>

          <div className="rog-phone7-subbar-actions">
            <div className="rog-phone7-price-wrap">
              <span className="rog-phone7-price-label">Giá trên ASUS estore</span>
              <span className="rog-phone7-price">{currentPrice}</span>
            </div>
            <button
              type="button"
              onClick={() => router.push(buildSpecConfigHref(basePath))}
              className="rog-phone7-buy-btn"
            >
              LỰA CHỌN
            </button>
            <button
              type="button"
              aria-label="Toggle mobile menu"
              className="rog-pd-subbar-burger"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              <span>{mobileMenuOpen ? "ĐÓNG" : "MENU"}</span>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ transform: mobileMenuOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s ease" }}>
                <path d="M1 4l5 6 5-6H1z" fill="#fff" />
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile dropdown drawer */}
        {mobileMenuOpen && (
          <div className="rog-pd-subbar-mobile-menu">
            <Link
              href={basePath}
              className="rog-pd-subbar-mobile-link is-active"
              onClick={() => setMobileMenuOpen(false)}
            >
              Tính năng
            </Link>
            <Link
              href={`${basePath}/spec`}
              className="rog-pd-subbar-mobile-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Thông số kỹ thuật
            </Link>
            <Link
              href={`${basePath}/award`}
              className="rog-pd-subbar-mobile-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Giải thưởng
            </Link>
            <Link
              href={`${basePath}/gallery`}
              className="rog-pd-subbar-mobile-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Thư viện
            </Link>
            <Link
              href={`${basePath}/wtb`}
              className="rog-pd-subbar-mobile-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Nơi mua
            </Link>
            <Link
              href={`${basePath}/helpdesk`}
              className="rog-pd-subbar-mobile-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Hỗ trợ
            </Link>
          </div>
        )}
      </div>

      {/* Complete 28 Sections Sourced from live ASUS ROG */}
      <div
        className="rog-phone7-features-wrapper"
        dangerouslySetInnerHTML={{ __html: PHONE7_FEATURES_HTML }}
        suppressHydrationWarning
      />

      {/* YouTube High-Def Video Modal */}
      {videoModalOpen && (
        <div
          className="rog-phone7-video-modal"
          role="dialog"
          aria-modal="true"
          onClick={() => setVideoModalOpen(false)}
        >
          <div
            className="rog-phone7-video-wrapper"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="rog-phone7-video-close"
              onClick={() => setVideoModalOpen(false)}
              aria-label="Đóng video"
            >
              ✕
            </button>
            <iframe
              src="https://www.youtube.com/embed/OP2j6W8R-eY?autoplay=1&rel=0&modestbranding=1"
              title="ROG Phone 7 Official Product Video"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </article>
  );
}

