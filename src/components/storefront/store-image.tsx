import Image from "next/image";
import { cn } from "@/lib/utils";

/** Hosts served through Next's image optimiser (also listed in next.config.ts images.remotePatterns). */
const OPTIMISED_HOSTS = new Set(["images.unsplash.com", "res.cloudinary.com"]);

function optimisable(src: string) {
  try {
    const u = new URL(src);
    return u.protocol === "https:" && OPTIMISED_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

/**
 * Storefront image that fills its (relative) parent. Known image CDNs are
 * resized and converted to WebP/AVIF per device by Next's optimiser, so pages
 * download a fraction of the bytes; other https URLs render as-is. The parent
 * should carry `sf-img-ph` so a themed placeholder shows while it loads.
 */
export function StoreImage({ src, alt, sizes, className, priority = false }: { src: string; alt: string; sizes: string; className?: string; priority?: boolean }) {
  if (optimisable(src)) {
    return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={cn("object-cover", className)} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="eager" decoding="async" fetchPriority={priority ? "high" : "auto"} className={cn("absolute inset-0 size-full object-cover", className)} />
  );
}
