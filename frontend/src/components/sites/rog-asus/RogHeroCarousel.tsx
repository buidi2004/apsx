"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { RogApi } from "@/lib/api-client";
import "./RogHeroCarousel.css";

type HeroSlide = {
  desktop: string;
  mobile: string;
  alt: string;
  href: string;
};

const HERO_FALLBACK_IMG = "/sites/rog-asus/img/hero/strix-scar-18.webp";

const SLIDES: HeroSlide[] = [
  {
    desktop: "/sites/rog-asus/img/hero/control-resonant.webp",
    mobile: "/sites/rog-asus/img/hero/control-resonant.webp",
    alt: "SỞ HỮU ROG & TUF GAMING RTX 50 SERIES – NHẬN NGAY TỰA GAME CONTROL RESONANT",
    href: "/vn/events",
  },
  {
    desktop: "/sites/rog-asus/img/hero/gamescom.webp",
    mobile: "/sites/rog-asus/img/hero/gamescom.webp",
    alt: "ROG GAMESCOM",
    href: "https://rog.asus.com/microsite/gamescom/",
  },
  {
    desktop: "/sites/rog-asus/img/hero/google-ai.webp",
    mobile: "/sites/rog-asus/img/hero/google-ai.webp",
    alt: "Mua laptop ROG nhận Google AI",
    href: "https://www.asus.com/vn/content/asus-googleai",
  },
  {
    desktop: "/sites/rog-asus/img/hero/strix-scar-18.webp",
    mobile: "/sites/rog-asus/img/hero/strix-scar-18.webp",
    alt: "ROG Strix Scar 18 2026",
    href: "/vn/laptops/rog-strix/rog-strix-scar-18-2026",
  },
  {
    desktop: "/sites/rog-asus/img/hero/zephyrus-duo.webp",
    mobile: "/sites/rog-asus/img/hero/zephyrus-duo.webp",
    alt: "ROG Zephyrus DUO 2026, laptop gaming 2 màn hình 16\" đầu tiên trên thế giới.",
    href: "/vn/laptops/rog-zephyrus/rog-zephyrus-duo-2026",
  },
  {
    desktop: "/sites/rog-asus/img/hero/zephyrus-g14.webp",
    mobile: "/sites/rog-asus/img/hero/zephyrus-g14.webp",
    alt: "ROG Zephyrus G14 2026 GU405",
    href: "/vn/laptops/rog-zephyrus-series",
  },
];

function normalizeMediaSrc(raw?: string | null): string {
  const s = (raw || "").trim();
  if (!s) return "";
  if (s.startsWith("http://") || s.startsWith("https://") || s.startsWith("/")) return s;
  return `/${s}`;
}

const INTERVAL_MS = 5000;

export default function RogHeroCarousel() {
  const [slides, setSlides] = useState<HeroSlide[]>(SLIDES);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    RogApi.getHeroSlides()
      .then((data) => {
        if (Array.isArray(data)) {
          const mapped = data
            .map((d): HeroSlide | null => {
              const desktopImg = normalizeMediaSrc(d.desktop || d.src || d.mobile);
              const mobileImg = normalizeMediaSrc(d.mobile || d.desktop || d.src) || desktopImg;
              if (!desktopImg) return null;
              const rawHref = d.href && d.href !== "#" ? d.href.trim() : "/vn";
              const cleanHref = rawHref.startsWith("https://rog.asus.com/vn/")
                ? rawHref.replace("https://rog.asus.com", "").replace(/\/+$/, "") || "/vn"
                : rawHref;
              return {
                desktop: desktopImg,
                mobile: mobileImg,
                alt: d.alt || "ROG ASUS Banner",
                href: cleanHref,
              };
            })
            .filter((item): item is HeroSlide => item !== null);
          if (mapped.length > 0) {
            setSlides(mapped);
            setActive(0);
          }
        }
      })
      .catch(() => {});
  }, []);

  const totalSlides = slides.length || 1;

  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setActive((prev) => (prev + 1) % totalSlides);
    }, INTERVAL_MS);
  }, [totalSlides]);

  useEffect(() => {
    if (playing) startTimer();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing, startTimer]);

  const goTo = (i: number) => {
    setActive((i + totalSlides) % totalSlides);
    if (playing) startTimer();
  };

  if (slides.length === 0) return null;

  return (
    <section className="rog-hero" aria-label="Banner khuyến mãi">
      {slides.map((slide, i) => {
        const isExternal = /^https?:\/\//i.test(slide.href);
        return (
          <Link
            key={`${slide.desktop}-${i}`}
            className={`rog-hero-slide${i === active ? " rog-hero-slide-active" : ""}`}
            href={slide.href}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
            aria-hidden={i !== active}
            tabIndex={i === active ? 0 : -1}
          >
            <picture style={{ display: "block", width: "100%", height: "auto" }}>
              <source media="(max-width: 768px)" srcSet={slide.mobile} />
              <img
                src={slide.desktop}
                alt={slide.alt}
                loading={i === 0 ? "eager" : "lazy"}
                draggable={false}
                style={{
                  display: "block",
                  width: "100%",
                  height: "auto",
                  maxHeight: "82vh",
                  objectFit: "contain",
                  objectPosition: "center",
                  background: "#000",
                }}
                onError={(e) => {
                  const imgEl = e.currentTarget;
                  if (imgEl.dataset.fallbackApplied === "1") return;
                  imgEl.dataset.fallbackApplied = "1";
                  imgEl.src = HERO_FALLBACK_IMG;
                }}
              />
            </picture>
          </Link>
        );
      })}

      {totalSlides > 1 && (
        <>
          <button
            type="button"
            className="rog-hero-nav rog-hero-prev"
            aria-label="Banner trước"
            onClick={() => goTo(active - 1)}
          >
            ‹
          </button>
          <button
            type="button"
            className="rog-hero-nav rog-hero-next"
            aria-label="Banner tiếp theo"
            onClick={() => goTo(active + 1)}
          >
            ›
          </button>
        </>
      )}

      <div className="rog-hero-indicators">
        {slides.map((slide, i) => (
          <button
            key={`${slide.desktop}-${i}`}
            type="button"
            aria-label={`Chuyển đến banner ${i + 1}`}
            className="rog-hero-bar"
            onClick={() => goTo(i)}
          >
            {/* red progress fill — animates scaleX 0→1 on the active bar like the source */}
            <span
              key={`${active === i}-${playing}`}
              className={`rog-hero-fill${i === active ? " rog-hero-fill-active" : ""}${
                i === active && !playing ? " rog-hero-fill-paused" : ""
              }`}
            />
          </button>
        ))}
        <button
          type="button"
          className="rog-hero-pause"
          aria-label={playing ? "Tạm dừng tự động chuyển" : "Tự động chuyển tiếp"}
          onClick={() => setPlaying((v) => !v)}
        >
          {playing ? (
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
              <rect x="3" y="2" width="3.4" height="12" fill="currentColor" />
              <rect x="9.6" y="2" width="3.4" height="12" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
              <path d="M4 2l10 6-10 6V2z" fill="currentColor" />
            </svg>
          )}
        </button>
      </div>
    </section>
  );
}
