import "server-only";
import { createHash } from "node:crypto";
import { env, integrations } from "../env";
import { Errors } from "../errors";

/**
 * Signed direct uploads to Cloudinary. The browser uploads straight to
 * Cloudinary with a short-lived signature; the API secret never leaves the server.
 * Uploads are confined to a per-tenant folder and image formats only.
 */
export function signUpload(scope: { tenantId?: string; demoSession?: string; area: "products" | "store" | "platform" | "proof" }) {
  if (!integrations().cloudinary) throw Errors.integration("Image uploads are not configured (Cloudinary). Paste an https image URL instead.");
  const e = env();
  const timestamp = Math.floor(Date.now() / 1000);
  // Live-demo uploads go to their own folder, never mixed with real stores' media.
  const owner = scope.demoSession ? `demo/${scope.demoSession.slice(0, 16)}` : scope.tenantId ? `t_${scope.tenantId}` : "platform";
  const folder = [e.CLOUDINARY_UPLOAD_FOLDER, owner, scope.area].join("/");
  const params: Record<string, string | number> = { allowed_formats: "jpg,jpeg,png,webp,avif", folder, timestamp };
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const signature = createHash("sha1").update(toSign + e.CLOUDINARY_API_SECRET).digest("hex");
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/image/upload`,
    apiKey: e.CLOUDINARY_API_KEY,
    timestamp,
    signature,
    folder,
    allowedFormats: params.allowed_formats as string,
    maxBytes: 8 * 1024 * 1024,
  };
}

/** Optimised delivery URL for Cloudinary assets (f_auto, q_auto, width-limited). Other URLs pass through. */
export function optimizedImage(url: string, width = 1200) {
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`);
}
