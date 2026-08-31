"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

const FALLBACK = "/images/fallback-product.svg";

export function ProductImage({
  src,
  alt,
  className,
  sizes,
  fill,
  width,
  height,
  priority,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  sizes?: string;
  fill?: boolean;
  width?: number;
  height?: number;
  priority?: boolean;
}) {
  const [error, setError] = useState(false);
  const actualSrc = !src || error || src === "" ? FALLBACK : src;

  if (fill) {
    return (
      <Image
        src={actualSrc}
        alt={alt}
        fill
        className={cn("object-cover", className)}
        sizes={sizes}
        priority={priority}
        onError={() => setError(true)}
      />
    );
  }

  return (
    <Image
      src={actualSrc}
      alt={alt}
      width={width ?? 400}
      height={height ?? 400}
      className={cn("object-cover", className)}
      sizes={sizes}
      priority={priority}
      onError={() => setError(true)}
    />
  );
}
