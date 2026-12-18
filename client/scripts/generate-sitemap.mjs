import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SITE_URL = "https://acticossportsandevents.com";
const API_BASE = process.env.SITEMAP_API_BASE ?? process.env.VITE_API_URL ?? "http://localhost:8790";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(__dirname, "../public/sitemap.xml");

const staticRoutes = [
  "/",
  "/about",
  "/about/sport-events",
  "/about/leadership",
  "/about/clients",
  "/about/bharat-army",
  "/about/careers",
  "/business-verticals",
  "/business-verticals/acticast",
  "/business-verticals/actiscore",
  "/business-verticals/actievents",
  "/business-verticals/actisports",
  "/services",
  "/services/corporate-sports-events",
  "/services/community-sports-events",
  "/services/cricket-tours",
  "/services/business-events",
  "/services/international-cricket-tour",
  "/services/domestic-cricket-tour",
  "/services/donate-your-gear",
  "/bapl",
  "/bapl/tournaments",
  "/tournaments",
  "/news",
  "/images",
  "/contact",
  "/privacy-policy",
  "/terms-of-service",
];

async function fetchList(path) {
  try {
    const response = await fetch(`${API_BASE}${path}`, { headers: { accept: "application/json" } });
    if (!response.ok) return [];
    const payload = await response.json();
    return Array.isArray(payload?.data) ? payload.data : [];
  } catch (error) {
    console.warn(`[sitemap] Could not load ${path}: ${error instanceof Error ? error.message : error}`);
    return [];
  }
}

function add(urls, path, lastmod) {
  if (!path) return;
  urls.set(`${SITE_URL}${path}`, lastmod);
}

function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const urls = new Map();
const today = new Date().toISOString().slice(0, 10);

for (const route of staticRoutes) add(urls, route, today);

const [tournaments, leagues, news, events] = await Promise.all([
  fetchList("/api/tournaments"),
  fetchList("/api/leagues"),
  fetchList("/api/news"),
  fetchList("/api/events"),
]);

for (const tournament of tournaments) add(urls, tournament?.slug ? `/tournaments/${tournament.slug}` : null, today);
for (const league of leagues) add(urls, league?.slug ? `/bapl/leagues/${league.slug}` : null, today);
for (const article of news) add(urls, article?.slug ? `/news/${article.slug}` : null, today);
for (const event of events) add(urls, event?.slug ? `/events/${event.slug}` : null, today);

const body = [...urls.entries()]
  .map(
    ([url, lastmod]) =>
      `  <url>\n    <loc>${escapeXml(url)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${url === `${SITE_URL}/` ? "1.0" : "0.7"}</priority>\n  </url>`,
  )
  .join("\n");

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;

writeFileSync(outputPath, xml, "utf8");
console.log(`[sitemap] Wrote ${urls.size} URLs to ${outputPath}`);
