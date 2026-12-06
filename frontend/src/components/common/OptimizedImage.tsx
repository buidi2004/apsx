"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

type OptimizedImageProps = Omit<ImageProps, "src" | "onError"> & {
  src?: string | null;
  fallbackSrc?: string;
};

const DEFAULT_FALLBACK = "/sites/rog-asus/img/hot/strix-scar-18.webp";

export default function OptimizedImage({
  src,
  fallbackSrc = DEFAULT_FALLBACK,
  alt,
  unoptimized,
  ...rest
}: OptimizedImageProps) {
  const candidateSrc = (src || "").trim() || fallbackSrc;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc = failedSrc === candidateSrc ? fallbackSrc : candidateSrc;

  const isSvgOrData =
    activeSrc.toLowerCase().endsWith(".svg") || activeSrc.startsWith("data:");

  return (
    <Image
      {...rest}
      src={activeSrc}
      alt={alt || ""}
      unoptimized={unoptimized ?? isSvgOrData}
      onError={() => {
        if (activeSrc !== fallbackSrc) {
          setFailedSrc(candidateSrc);
        }
      }}
    />
  );
}
