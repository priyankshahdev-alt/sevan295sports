import manifest from "./cloudinary-manifest.json";

const CLOUDINARY_ASSETS = manifest as Record<string, string>;

/**
 * Resolves a local static asset path (e.g. "/images/about/ankit-shah.jpg" or
 * "/images/Team%20Members/ankit%20shah.png") to its Cloudinary URL.
 *
 * Anything already absolute (https://, data:) or not present in the manifest
 * falls back to the original local path, so no image can break on a missing entry.
 */
export function cloudinaryAssetUrl(path: string | null | undefined): string {
  if (!path) return "";

  const siteOrigin = "https://acticossportsandevents.com";
  if (path.startsWith(`${siteOrigin}/`)) {
    return cloudinaryAssetUrl(path.slice(siteOrigin.length));
  }
  if (/^(https?:|data:|\/\/)/i.test(path)) return path;

  const clean = path.split(/[?#]/)[0];
  let decoded = clean;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    // Keep the original if it is not valid percent-encoding.
  }

  return CLOUDINARY_ASSETS[decoded] ?? CLOUDINARY_ASSETS[clean] ?? path;
}
