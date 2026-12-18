import { zValidator } from "@hono/zod-validator";
import { desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";

import { createDb } from "../db/client.js";
import { mediaImages } from "../db/schema.js";
import { logAudit } from "../lib/audit.js";
import { imageResponseFromDataUrl, isDataImageUrl } from "../lib/image-response.js";
import { mediaCreateSchema } from "../lib/schemas.js";
import { ADMIN_ROLES, requireAuth, requireRoles } from "../middleware/auth.js";
import type { AppEnv } from "../types.js";

export const mediaRoutes = new Hono<AppEnv>();

mediaRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const origin = new URL(c.req.url).origin;
  const rows = await db
    .select({
      id: mediaImages.id,
      name: mediaImages.name,
      category: mediaImages.category,
      createdBy: mediaImages.createdBy,
      createdAt: mediaImages.createdAt,
      externalUrl: sql<string | null>`case when ${mediaImages.url} like 'data:%' then null else ${mediaImages.url} end`,
      hasEmbeddedImage: sql<boolean>`(${mediaImages.url} like 'data:%')`,
    })
    .from(mediaImages)
    .orderBy(desc(mediaImages.createdAt))
    .execute();

  const data = rows.map(({ externalUrl, hasEmbeddedImage, ...row }) => ({
    ...row,
    url: hasEmbeddedImage
      ? `${origin}/api/media/${encodeURIComponent(row.id)}/image`
      : externalUrl ?? "",
  }));

  return c.json({ success: true, data });
});

mediaRoutes.get("/:id/image", async (c) => {
  const db = createDb(c.env.DB);
  const row = await db
    .select({ url: mediaImages.url })
    .from(mediaImages)
    .where(eq(mediaImages.id, c.req.param("id")))
    .limit(1)
    .then((rows) => rows[0]);

  if (!row) {
    return c.json({ success: false, error: { message: "Image not found" } }, 404);
  }

  if (isDataImageUrl(row.url)) {
    const response = imageResponseFromDataUrl(row.url);
    if (response) return response;
  }

  return c.redirect(row.url);
});

mediaRoutes.post(
  "/",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", mediaCreateSchema),
  async (c) => {
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);
    const user = c.get("user");
    const id = crypto.randomUUID();

    const [created] = await db
      .insert(mediaImages)
      .values({
        id,
        name: payload.name,
        url: payload.url,
        category: payload.category,
        createdBy: user.id,
      })
      .returning();

    await logAudit(db, user.id, "create", "media_image", id, { name: payload.name, category: payload.category });
    return c.json({ success: true, data: created }, 201);
  },
);

mediaRoutes.delete("/:id", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const [deleted] = await db.delete(mediaImages).where(eq(mediaImages.id, id)).returning({ id: mediaImages.id });
  if (!deleted) return c.json({ success: false, error: { message: "Image not found" } }, 404);
  await logAudit(db, c.get("user").id, "delete", "media_image", id);
  return c.json({ success: true, data: deleted });
});
