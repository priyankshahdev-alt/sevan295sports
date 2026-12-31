import { createHash } from "node:crypto";

import { v2 as cloudinary } from "cloudinary";

import { serverConfig } from "../config.js";

export type CloudinarySetupStatus = {
  configured: boolean;
  cloudName?: string;
  folder: string;
};

export type UploadOptions = {
  folder?: string;
  publicId?: string;
  overwrite?: boolean;
};

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

let configured = false;

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    serverConfig.cloudinaryCloudName?.trim() &&
      serverConfig.cloudinaryApiKey?.trim() &&
      serverConfig.cloudinaryApiSecret?.trim(),
  );
}

function ensureConfigured(): void {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.",
    );
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: serverConfig.cloudinaryCloudName,
      api_key: serverConfig.cloudinaryApiKey,
      api_secret: serverConfig.cloudinaryApiSecret,
      secure: true,
    });
    configured = true;
  }
}

export function getCloudinarySetupStatus(): CloudinarySetupStatus {
  return {
    configured: isCloudinaryConfigured(),
    ...(serverConfig.cloudinaryCloudName ? { cloudName: serverConfig.cloudinaryCloudName } : {}),
    folder: serverConfig.cloudinaryFolder,
  };
}

export function isDataImageUrl(value: unknown): value is string {
  return typeof value === "string" && /^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(value);
}

/** Uploads raw image bytes and returns the HTTPS Cloudinary URL. */
export function uploadImageFromBuffer(
  bytes: Buffer,
  options: UploadOptions & { mimeType?: string } = {},
): Promise<string> {
  ensureConfigured();
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    throw new Error(`Image must be between 1 byte and ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.`);
  }

  // Cloudinary appends the delivery format automatically; never put an
  // extension in public_id or URLs end up with ".png.png".
  const publicId = options.publicId ?? createHash("sha256").update(bytes).digest("hex").slice(0, 32);

  return new Promise<string>((resolve, reject) => {
    const upload = cloudinary.uploader.upload_stream(
      {
        folder: options.folder ?? serverConfig.cloudinaryFolder,
        public_id: publicId,
        overwrite: options.overwrite ?? false,
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        if (!result?.secure_url) {
          reject(new Error("Cloudinary did not return a secure_url."));
          return;
        }
        resolve(result.secure_url);
      },
    );
    upload.on("error", reject);
    upload.end(bytes);
  });
}

/**
 * Converts a base64 data URL into a Cloudinary URL. Existing external HTTPS
 * URLs and relative static asset paths are returned unchanged.
 */
export async function resolveImageUrl(value: string | null | undefined, options?: UploadOptions): Promise<string | null> {
  if (value === null || value === undefined || value === "") return null;
  if (!isDataImageUrl(value)) return value;

  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i.exec(value);
  if (!match) throw new Error("Invalid base64 image data URL.");

  const mime = match[1].toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    throw new Error(`Unsupported image type: ${mime}`);
  }

  const bytes = Buffer.from(match[2], "base64");
  return uploadImageFromBuffer(bytes, { ...options, mimeType: mime });
}

const MIME_BY_EXTENSION: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};

export function mimeTypeForFile(fileName: string): string | null {
  const ext = fileName.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  return ext ? MIME_BY_EXTENSION[ext] ?? null : null;
}

/** Uploads an on-disk image file using a deterministic, collision-safe public ID. */
export async function uploadLocalImage(
  filePath: string,
  bytes: Buffer,
  publicId: string,
  options: { folder?: string; overwrite?: boolean } = {},
): Promise<string> {
  const mimeType = mimeTypeForFile(filePath);
  if (!mimeType) throw new Error(`Unsupported image file: ${filePath}`);
  return uploadImageFromBuffer(bytes, {
    folder: options.folder ?? `${serverConfig.cloudinaryFolder}/static`,
    publicId,
    overwrite: options.overwrite ?? false,
    mimeType,
  });
}

/** Tiny 1x1 transparent PNG used to verify upload and delete permissions. */
const PROBE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+iXcAAAAASUVORK5CYII=",
  "base64",
);

export async function probeCloudinary(): Promise<
  { ok: true; url: string } | { ok: false; error: string }
> {
  try {
    ensureConfigured();
    const publicId = `setup-probe-${Date.now()}-${process.pid}`;
    const url = await uploadImageFromBuffer(PROBE_PNG, {
      folder: `${serverConfig.cloudinaryFolder}/_setup`,
      publicId,
      overwrite: true,
      mimeType: "image/png",
    });
    await cloudinary.uploader.destroy(`${serverConfig.cloudinaryFolder}/_setup/${publicId}`);
    return { ok: true, url };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
