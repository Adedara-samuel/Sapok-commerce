import "server-only";
import nodemailer from "nodemailer";
import { db } from "../db";
import { env, integrations } from "../env";
import { TEMPLATES, type TemplateKey } from "./templates";
import { BRAND } from "@/lib/brand";

/**
 * Centralised notifications. Every message is recorded in the Notification table.
 * If no provider is configured the record is marked SKIPPED — we never claim a
 * message was delivered when it was not.
 */

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
function mailer() {
  if (!integrations().email) return null;
  if (!transport) {
    const e = env();
    transport = nodemailer.createTransport({
      host: e.SMTP_HOST,
      port: e.SMTP_PORT,
      secure: e.SMTP_SECURE === "true",
      auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASSWORD } : undefined,
    });
  }
  return transport;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function render(tpl: string, vars: Record<string, string | number>) {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => String(vars[k] ?? ""));
}

function layoutHtml(subject: string, bodyText: string, brand: string, cta?: { label: string; url: string }) {
  const paragraphs = bodyText
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.6">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const button = cta
    ? `<p style="margin:24px 0"><a href="${escapeHtml(cta.url)}" style="background:#0b7a63;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(cta.label)}</a></p><p style="font-size:12px;color:#6b7280">Or paste this link into your browser:<br>${escapeHtml(cta.url)}</p>`
    : "";
  // Oja's own emails carry the logo (PNG: email clients block SVG); vendor emails show the store's name.
  const isPlatform = brand === BRAND.full;
  const header = isPlatform
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:24px"><tr><td style="vertical-align:middle"><img src="${escapeHtml(env().APP_URL)}/apple-icon.png" width="36" height="36" alt="" style="display:block;border-radius:9px"></td><td style="vertical-align:middle;padding-left:10px"><span style="font-size:22px;font-weight:800;letter-spacing:-.02em;color:#0e1512">oja</span> <span style="font-size:10px;font-weight:700;letter-spacing:.16em;color:#6a7570">BY SAPOK</span></td></tr></table>`
    : `<div style="font-weight:700;letter-spacing:.04em;margin-bottom:24px">${escapeHtml(brand)}</div>`;
  return `<!doctype html><html><body style="margin:0;background:#f4f6f5;font-family:'Plus Jakarta Sans',Segoe UI,Arial,sans-serif;color:#111827"><div style="max-width:560px;margin:32px auto;background:#fff;border:1px solid #e5e7eb;border-top:4px solid #0a8f74;border-radius:12px;padding:32px">${header}<h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(subject)}</h1>${paragraphs}${button}<hr style="border:none;border-top:1px solid #e5e7eb;margin:28px 0 12px"><div style="font-size:12px;color:#6b7280">Powered by <strong style="color:#0a8f74">Oja</strong> · a <a href="https://sapoktech.xyz" style="color:#6b7280">SAPOK TECH</a> product</div></div></body></html>`;
}

export async function notify(opts: {
  template: TemplateKey;
  to: string;
  vars: Record<string, string | number>;
  tenantId?: string | null;
  brand?: string;
  cta?: { label: string; url: string };
  audience?: string;
}) {
  const t = TEMPLATES[opts.template];
  const subject = render(t.subject, opts.vars);
  const body = render(t.body, opts.vars);
  const record = await db.notification.create({
    data: {
      tenantId: opts.tenantId ?? null,
      channel: "EMAIL",
      templateKey: opts.template,
      recipient: opts.to,
      subject,
      body: opts.cta ? `${body}\n\n${opts.cta.label}: ${opts.cta.url}` : body,
      audience: opts.audience ?? null,
      status: "QUEUED",
    },
  });

  const m = mailer();
  if (!m) {
    await db.notification.update({ where: { id: record.id }, data: { status: "SKIPPED", error: "Email provider not configured (SMTP_HOST unset)" } });
    if (env().NODE_ENV !== "production") console.info(`[email:skipped] ${opts.template} → ${opts.to}${opts.cta ? ` | ${opts.cta.url}` : ""}`);
    return { delivered: false as const, id: record.id };
  }
  try {
    const info = await m.sendMail({
      from: env().EMAIL_FROM,
      to: opts.to,
      subject,
      text: opts.cta ? `${body}\n\n${opts.cta.label}: ${opts.cta.url}` : body,
      html: layoutHtml(subject, body, opts.brand ?? "Oja by SAPOK", opts.cta),
    });
    await db.notification.update({ where: { id: record.id }, data: { status: "SENT", sentAt: new Date(), providerRef: info.messageId } });
    return { delivered: true as const, id: record.id };
  } catch (e) {
    await db.notification.update({ where: { id: record.id }, data: { status: "FAILED", error: (e as Error).message.slice(0, 500) } });
    return { delivered: false as const, id: record.id };
  }
}

/** In-app notification for dashboards (vendor bell / customer account). */
export async function notifyInApp(opts: { audience: string; tenantId?: string | null; title: string; body: string; templateKey?: string }) {
  await db.notification.create({
    data: {
      tenantId: opts.tenantId ?? null,
      channel: "IN_APP",
      templateKey: opts.templateKey ?? "in_app",
      recipient: opts.audience,
      audience: opts.audience,
      subject: opts.title,
      body: opts.body,
      status: "SENT",
      sentAt: new Date(),
    },
  });
}

/**
 * WhatsApp integration boundary. No provider is wired yet; calls are recorded as
 * SKIPPED so the integration can be added behind this function later.
 */
export async function notifyWhatsapp(opts: { to: string; body: string; tenantId?: string | null; templateKey: string }) {
  await db.notification.create({
    data: {
      tenantId: opts.tenantId ?? null,
      channel: "WHATSAPP",
      templateKey: opts.templateKey,
      recipient: opts.to,
      body: opts.body,
      status: "SKIPPED",
      error: integrations().whatsapp ? "WhatsApp adapter not implemented for the configured provider" : "WhatsApp provider not configured",
    },
  });
}
