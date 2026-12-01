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
  lines.push("", "Keep it secret, and Happy New Year! 🎅❄️");

  const text = lines.join("\n");
  const row = (label, value) =>
    value ? `<p style="margin:6px 0;color:#1d2433"><b>${label}:</b> ${escapeHtml(value)}</p>` : "";
  const html = `<div style="background:#0b1a33;padding:28px 12px;font-family:Nunito,Segoe UI,Arial,sans-serif">
  <div style="max-width:480px;margin:auto;background:#ffffff;border-radius:16px;overflow:hidden;border-top:6px solid #c62828">
    <div style="background:#13284d;color:#f4c95d;text-align:center;padding:22px 16px">
      <div style="font-size:40px;line-height:1">🎄</div>
      <div style="font-size:24px;font-weight:800;margin-top:6px">${escapeHtml(event.name)}</div>
      <div style="color:#cfd9ea;font-size:13px;letter-spacing:2px;text-transform:uppercase;margin-top:4px">New Year Secret Santa</div>
    </div>
    <div style="padding:22px 24px;color:#1d2433">
      <p>Hi ${escapeHtml(giver.name)},</p>
      <p>The names have been drawn ✨ You are the Secret Santa for:</p>
      <p style="font-size:26px;font-weight:800;color:#1b6b3a;text-align:center;background:#f3faf5;border:2px dashed #b9d7c3;border-radius:12px;padding:14px;margin:18px 0">🎁 ${escapeHtml(receiver.name)}</p>
      ${row("Budget", event.budget)}
      ${row("Gift exchange", event.exchange_date)}
      ${event.message ? `<p style="white-space:pre-wrap;background:#fff8e6;border-radius:10px;padding:12px">${escapeHtml(event.message)}</p>` : ""}
      <p style="margin-top:20px">Keep it secret, and Happy New Year! 🎅❄️</p>
    </div>
  </div>
</div>`;

  return {
    from,
    to: { name: giver.name, address: giver.email },
    subject: `🎅 Your Secret Santa for ${event.name}`,
    text,
    html,
  };
}
