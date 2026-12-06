import type {
  HeroSlideDto,
  ProductCategoryDto,
  PublicArticleDto,
} from "./api-client";

export type HeroSlide = {
  desktop: string;
  mobile: string;
  alt: string;
  href: string;
};

export type RogProduct = {
  image: string;
  label: string;
  href: string;
};

export type HighlightArticle = {
  img: string;
  tag: string;
  title: string;
  overlay?: string;
  date: string;
  href: string;
};

function normalizeMediaSrc(raw?: string | null): string {
  const s = (raw || "").trim();
  if (!s) return "";
  if (s.startsWith("http://") || s.startsWith("https://") || s.startsWith("/")) {
    return s;
  }
  return `/${s}`;
}

export function mapHeroSlides(
  data: HeroSlideDto[] | null | undefined
): HeroSlide[] {
  if (!Array.isArray(data)) return [];
  return data
    .map((d): HeroSlide | null => {
      const desktopImg = normalizeMediaSrc(d.desktop || d.src || d.mobile);
      const mobileImg =
        normalizeMediaSrc(d.mobile || d.desktop || d.src) || desktopImg;
      if (!desktopImg) return null;
      const rawHref = d.href && d.href !== "#" ? d.href.trim() : "/vn";
      const cleanHref = rawHref.startsWith("https://rog.asus.com/vn/")
        ? rawHref.replace("https://rog.asus.com", "").replace(/\/+$/, "") || "/vn"
        : rawHref;
      return {
        desktop: desktopImg,
        mobile: mobileImg,
        alt: d.alt || "Banner công nghệ",
        href: cleanHref,
      };
    })
    .filter((item): item is HeroSlide => item !== null);
}

export function mapCategories(
  data: ProductCategoryDto[] | null | undefined
): RogProduct[] {
  if (!Array.isArray(data)) return [];
  return data.map((c) => {
    const rawHref = c.href || "";
    const cleanHref = rawHref
      ? rawHref.replace(/^https?:\/\/rog\.asus\.com/, "").replace(/\/+$/, "")
      : "/vn/laptops-group";
    return {
      image: c.image,
      label: c.label,
      href: cleanHref.startsWith("/") ? cleanHref : `/${cleanHref}`,
    };
  });
}

export function mapHighlightArticles(
  data: PublicArticleDto[] | null | undefined
): HighlightArticle[] {
  if (!Array.isArray(data)) return [];
  return data
    .map((d): HighlightArticle | null => {
      if (!d.title) return null;
      return {
        img: d.img || "",
        tag: d.tag || "",
        title: d.title,
        overlay: d.overlay || "",
        date: d.date || "",
        href: d.href ? d.href.replace("https://rog.asus.com", "") : "",
      };
    })
    .filter((item): item is HighlightArticle => item !== null);
}
