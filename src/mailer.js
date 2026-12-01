// Sends assignment emails over SMTP with Nodemailer.
// Runs on Cloudflare Workers thanks to the nodejs_compat flag (node:net / node:tls).
// Note: Cloudflare blocks outbound port 25, so use 465 (implicit TLS) or 587 (STARTTLS).
import nodemailer from "nodemailer";
import { escapeHtml, linkify } from "./views.js";

export function createTransport(env) {
  // Development: SMTP_HOST=console prints emails to the terminal instead of sending them.
  if (env.SMTP_HOST === "console") {
    return {
      async sendMail(msg) {
        console.log(`\n📧 To: ${msg.to.name} <${msg.to.address}>\nSubject: ${msg.subject}\n\n${msg.text}\n`);
        return {};
      },
      close() {},
    };
  }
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

const button = (href, label) =>
  `<p style="text-align:center;margin:22px 0"><a href="${escapeHtml(href)}" style="background:#c62828;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px;display:inline-block">${label}</a></p>`;

function shell(event, body) {
  return `<div style="background:#0b1a33;padding:28px 12px;font-family:Nunito,Segoe UI,Arial,sans-serif">
  <div style="max-width:480px;margin:auto;background:#ffffff;border-radius:16px;overflow:hidden;border-top:6px solid #c62828">
    <div style="background:#13284d;color:#f4c95d;text-align:center;padding:22px 16px">
      <div style="font-size:40px;line-height:1">🎄</div>
      <div style="font-size:24px;font-weight:800;margin-top:6px">${escapeHtml(event.name)}</div>
      <div style="color:#cfd9ea;font-size:13px;letter-spacing:2px;text-transform:uppercase;margin-top:4px">New Year Secret Santa</div>
    </div>
    <div style="padding:22px 24px;color:#1d2433">${body}</div>
  </div>
</div>`;
}

export function assignmentEmail(event, giver, receiver, link, from) {
  const lines = [
    `Hi ${giver.name},`,
    "",
    `The names for "${event.name}" have been drawn.`,
    "",
    `You are the Secret Santa for: ${receiver.name}`,
  ];
  if (event.budget) lines.push(`Budget: ${event.budget}`);
  if (event.exchange_date) lines.push(`Gift exchange: ${event.exchange_date}`);
  const items = receiver.items || [];
  if (items.length) {
    lines.push("", `${receiver.name}'s wishlist:`);
    for (const i of items) lines.push(`- ${i.description || "(photo)"}${i.url ? ` ${i.url}` : ""}${i.image ? ` [photo: ${i.image}]` : ""}`);
  }
  if (receiver.wishlist) lines.push("", `Notes from ${receiver.name}:`, receiver.wishlist);
  if (!items.length && !receiver.wishlist) lines.push("", `${receiver.name} hasn't added anything to their wishlist yet.`);
  if (event.message) lines.push("", event.message);
  lines.push(
    "",
    `Your private Secret Santa page (latest wishlist, and where you can write your own): ${link}`,
    "",
    "Keep it secret, and Happy New Year! 🎅❄️",
  );

  const row = (label, value) =>
    value ? `<p style="margin:6px 0;color:#1d2433"><b>${label}:</b> ${escapeHtml(value)}</p>` : "";
  // One card per item: big photo, description and a "View product" button.
  const itemRows = items
    .map((i) => {
      const host = i.url ? new URL(i.url).hostname.replace(/^www\./, "") : "";
      const photo = i.image
        ? `<a href="${escapeHtml(i.image)}"><img src="${escapeHtml(i.image)}" width="400" alt="" style="width:100%;max-width:400px;max-height:260px;object-fit:cover;display:block;border-radius:12px 12px 0 0"></a>`
        : "";
      return `<div style="border:1px solid #dfe6f1;border-radius:12px;margin:12px 0;background:#ffffff;overflow:hidden">
        ${photo}
        <div style="padding:12px 14px">
          ${i.description ? `<div style="font-weight:700;font-size:15px;white-space:pre-wrap">${i.image ? "" : "🎁 "}${escapeHtml(i.description)}</div>` : ""}
          ${
            i.url
              ? `<a href="${escapeHtml(i.url)}" style="display:inline-block;margin-top:10px;background:#1b6b3a;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none;padding:8px 14px;border-radius:999px">View on ${escapeHtml(host)} ↗</a>`
              : ""
          }
        </div>
      </div>`;
    })
    .join("");
  const wishlist =
    items.length || receiver.wishlist
      ? `<div style="background:#f3f6fb;border-radius:14px;padding:14px;margin:16px 0">
        <div style="font-weight:800;font-size:16px">📝 ${escapeHtml(receiver.name)}'s wishlist${items.length ? ` (${items.length} item${items.length === 1 ? "" : "s"})` : ""}</div>
        ${itemRows}
        ${receiver.wishlist ? `<div style="margin-top:8px;color:#5d6b82;font-size:13px">Notes:</div><div style="white-space:pre-wrap">${linkify(receiver.wishlist)}</div>` : ""}
      </div>`
      : `<p style="color:#5d6b82">📝 ${escapeHtml(receiver.name)} hasn't added anything to their wishlist yet. Check your page later, it always shows the latest version.</p>`;
  const html = shell(
    event,
    `<p>Hi ${escapeHtml(giver.name)},</p>
      <p>The names have been drawn ✨ You are the Secret Santa for:</p>
      <p style="font-size:26px;font-weight:800;color:#1b6b3a;text-align:center;background:#f3faf5;border:2px dashed #b9d7c3;border-radius:12px;padding:14px;margin:18px 0">🎁 ${escapeHtml(receiver.name)}</p>
      ${row("Budget", event.budget)}
      ${row("Gift exchange", event.exchange_date)}
      ${wishlist}
      ${event.message ? `<p style="white-space:pre-wrap;background:#fff8e6;border-radius:10px;padding:12px">${escapeHtml(event.message)}</p>` : ""}
      ${button(link, "Open my Secret Santa page")}
      <p style="font-size:13px;color:#5d6b82;text-align:center">On your page you'll always see ${escapeHtml(receiver.name)}'s latest wishlist, and you can fill in your own. Don't share the link.</p>
      <p style="margin-top:20px">Keep it secret, and Happy New Year! 🎅❄️</p>`,
  );

  return {
    from,
    to: { name: giver.name, address: giver.email },
    subject: `🎅 Your Secret Santa for ${event.name}`,
    text: lines.join("\n"),
    html,
  };
}

export function wishlistInviteEmail(event, participant, link, from) {
  const text = [
    `Hi ${participant.name},`,
    "",
    `You're in the Secret Santa "${event.name}"! 🎄`,
    "Tell your Secret Santa what you'd like to get. Write your wishlist here:",
    link,
    "",
    "Your Secret Santa will see it in their email after the names are drawn, and on their page any time after that.",
    "Don't share this link, it's just for you.",
  ].join("\n");
  const html = shell(
    event,
    `<p>Hi ${escapeHtml(participant.name)},</p>
      <p>You're in the Secret Santa <b>${escapeHtml(event.name)}</b>! 🎄</p>
      <p>Tell your Secret Santa what you'd like to get. Add items with a description, a link to the product and a photo.</p>
      ${button(link, "📝 Write my wishlist")}
      <p style="font-size:13px;color:#5d6b82;text-align:center">Your Secret Santa will see it once the names are drawn. You can change it any time. Don't share this link, it's just for you.</p>`,
  );
  return {
    from,
    to: { name: participant.name, address: participant.email },
    subject: `📝 Write your wishlist for ${event.name}`,
    text,
    html,
  };
}
