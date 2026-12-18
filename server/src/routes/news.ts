import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { Hono } from "hono";

import { createDb } from "../db/client.js";
import { news } from "../db/schema.js";
import { logAudit } from "../lib/audit.js";
import { imageResponseFromDataUrl, isDataImageUrl } from "../lib/image-response.js";
import { newsCreateSchema, newsUpdateSchema } from "../lib/schemas.js";
import { nowIso, uniqueSlug } from "../lib/slug.js";
import { ADMIN_ROLES, requireAuth, requireRoles } from "../middleware/auth.js";
import type { AppEnv } from "../types.js";

export const newsRoutes = new Hono<AppEnv>();

const publicNewsColumns = {
  id: news.id,
  title: news.title,
  slug: news.slug,
  category: news.category,
  tournamentId: news.tournamentId,
  excerpt: news.excerpt,
  body: news.body,
  published: news.published,
  publishedAt: news.publishedAt,
  authorId: news.authorId,
  createdAt: news.createdAt,
  externalImageUrl: sql<string | null>`case when ${news.imageUrl} like 'data:%' then null else ${news.imageUrl} end`,
  hasEmbeddedImage: sql<boolean>`(coalesce(${news.imageUrl}, '') like 'data:%')`,
};

type PublicNewsRow = {
  id: string;
  title: string;
  slug: string;
  category: string;
  tournamentId: string | null;
  excerpt: string | null;
  body: string | null;
  published: boolean;
  publishedAt: string | null;
  authorId: string | null;
  createdAt: string;
  externalImageUrl: string | null;
  hasEmbeddedImage: boolean;
};

function toPublicNews(origin: string, row: PublicNewsRow) {
  const { externalImageUrl, hasEmbeddedImage, ...rest } = row;
  return {
    ...rest,
    imageUrl: hasEmbeddedImage
      ? `${origin}/api/news/${encodeURIComponent(row.id)}/image`
      : externalImageUrl ?? null,
  };
}

newsRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const origin = new URL(c.req.url).origin;
  const rows = await db
    .select(publicNewsColumns)
    .from(news)
    .where(eq(news.published, true))
    .orderBy(desc(news.publishedAt))
    .execute();
  return c.json({ success: true, data: rows.map((row) => toPublicNews(origin, row as PublicNewsRow)) });
});

newsRoutes.get("/admin", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select().from(news).orderBy(desc(news.publishedAt)).execute();
  return c.json({ success: true, data: rows });
});

newsRoutes.get("/:id/image", async (c) => {
  const db = createDb(c.env.DB);
  const row = await db
    .select({ imageUrl: news.imageUrl, published: news.published })
    .from(news)
    .where(eq(news.id, c.req.param("id")))
    .limit(1)
    .then((rows) => rows[0]);

  if (!row || !row.published || !row.imageUrl) {
    return c.json({ success: false, error: { message: "Image not found" } }, 404);
  }

  if (isDataImageUrl(row.imageUrl)) {
    const response = imageResponseFromDataUrl(row.imageUrl);
    if (response) return response;
  }

  return c.redirect(row.imageUrl);
});

newsRoutes.get("/:idOrSlug", async (c) => {
  const db = createDb(c.env.DB);
  const origin = new URL(c.req.url).origin;
  const idOrSlug = c.req.param("idOrSlug");

  const row = await db
    .select(publicNewsColumns)
    .from(news)
    .where(and(eq(news.published, true), or(eq(news.id, idOrSlug), eq(news.slug, idOrSlug))))
    .limit(1)
    .then((rows) => rows[0]);

  if (!row) {
    return c.json({ success: false, error: { message: "News item not found" } }, 404);
  }

  return c.json({ success: true, data: toPublicNews(origin, row as PublicNewsRow) });
});

newsRoutes.post(
  "/",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", newsCreateSchema),
  async (c) => {
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);
    const user = c.get("user");
    const id = crypto.randomUUID();

    const [created] = await db
      .insert(news)
      .values({
        id,
        title: payload.title,
        slug: uniqueSlug(payload.title),
        category: payload.category,
        tournamentId: payload.tournamentId ?? null,
        excerpt: payload.excerpt ?? null,
        body: payload.body ?? null,
        imageUrl: payload.imageUrl ?? null,
        published: payload.published,
        publishedAt: payload.publishedAt ?? nowIso(),
        authorId: user.id,
      })
      .returning();

    await logAudit(db, user.id, "create", "news", id, { title: payload.title });
    return c.json({ success: true, data: created }, 201);
  },
);

newsRoutes.patch(
  "/:id",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", newsUpdateSchema),
  async (c) => {
    const id = c.req.param("id");
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);

    const [updated] = await db.update(news).set(payload).where(eq(news.id, id)).returning();
    if (!updated) {
      return c.json({ success: false, error: { message: "News item not found" } }, 404);
    }

    await logAudit(db, c.get("user").id, "update", "news", id, payload);
    return c.json({ success: true, data: updated });
  },
);

newsRoutes.delete("/:id", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);

  const [deleted] = await db.delete(news).where(eq(news.id, id)).returning({ id: news.id });
  if (!deleted) {
    return c.json({ success: false, error: { message: "News item not found" } }, 404);
  }

  await logAudit(db, c.get("user").id, "delete", "news", id);
  return c.json({ success: true, data: deleted });
});
