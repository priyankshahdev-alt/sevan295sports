import { useEffect } from "react";
import { cloudinaryAssetUrl } from "@/lib/cloudinary";

export const SITE_URL = "https://acticossportsandevents.com";
export const SITE_NAME = "ACTICOS Sports and Events";
export const DEFAULT_TITLE = "ACTICOS Sports and Events | Cricket Tournaments & Sports Events";
export const DEFAULT_DESCRIPTION =
  "ACTICOS Sports and Events organises cricket tournaments and sports events across India, with team registration, fixtures, league tables and player profiles.";

type SeoOptions = {
  title?: string;
  description?: string;
  path?: string;
  image?: string;
  type?: string;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[] | null;
  enabled?: boolean;
};

function setMeta(attribute: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

function setCanonical(url: string) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", "canonical");
    document.head.appendChild(element);
  }
  element.setAttribute("href", url);
}

function absoluteUrl(value: string) {
  return value.startsWith("http") ? value : `${SITE_URL}${value}`;
}

export function useSeo({
  title,
  description = DEFAULT_DESCRIPTION,
  path,
  image = cloudinaryAssetUrl("/brand/acticos-sports-events.png"),
  type = "website",
  noIndex = false,
  jsonLd = null,
  enabled = true,
}: SeoOptions) {
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : null;

  useEffect(() => {
    if (!enabled) return;
    const fullTitle = title
      ? title.toLowerCase().includes("acticos")
        ? title
        : `${title} | ${SITE_NAME}`
      : DEFAULT_TITLE;
    const url = `${SITE_URL}${path ?? window.location.pathname}`;
    const imageUrl = absoluteUrl(image);

    document.title = fullTitle;
    setMeta("name", "description", description);
    setMeta("name", "robots", noIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large");
    setCanonical(url);

    setMeta("property", "og:type", type);
    setMeta("property", "og:site_name", SITE_NAME);
    setMeta("property", "og:title", fullTitle);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", url);
    setMeta("property", "og:image", imageUrl);
    setMeta("property", "og:locale", "en_IN");

    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", fullTitle);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", imageUrl);

    const scriptId = "page-structured-data";
    const existing = document.getElementById(scriptId);
    if (jsonLdString) {
      const script = (existing as HTMLScriptElement | null) ?? document.createElement("script");
      script.id = scriptId;
      script.type = "application/ld+json";
      script.textContent = jsonLdString;
      if (!existing) document.head.appendChild(script);
    } else if (existing) {
      existing.remove();
    }
  }, [title, description, path, image, type, noIndex, jsonLdString, enabled]);}
