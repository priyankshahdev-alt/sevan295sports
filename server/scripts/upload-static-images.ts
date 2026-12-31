import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";

import { serverConfig } from "../src/config.js";
import { isCloudinaryConfigured, mimeTypeForFile, uploadLocalImage } from "../src/lib/cloudinary.js";

const repoRoot = resolve(serverConfig.serverRoot, "..");
const publicDir = resolve(repoRoot, "client", "public");
const assetsDir = resolve(repoRoot, "client", "src", "assets");
const manifestPath = resolve(repoRoot, "client", "src", "lib", "cloudinary-manifest.json");
const backupPath = resolve(repoRoot, "backups", "static-image-map.json");

type StaticImage = {
  webPath: string;
  localPath: string;
  bytes: number;
  sha256: string;
  publicId: string;
  url: string;
};

function walk(dir: string): string[] {
  if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function toWebPath(path: string): string {
  return "/" + relative(publicDir, path).split(sep).join("/");
}

function sanitizePublicId(path: string): string {
  return path
    .split("/")
    .map((segment) =>
      segment
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9._-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^[-_.]+|[-_.]+$/g, ""),
    )
    .filter(Boolean)
    .join("/");
}

function collect(): Array<{ webPath: string; localPath: string; relativePath: string; bytes: Buffer }> {
  const files: Array<{ webPath: string; localPath: string; relativePath: string; bytes: Buffer }> = [];

  for (const localPath of walk(publicDir)) {
    if (!mimeTypeForFile(localPath)) continue;
    const rawWebPath = toWebPath(localPath);
    let decoded: string;
    try {
      decoded = decodeURIComponent(rawWebPath);
    } catch {
      decoded = rawWebPath;
    }
    files.push({
      webPath: decoded,
      localPath,
      relativePath: relative(publicDir, localPath).split(sep).join("/"),
      bytes: readFileSync(localPath),
    });
  }

  for (const localPath of walk(assetsDir)) {
    if (!mimeTypeForFile(localPath)) continue;
    const rel = relative(repoRoot, localPath).split(sep).join("/");
    files.push({
      webPath: `/${rel}`,
      localPath,
      relativePath: rel,
      bytes: readFileSync(localPath),
    });
  }

  return files.sort((a, b) => a.webPath.localeCompare(b.webPath));
}

async function mapWithConcurrency<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const index = cursor++;
        results[index] = await worker(items[index]);
      }
    }),
  );
  return results;
}

async function main() {
  if (!isCloudinaryConfigured()) {
    throw new Error("Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.");
  }

  const files = collect();
  console.log(`Found ${files.length} static image files to upload to Cloudinary.`);

  const folder = `${serverConfig.cloudinaryFolder}/static`;
  const records = await mapWithConcurrency(files, 4, async (file) => {
    const sha256 = createHash("sha256").update(file.bytes).digest("hex");
    const cleanPath = sanitizePublicId(file.relativePath);
    const publicId = `${cleanPath}-${sha256.slice(0, 8)}`;
    const url = await uploadLocalImage(file.localPath, file.bytes, publicId, { folder, overwrite: false });
    return {
      webPath: file.webPath,
      localPath: relative(repoRoot, file.localPath).split(sep).join("/"),
      bytes: file.bytes.length,
      sha256,
      publicId: `${folder}/${publicId}`,
      url,
    } satisfies StaticImage;
  });

  const manifest: Record<string, string> = {};
  for (const record of records) {
    if (record.webPath.startsWith("/images/") || record.webPath.startsWith("/brand/") || record.webPath === "/favicon.svg") {
      manifest[record.webPath] = record.url;
    }
  }

  mkdirSync(resolve(repoRoot, "backups"), { recursive: true });
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  writeFileSync(
    backupPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), cloudName: serverConfig.cloudinaryCloudName, count: records.length, images: records }, null, 2) + "\n",
    "utf8",
  );

  const totalMb = (records.reduce((sum, item) => sum + item.bytes, 0) / (1024 * 1024)).toFixed(2);
  console.log(`Uploaded/verified ${records.length} files (${totalMb} MB).`);
  console.log(`Manifest: ${relative(repoRoot, manifestPath)} (${Object.keys(manifest).length} web paths)`);
  console.log(`Backup map: ${relative(repoRoot, backupPath)}`);

  const sample = records.filter((r) => r.webPath.startsWith("/images/")).slice(0, 5);
  for (const item of sample) {
    const response = await fetch(item.url);
    console.log(`  ${response.status} ${item.webPath} -> ${item.url}`);
  }
}

await main();
