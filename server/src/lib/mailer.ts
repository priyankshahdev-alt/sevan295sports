import nodemailer, { type Transport } from "nodemailer";

export type MailerEnv = {
  ENVIRONMENT?: string;
  RESEND_API_KEY?: string;
  BREVO_API_KEY?: string;
  EMAIL_WEBHOOK_URL?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  GMAIL_USER?: string;
  GMAIL_APP_PASSWORD?: string;
  MAIL_FROM?: string;
  CONTACT_NOTIFY_EMAIL?: string;
};

export type SendMailOptions = {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
};

export type SendMailResult = {
  sent: boolean;
  provider: "resend" | "brevo" | "webhook" | "smtp" | "formsubmit" | "json-preview";
  messageId?: string;
  error?: string;
};

export type ContactEmailResult = SendMailResult & {
  notifySent: boolean;
  notifyProvider?: SendMailResult["provider"];
};

export const DEFAULT_CONTACT_NOTIFY_EMAIL = "acticossportsandevents@gmail.com";

type SmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  auth?: { user: string; pass: string };
};

function resolveSmtpConfig(env: MailerEnv): SmtpConfig | null {
  const gmailUser = env.GMAIL_USER?.trim();
  const gmailPass = env.GMAIL_APP_PASSWORD?.trim();
  const host = env.SMTP_HOST?.trim() || (gmailUser && gmailPass ? "smtp.gmail.com" : "");
  const user = gmailUser || env.SMTP_USER?.trim();
  const pass = gmailPass || env.SMTP_PASS?.trim();

  if (!host || !pass) return null;
  const port = Number(env.SMTP_PORT ?? (host.includes("gmail") ? 465 : 587));

  return {
    host,
    port: Number.isFinite(port) ? port : 587,
    secure: (Number.isFinite(port) ? port : 587) === 465,
    auth: user ? { user, pass } : undefined,
  };
}

async function sendViaFormSubmit(
  recipient: string,
  inquiry: {
    name: string;
    email: string;
    phone?: string | null;
    subject?: string | null;
    message: string;
  },
): Promise<SendMailResult> {
  try {
    const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(recipient)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        _subject: `[Contact Inquiry] ${inquiry.subject || "New message"} — ${inquiry.name}`,
        _replyto: inquiry.email,
        _template: "table",
        _captcha: "false",
        name: inquiry.name,
        email: inquiry.email,
        phone: inquiry.phone || "N/A",
        subject: inquiry.subject || "General Inquiry",
        message: inquiry.message,
      }),
    });
    const body = (await response.json().catch(() => ({}))) as { success?: boolean | string; message?: string };
    if (!response.ok || body.success === false || body.success === "false") {
      return {
        sent: false,
        provider: "formsubmit",
        error: body.message ?? `FormSubmit HTTP ${response.status}`,
      };
    }
    return {
      sent: true,
      provider: "formsubmit",
      messageId: `<${crypto.randomUUID()}@formsubmit>`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[mailer] Failed via formsubmit:", message);
    return { sent: false, provider: "formsubmit", error: message };
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function createCloudflareHttpTransport(env: MailerEnv, from: string): {
  provider: SendMailResult["provider"];
  transport: Transport;
} {
  if (env.RESEND_API_KEY) {
    return {
      provider: "resend",
      transport: {
        name: "cloudflare-resend-http",
        version: "1.0.0",
        send(mail, callback) {
          const data = mail.data;
          const to = Array.isArray(data.to) ? data.to.map(String) : [String(data.to ?? "")];
          fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${env.RESEND_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: String(data.from ?? from),
              to,
              subject: String(data.subject ?? ""),
              html: data.html ? String(data.html) : undefined,
              text: data.text ? String(data.text) : undefined,
              reply_to: data.replyTo ? String(data.replyTo) : undefined,
            }),
          })
            .then(async (res) => {
              const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
              if (!res.ok) {
                callback(new Error(body.message ?? `Resend HTTP ${res.status}`), undefined as never);
                return;
              }
              callback(null, {
                envelope: mail.message.getEnvelope(),
                messageId: body.id ?? `<${crypto.randomUUID()}@resend>`,
              });
            })
            .catch((err) => callback(err instanceof Error ? err : new Error(String(err)), undefined as never));
        },
      },
    };
  }

  if (env.BREVO_API_KEY) {
    return {
      provider: "brevo",
      transport: {
        name: "cloudflare-brevo-http",
        version: "1.0.0",
        send(mail, callback) {
          const data = mail.data;
          const senderEmail = from.includes("<") ? from.slice(from.indexOf("<") + 1, from.indexOf(">")).trim() : from;
          const senderName = from.includes("<") ? from.slice(0, from.indexOf("<")).trim() : "ACTICOS Sports";
          const to = (Array.isArray(data.to) ? data.to : [data.to]).map((entry) => ({ email: String(entry ?? "") }));
          fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
              "api-key": env.BREVO_API_KEY!,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              sender: { name: senderName, email: senderEmail },
              to,
              subject: String(data.subject ?? ""),
              htmlContent: data.html ? String(data.html) : undefined,
              textContent: data.text ? String(data.text) : undefined,
              replyTo: data.replyTo ? { email: String(data.replyTo) } : undefined,
            }),
          })
            .then(async (res) => {
              const body = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string };
              if (!res.ok) {
                callback(new Error(body.message ?? `Brevo HTTP ${res.status}`), undefined as never);
                return;
              }
              callback(null, {
                envelope: mail.message.getEnvelope(),
                messageId: body.messageId ?? `<${crypto.randomUUID()}@brevo>`,
              });
            })
            .catch((err) => callback(err instanceof Error ? err : new Error(String(err)), undefined as never));
        },
      },
    };
  }

  if (env.EMAIL_WEBHOOK_URL) {
    return {
      provider: "webhook",
      transport: {
        name: "cloudflare-webhook-http",
        version: "1.0.0",
        send(mail, callback) {
          const data = mail.data;
          fetch(env.EMAIL_WEBHOOK_URL!, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              from: String(data.from ?? from),
              to: data.to,
              subject: String(data.subject ?? ""),
              text: data.text ? String(data.text) : "",
              html: data.html ? String(data.html) : "",
              replyTo: data.replyTo ? String(data.replyTo) : undefined,
            }),
          })
            .then((res) => {
              if (!res.ok) {
                callback(new Error(`Email webhook HTTP ${res.status}`), undefined as never);
                return;
              }
              callback(null, {
                envelope: mail.message.getEnvelope(),
                messageId: `<${crypto.randomUUID()}@webhook>`,
              });
            })
            .catch((err) => callback(err instanceof Error ? err : new Error(String(err)), undefined as never));
        },
      },
    };
  }

  // Dev/preview fallback using Nodemailer's built-in JSON transport (no SMTP sockets)
  return {
    provider: "json-preview",
    transport: {
      name: "json-preview",
      version: "1.0.0",
      send(mail, callback) {
        callback(null, {
          envelope: mail.message.getEnvelope(),
          messageId: `<${crypto.randomUUID()}@preview.local>`,
        });
      },
    },
  };
}

export async function sendMail(env: MailerEnv, options: SendMailOptions): Promise<SendMailResult> {
  const smtp = resolveSmtpConfig(env);
  const smtpUser = smtp?.auth?.user;
  const configuredFrom = env.MAIL_FROM?.trim();
  // Gmail SMTP rejects a From address that is not the authenticated mailbox.
  const from =
    configuredFrom && (!smtpUser || configuredFrom.toLowerCase().includes(smtpUser.toLowerCase()))
      ? configuredFrom
      : smtpUser
        ? `ACTICOS Sports and Events <${smtpUser}>`
        : configuredFrom || "ACTICOS Sports and Events <hello@acticossportsandevents.com>";

  if (smtp) {
    return deliver(nodemailer.createTransport(smtp), "smtp", from, options);
  }

  const { provider, transport } = createCloudflareHttpTransport(env, from);
  return deliver(nodemailer.createTransport(transport), provider, from, options);
}

async function deliver(
  transporter: ReturnType<typeof nodemailer.createTransport>,
  provider: SendMailResult["provider"],
  from: string,
  options: SendMailOptions,
): Promise<SendMailResult> {
  try {
    const info = await transporter.sendMail({
      from,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
      replyTo: options.replyTo,
    });

    if (provider === "json-preview") {
      console.info(
        `[mailer] Preview email prepared (set RESEND_API_KEY, BREVO_API_KEY, EMAIL_WEBHOOK_URL, SMTP_HOST, or GMAIL_USER/GMAIL_APP_PASSWORD for live delivery) -> to=${options.to} subject="${options.subject}"`,
      );
    }

    return {
      sent: provider !== "json-preview",
      provider,
      messageId: info.messageId,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[mailer] Failed via ${provider}:`, message);
    return { sent: false, provider, error: message };
  }
}

export async function sendContactConfirmationEmail(
  env: MailerEnv,
  inquiry: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    subject?: string | null;
    message: string;
  },
): Promise<ContactEmailResult> {
  const safeName = escapeHtml(inquiry.name);
  const safeSubject = escapeHtml(inquiry.subject || "General Inquiry");
  const safeMessage = escapeHtml(inquiry.message).replaceAll("\n", "<br />");
  const notifyEmail = env.CONTACT_NOTIFY_EMAIL?.trim() || DEFAULT_CONTACT_NOTIFY_EMAIL;

  const userMail = await sendMail(env, {
    to: inquiry.email,
    subject: `We received your message — ${inquiry.subject || "ACTICOS Sports and Events"}`,
    text: [
      `Hi ${inquiry.name},`,
      "",
      "Thank you for contacting ACTICOS Sports and Events.",
      "We have received your inquiry and our team will get back to you within one business day.",
      "",
      `Reference ID: ${inquiry.id}`,
      `Subject: ${inquiry.subject || "General Inquiry"}`,
      `Message: ${inquiry.message}`,
      "",
      "Best regards,",
      "ACTICOS Sports and Events",
      "Andheri East, Mumbai 400069",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f4f8ff; padding: 24px; color: #04122e;">
        <div style="background: #04122e; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #bef264; font-weight: 700;">ACTICOS Sports and Events</p>
          <h1 style="margin: 8px 0 0; font-size: 20px;">Thanks for reaching out, ${safeName}.</h1>
        </div>
        <div style="background: #ffffff; padding: 24px; border: 1px solid #dbeafe; border-top: 0; border-radius: 0 0 12px 12px;">
          <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
            We have received your message and our operations team will reply within one business day.
          </p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; color: #334155;">
            <p style="margin: 0 0 6px;"><strong>Reference:</strong> ${escapeHtml(inquiry.id)}</p>
            <p style="margin: 0 0 6px;"><strong>Subject:</strong> ${safeSubject}</p>
            <p style="margin: 0;"><strong>Message:</strong><br />${safeMessage}</p>
          </div>
          <p style="margin: 20px 0 0; font-size: 12px; color: #64748b;">
            ACTICOS Sports and Events · Andheri East, Mumbai 400069
          </p>
        </div>
      </div>
    `,
    replyTo: notifyEmail || undefined,
  });

  let notifyResult: SendMailResult = { sent: false, provider: "json-preview" };
  if (notifyEmail) {
    notifyResult = await sendMail(env, {
      to: notifyEmail,
      subject: `[Contact Inquiry] ${inquiry.subject || "New message"} — ${inquiry.name}`,
      text: `From: ${inquiry.name} <${inquiry.email}>\nPhone: ${inquiry.phone || "N/A"}\nSubject: ${inquiry.subject || "N/A"}\n\n${inquiry.message}`,
      html: `<p><strong>From:</strong> ${safeName} (${escapeHtml(inquiry.email)})</p><p><strong>Phone:</strong> ${escapeHtml(inquiry.phone || "N/A")}</p><p><strong>Subject:</strong> ${safeSubject}</p><p>${safeMessage}</p>`,
      replyTo: inquiry.email,
    });

    // If the configured provider could not deliver in production, still send
    // the lead to the ACTICOS Gmail inbox through FormSubmit's keyless relay.
    if (!notifyResult.sent && env.ENVIRONMENT === "production") {
      const fallback = await sendViaFormSubmit(notifyEmail, inquiry);
      if (fallback.sent || !notifyResult.error) notifyResult = fallback;
    }
  }

  return {
    ...userMail,
    notifySent: notifyResult.sent,
    notifyProvider: notifyResult.provider,
  };
}

export async function sendPasswordResetEmail(
  env: MailerEnv,
  input: { name: string; email: string; resetUrl: string },
): Promise<SendMailResult> {
  const safeName = escapeHtml(input.name || "there");
  const safeUrl = escapeHtml(input.resetUrl);

  return sendMail(env, {
    to: input.email,
    subject: "Reset your ACTICOS password",
    text: [
      `Hi ${input.name || "there"},`,
      "",
      "We received a request to reset your ACTICOS Sports and Events password.",
      "Open the link below to choose a new password. This link expires in 30 minutes:",
      input.resetUrl,
      "",
      "If you did not request this, you can safely ignore this email — your password will stay the same.",
      "",
      "Best regards,",
      "ACTICOS Sports and Events",
    ].join("\n"),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f6f6f4; padding: 24px; color: #0a0a0a;">
        <div style="background: #0a0a0a; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #b7f24d; font-weight: 700;">ACTICOS Sports and Events</p>
          <h1 style="margin: 8px 0 0; font-size: 22px; color: #ffffff;">Reset your password</h1>
        </div>
        <div style="background: #ffffff; padding: 24px; border: 1px solid #e7e7e3; border-top: 0; border-radius: 0 0 12px 12px;">
          <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.6; color: #334155;">Hi ${safeName},</p>
          <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #334155;">
            We received a request to change the password for your ACTICOS Sports and Events account.
            Click the button below to choose a new password. This link is valid for 30 minutes.
          </p>
          <a href="${safeUrl}" style="display: inline-block; background: #b7f24d; color: #0a0a0a; font-weight: 700; text-decoration: none; padding: 12px 22px; border-radius: 999px; font-size: 14px;">
            Change my password
          </a>
          <p style="margin: 18px 0 0; font-size: 12px; line-height: 1.6; color: #64748b;">
            Or copy and paste this link into your browser:<br />
            <a href="${safeUrl}" style="color: #0a0a0a; word-break: break-all;">${safeUrl}</a>
          </p>
          <p style="margin: 18px 0 0; font-size: 12px; line-height: 1.6; color: #64748b;">
            If you did not request this password change, you can safely ignore this email — your password will remain unchanged.
          </p>
          <p style="margin: 20px 0 0; font-size: 12px; color: #64748b;">
            ACTICOS Sports and Events · Mumbai, India
          </p>
        </div>
      </div>
    `,
  });
}
