"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

type OptimizedImageProps = Omit<ImageProps, "src" | "onError"> & {
  src?: string | null;
  fallbackSrc?: string;
};

const DEFAULT_FALLBACK = "/sites/rog-asus/img/hot/strix-scar-18.webp";

function sanitizeImageSrc(raw: string | null | undefined, fallback: string): string {
  const s = (raw || "").trim();
  if (!s || s === "null" || s === "undefined") return fallback;
  if (s.startsWith("data:") || s.startsWith("/")) return s;
  if (s.startsWith("http://") || s.startsWith("https://")) {
    try {
      new URL(s);
      return s;
    } catch {
      return fallback;
    }
  }
  return `/${s.replace(/^\/+/, "")}`;
}

export default function OptimizedImage({
  src,
  fallbackSrc = DEFAULT_FALLBACK,
  alt,
  unoptimized,
  ...rest
}: OptimizedImageProps) {
  const safeFallback = sanitizeImageSrc(fallbackSrc, DEFAULT_FALLBACK);
  const candidateSrc = sanitizeImageSrc(src, safeFallback);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = failedSrc === candidateSrc ? safeFallback : candidateSrc;

  const isSvgOrData =
    activeSrc.toLowerCase().endsWith(".svg") || activeSrc.startsWith("data:");

  return (
    <Image
      {...rest}
      src={activeSrc}
      alt={alt || ""}
      unoptimized={unoptimized ?? isSvgOrData}
      onError={() => {
        if (activeSrc !== safeFallback) {
          setFailedSrc(candidateSrc);
        }
      }}
    />
  );
}
