import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, like, or } from "drizzle-orm";
import { Hono } from "hono";

import { createDb } from "../db/client.js";
import { contactInquiries } from "../db/schema.js";
import { logAudit } from "../lib/audit.js";
import { sendContactConfirmationEmail } from "../lib/mailer.js";
import { contactCreateSchema, contactStatusSchema } from "../lib/schemas.js";
import { nowIso } from "../lib/slug.js";
import { ADMIN_ROLES, requireAuth, requireRoles } from "../middleware/auth.js";
import { rateLimit } from "../middleware/rate-limit.js";
import type { AppEnv } from "../types.js";

export const contactRoutes = new Hono<AppEnv>();

const contactRateLimit = rateLimit({ prefix: "contact", max: 10, windowMs: 15 * 60 * 1000 });

contactRoutes.post("/", contactRateLimit, zValidator("json", contactCreateSchema), async (c) => {
  const payload = c.req.valid("json");
  const db = createDb(c.env.DB);
  const id = crypto.randomUUID();

  const [created] = await db
    .insert(contactInquiries)
    .values({
      id,
      name: payload.name,
      email: payload.email.toLowerCase(),
      phone: payload.phone ?? null,
      subject: payload.subject ?? null,
      message: payload.message,
    })
    .returning();

  const emailResult = await sendContactConfirmationEmail(c.env, {
    id: created.id,
    name: created.name,
    email: created.email,
    phone: created.phone,
    subject: created.subject,
    message: created.message,
  });

  return c.json(
    {
      success: true,
      data: {
        id: created.id,
        status: created.status,
        createdAt: created.createdAt,
        emailSent: emailResult.sent,
        notifySent: emailResult.notifySent,
      },
    },
    201,
  );
});

contactRoutes.get("/", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const db = createDb(c.env.DB);
  const status = c.req.query("status");
  const q = c.req.query("q");

  const conditions = [];
  if (status) conditions.push(eq(contactInquiries.status, status));
  if (q) {
    conditions.push(
      or(
        like(contactInquiries.name, `%${q}%`),
        like(contactInquiries.email, `%${q}%`),
        like(contactInquiries.subject, `%${q}%`),
      ),
    );
  }

  const rows = await db
    .select()
    .from(contactInquiries)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(contactInquiries.createdAt))
    .execute();

  return c.json({ success: true, data: rows });
});

contactRoutes.patch(
  "/:id",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", contactStatusSchema),
  async (c) => {
    const id = c.req.param("id");
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);

    const [updated] = await db
      .update(contactInquiries)
      .set({ status: payload.status, updatedAt: nowIso() })
      .where(eq(contactInquiries.id, id))
      .returning();

    if (!updated) {
      return c.json({ success: false, error: { message: "Inquiry not found" } }, 404);
    }

    await logAudit(db, c.get("user").id, "update_status", "contact_inquiry", id, { status: payload.status });
    return c.json({ success: true, data: updated });
  },
);
