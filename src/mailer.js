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
  lines.push("", receiver.wishlist ? `${receiver.name}'s wishlist:\n${receiver.wishlist}` : `${receiver.name} hasn't written a wishlist yet.`);
  for (const src of receiver.images || []) lines.push(`Photo: ${src}`);
  if (event.message) lines.push("", event.message);
  lines.push(
    "",
    `Your private Secret Santa page (latest wishlist, and where you can write your own): ${link}`,
    "",
    "Keep it secret, and Happy New Year! 🎅❄️",
  );

  const row = (label, value) =>
    value ? `<p style="margin:6px 0;color:#1d2433"><b>${label}:</b> ${escapeHtml(value)}</p>` : "";
  const photos = (receiver.images || []).length
    ? `<div style="margin:10px 0 16px">${receiver.images
        .map(
          (src) =>
            `<a href="${escapeHtml(src)}"><img src="${escapeHtml(src)}" width="130" height="130" alt="Wishlist photo" style="width:130px;height:130px;object-fit:cover;border-radius:10px;margin:0 6px 6px 0;border:1px solid #dfe6f1"></a>`,
        )
        .join("")}</div>`
    : "";
  const wishlist = receiver.wishlist
    ? `<div style="background:#f3f6fb;border-left:4px solid #f4c95d;border-radius:10px;padding:12px 14px;margin:16px 0">
        <div style="font-weight:800;margin-bottom:6px">📝 ${escapeHtml(receiver.name)}'s wishlist</div>
        <div style="white-space:pre-wrap">${linkify(receiver.wishlist)}</div></div>`
    : photos
      ? `<div style="font-weight:800;margin:16px 0 6px">📸 ${escapeHtml(receiver.name)}'s wishlist</div>`
      : `<p style="color:#5d6b82">📝 ${escapeHtml(receiver.name)} hasn't written a wishlist yet. Check your page later, it always shows the latest one.</p>`;
  const html = shell(
    event,
    `<p>Hi ${escapeHtml(giver.name)},</p>
      <p>The names have been drawn ✨ You are the Secret Santa for:</p>
      <p style="font-size:26px;font-weight:800;color:#1b6b3a;text-align:center;background:#f3faf5;border:2px dashed #b9d7c3;border-radius:12px;padding:14px;margin:18px 0">🎁 ${escapeHtml(receiver.name)}</p>
      ${row("Budget", event.budget)}
      ${row("Gift exchange", event.exchange_date)}
      ${wishlist}
      ${photos}
      ${event.message ? `<p style="white-space:pre-wrap;background:#fff8e6;border-radius:10px;padding:12px">${escapeHtml(event.message)}</p>` : ""}
      ${button(link, "Open my Secret Santa page")}
      <p style="font-size:13px;color:#5d6b82;text-align:center">On your page you'll always see ${escapeHtml(receiver.name)}'s latest wishlist, and you can write your own. Don't share the link.</p>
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
      <p>Tell your Secret Santa what you'd like to get. It can be ideas, sizes, links, or things you definitely don't want.</p>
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
