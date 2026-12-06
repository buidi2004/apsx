"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState } from "react";
import { RogApi } from "@/lib/api-client";
import "./RogFooter.css";

const FOOTER_LINKS = [
  { label: "GIỚI THIỆU VỀ ROG", href: "/vn/about-rog" },
  { label: "HỖ TRỢ", href: "/vn/support" },
  { label: "SO SÁNH", href: "/vn/compare" },
  { label: "TRANG CHỦ", href: "/" },
  { label: "PRODUCT GUIDE", href: "/vn/downloads" },
  { label: "NEWSROOM", href: "/vn/articles" },
];

const LEGAL_LINKS = [
  { label: "QUI CHẾ PHÁP LÝ", href: "/vn/terms-of-notice/privacy-policy" },
  { label: "THÔNG TIN HỢP PHÁP", href: "/vn/terms-of-notice/official-site" },
];

const DEFAULT_COMPANY = {
  name: "Công Ty TNHH Công Nghệ Asus (Việt Nam)",
  address: "Địa chỉ: 285 Cách Mạng Tháng Tám, Phường 12, Quận 10, Thành phố Hồ Chí Minh, Việt Nam",
  businessRegistration:
    "Giấy chứng nhận đăng ký doanh nghiệp số 0304965680 do Sở Kế hoạch và Đầu tư và Thành phố Hồ Chí Minh cấp ngày 03/05/2007.",
  phone: "Điện thoại: 1800 65 88",
  ecommerceLicense:
    "Giấy phép kinh doanh hoạt động mua bán hàng hóa và các hoạt động liên quan trực tiếp đến mua bán hàng hóa, số 0304965680/KD-0321, do Sở Công thương TP. Hồ Chí Minh cấp lần đầu ngày 24/01/2019.",
};

const DEFAULT_BADGE = {
  url: "http://online.gov.vn/Home/WebDetails/115530",
  image: "/sites/rog-asus/img/misc/da-thong-bao-badge.png",
  alt: "Đã thông báo Bộ Công Thương",
};

const DEFAULT_NEWSLETTER = {
  label: "NHẬN CÁC ƯU ĐÃI MỚI NHẤT VÀ NHIỀU HƠN NỮA",
  placeholder: "Nhập địa chỉ email",
  button: "ĐĂNG KÝ",
};

function SocialIcons({ custom }: { custom?: Array<{ label: string; href: string }> | null }) {
  const fb = custom?.find((s) => s.label.toLowerCase().includes("face"))?.href || "https://www.facebook.com/vn.asus.rog";
  const tiktok = custom?.find((s) => s.label.toLowerCase().includes("tik"))?.href || "https://www.tiktok.com/@asusrogvn";
  const yt = custom?.find((s) => s.label.toLowerCase().includes("you"))?.href || "https://www.youtube.com/@asusrogvietnam?sub_confirmation=1";
  const insta = custom?.find((s) => s.label.toLowerCase().includes("insta"))?.href || "https://www.instagram.com/asusrogvietnam/";
  const x = custom?.find((s) => s.label.toLowerCase().includes("x") || s.label.toLowerCase().includes("twit"))?.href || "https://twitter.com/ASUS_ROG";

  return (
    <div className="rog-ft-social">
      {/* Facebook */}
      <a href={fb} target="_blank" rel="noreferrer" aria-label="Facebook">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 21v-7.4h2.5l.4-2.9h-2.9V8.8c0-.84.23-1.41 1.44-1.41h1.54V4.8c-.27-.04-1.18-.11-2.24-.11-2.22 0-3.74 1.35-3.74 3.84v2.14H8v2.9h2.46V21h3.04z" /></svg>
      </a>
      {/* TikTok */}
      <a href={tiktok} target="_blank" rel="noreferrer" aria-label="TikTok">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 3c.36 1.98 1.7 3.38 3.9 3.55v2.86c-1.43.14-2.8-.3-3.9-1.08v5.72c0 4.1-3.17 6.19-6.03 5.7-2.37-.4-4.32-2.35-4.32-4.92 0-2.9 2.4-5.02 5.4-4.68v2.96c-.36-.09-.72-.13-1.09-.1-1.29.1-2.24 1.1-2.15 2.35.09 1.2 1.15 2.12 2.4 2.06 1.23-.06 2.09-1 2.09-2.3V3h3.7z" /></svg>
      </a>
      {/* YouTube */}
      <a href={yt} target="_blank" rel="noreferrer" aria-label="YouTube">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.6 7.2a2.5 2.5 0 00-1.76-1.77C18.28 5 12 5 12 5s-6.28 0-7.84.43A2.5 2.5 0 002.4 7.2 26.2 26.2 0 002 12c0 1.62.13 3.23.4 4.8a2.5 2.5 0 001.76 1.77C5.72 19 12 19 12 19s6.28 0 7.84-.43a2.5 2.5 0 001.76-1.77c.27-1.57.4-3.18.4-4.8s-.13-3.23-.4-4.8zM10 15.2V8.8L15.2 12 10 15.2z" /></svg>
      </a>
      {/* Instagram */}
      <a href={insta} target="_blank" rel="noreferrer" aria-label="Instagram">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" /></svg>
      </a>
      {/* X */}
      <a href={x} target="_blank" rel="noreferrer" aria-label="X">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.3L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.5 3zm-1.1 16.1h1.7L7.5 4.8H5.7l10.7 14.3z" /></svg>
      </a>
    </div>
  );
}

/* Footer brand lotus emblem replacing legacy ROG eye watermark */
function FooterBrandEmblem({ className }: { className?: string }) {
  return (
    <img
      src="/sites/rog-asus/img/dong-thap-divo-footer-logo.jpg"
      alt="Đồng Tháp DIVO Logo"
      className={className}
      draggable={false}
    />
  );
}

export default function RogFooter() {
  const [footerLinks, setFooterLinks] = useState(FOOTER_LINKS);
  const [legalLinks, setLegalLinks] = useState(LEGAL_LINKS);
  const [company, setCompany] = useState(DEFAULT_COMPANY);
  const [badge, setBadge] = useState(DEFAULT_BADGE);
  const [newsletter, setNewsletter] = useState(DEFAULT_NEWSLETTER);
  const [region, setRegion] = useState("Vietnam/Việt Nam");
  const [copyright, setCopyright] = useState("©ASUSTEK COMPUTER INC. ALL RIGHTS RESERVED.");
  const [socialLinks, setSocialLinks] = useState<Array<{ label: string; href: string }> | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState("");

  useEffect(() => {
    RogApi.getSiteConfig().then((cfg) => {
      if (cfg?.footer?.links) {
        setFooterLinks(
          cfg.footer.links.map((l) => ({
            label: l.label,
            href: l.href.startsWith("https://rog.asus.com")
              ? l.href.replace("https://rog.asus.com", "")
              : l.href,
          }))
        );
      }
      if (cfg?.footer?.legalLinks) {
        setLegalLinks(
          cfg.footer.legalLinks.map((l) => ({
            label: l.label,
            href: l.href.startsWith("https://rog.asus.com")
              ? l.href.replace("https://rog.asus.com", "")
              : l.href,
          }))
        );
      }
      if (cfg?.footer?.company) {
        setCompany({
          name: cfg.footer.company.name ?? "",
          address: cfg.footer.company.address ?? "",
          businessRegistration: cfg.footer.company.businessRegistration ?? "",
          phone: cfg.footer.company.phone ?? "",
          ecommerceLicense: cfg.footer.company.ecommerceLicense ?? "",
        });
      }
      if (cfg?.footer?.badge) {
        setBadge({
          url: cfg.footer.badge.url || DEFAULT_BADGE.url,
          image: cfg.footer.badge.image ?? "",
          alt: cfg.footer.badge.alt ?? "",
        });
      }
      if (cfg?.footer?.newsletter) {
        setNewsletter({
          label: cfg.footer.newsletter.label || DEFAULT_NEWSLETTER.label,
          placeholder: cfg.footer.newsletter.placeholder || DEFAULT_NEWSLETTER.placeholder,
          button: cfg.footer.newsletter.button || DEFAULT_NEWSLETTER.button,
        });
      }
      if (cfg?.footer?.region !== undefined) {
        setRegion(cfg.footer.region);
      }
      if (cfg?.footer?.copyright !== undefined) {
        setCopyright(cfg.footer.copyright);
      }
      if (Array.isArray(cfg?.footer?.social)) {
        setSocialLinks(cfg.footer.social);
      }
    }).catch(() => {});
  }, []);

  const handleNewsletterSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNewsletterStatus("Đang đăng ký...");
    try {
      const subscribed = await RogApi.subscribeNewsletter(newsletterEmail);
      setNewsletterStatus(subscribed ? "Đăng ký thành công." : "Không thể đăng ký lúc này.");
      if (subscribed) setNewsletterEmail("");
    } catch {
      setNewsletterStatus("Không thể đăng ký lúc này.");
    }
  };

  return (
    <footer className="rog-ft" id="rogFooter">
      <div className="rog-ft-inner">
        <div className="rog-ft-newsletter">
          <p className="rog-ft-newsletter-label">
            {newsletter.label}
          </p>
          <form className="rog-ft-newsletter-form" onSubmit={handleNewsletterSubmit}>
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(event) => setNewsletterEmail(event.target.value)}
              placeholder={newsletter.placeholder}
              aria-label={newsletter.placeholder}
            />
            <button type="submit">{newsletter.button}</button>
          </form>
          {newsletterStatus && <p role="status">{newsletterStatus}</p>}
        </div>

        <div className="rog-ft-links-row">
          <nav className="rog-ft-links">
            {footerLinks.map((l) =>
              l.href.startsWith("/") ? (
                <Link key={l.label} href={l.href}>
                  {l.label}
                </Link>
              ) : (
                <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
              )
            )}
          </nav>
          <SocialIcons custom={socialLinks} />
        </div>

        <div className="rog-ft-company">
          <p>{company.name}</p>
          <p>{company.address.startsWith("Địa chỉ:") ? company.address : `Địa chỉ: ${company.address}`}</p>
          <p>{company.businessRegistration}</p>
          <p>{company.phone.startsWith("Điện thoại:") ? company.phone : `Điện thoại: ${company.phone}`}</p>
          <p>{company.ecommerceLicense}</p>
          {badge.image ? (
            <a
              href={badge.url}
              target="_blank"
              rel="noreferrer"
            >
              <img
                className="rog-ft-badge"
                src={badge.image}
                alt={badge.alt}
              />
            </a>
          ) : null}
        </div>

        <div className="rog-ft-watermark-wrap">
          <FooterBrandEmblem className="rog-ft-watermark" />
        </div>

        <div className="rog-ft-divider" />

        <div className="rog-ft-bottom">
          <span className="rog-ft-region">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="16" height="16" aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
            </svg>
            {region}
          </span>
          <div className="rog-ft-legal">
            {legalLinks.map((l) =>
              l.href.startsWith("/") ? (
                <Link key={l.label} href={l.href}>
                  {l.label}
                </Link>
              ) : (
                <a key={l.label} href={l.href} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
              )
            )}
            <span className="rog-ft-copyright">
              {copyright}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
