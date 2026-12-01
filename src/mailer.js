// Sends assignment emails over SMTP with Nodemailer.
// Runs on Cloudflare Workers thanks to the nodejs_compat flag (node:net / node:tls).
// Note: Cloudflare blocks outbound port 25, so use 465 (implicit TLS) or 587 (STARTTLS).
import nodemailer from "nodemailer";
import { escapeHtml } from "./views.js";

export function createTransport(env) {
  const port = Number(env.SMTP_PORT || 465);
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    // Reuse a single connection for the whole batch.
    pool: true,
    maxConnections: 1,
  });
}

export function assignmentEmail(event, giver, receiver, from) {
  const lines = [
    `Hi ${giver.name},`,
    "",
    `The names for "${event.name}" have been drawn.`,
    "",
    `You are the Secret Santa for: ${receiver.name}`,
  ];
  if (event.budget) lines.push(`Budget: ${event.budget}`);
  if (event.exchange_date) lines.push(`Gift exchange: ${event.exchange_date}`);
  if (event.message) lines.push("", event.message);
  lines.push("", "Keep it secret! 🎅");

  const text = lines.join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px;border-radius:12px;background:#fff7f0">
  <h2 style="color:#b91c1c;margin-top:0">🎁 ${escapeHtml(event.name)}</h2>
  <p>Hi ${escapeHtml(giver.name)},</p>
  <p>The names have been drawn. You are the Secret Santa for:</p>
  <p style="font-size:24px;font-weight:bold;color:#166534">${escapeHtml(receiver.name)}</p>
  ${event.budget ? `<p><b>Budget:</b> ${escapeHtml(event.budget)}</p>` : ""}
  ${event.exchange_date ? `<p><b>Gift exchange:</b> ${escapeHtml(event.exchange_date)}</p>` : ""}
  ${event.message ? `<p style="white-space:pre-wrap">${escapeHtml(event.message)}</p>` : ""}
  <p>Keep it secret! 🎅</p>
</div>`;

  return {
    from,
    to: { name: giver.name, address: giver.email },
    subject: `🎅 Your Secret Santa for ${event.name}`,
    text,
    html,
  };
}
