/**
 * next/image loader that asks the image CDN itself for a right-sized, modern-
 * format image. The browser downloads directly from the CDN edge (Unsplash /
 * Cloudinary), so nothing is proxied through our server and nothing times out.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  let u: URL;
  try {
    u = new URL(src);
  } catch {
    return src;
  }
  const q = quality ?? 72;
  if (u.hostname === "images.unsplash.com") {
    u.searchParams.set("w", String(width));
    u.searchParams.set("q", String(q));
    u.searchParams.set("auto", "format");
    u.searchParams.set("fit", "crop");
    return u.toString();
  }
  if (u.hostname === "res.cloudinary.com" && u.pathname.includes("/upload/")) {
    return src.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`);
  }
  return src;
}
