import { draw, DrawError } from "./draw.js";
import { getSession, startLogin, finishLogin, logout, devLogin, devLoginEnabled } from "./auth.js";
import { createTransport, assignmentEmail, wishlistInviteEmail } from "./mailer.js";
import { loginPage, dashboardPage, eventPage, wishlistPage, notFoundPage } from "./views.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const html = (body, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });

function redirect(path, flash) {
  let location = path;
  if (flash) {
    const qs = new URLSearchParams(flash).toString();
    location += (path.includes("?") ? "&" : "?") + qs;
  }
  return new Response(null, { status: 303, headers: { Location: location } });
}

const newId = () => crypto.randomUUID();
const newToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
const WISHLIST_MAX = 2000;
const MAX_ITEMS = 10;
const ITEM_TEXT_MAX = 500;
const MAX_IMAGE_BYTES = 1_000_000;

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (err) {
      console.error(err);
      return html("<h1>Something went wrong</h1><p>Please go back and try again.</p>", 500);
    }
  },
};

async function route(request, env) {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method;

  if (method === "POST") {
    // Basic CSRF protection: only accept form posts from our own pages.
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return new Response("Forbidden", { status: 403 });
  }

  if (pathname === "/auth/login") return startLogin(request, env);
  if (pathname === "/auth/callback") {
    const result = await finishLogin(request, env);
    return result.response || html(loginPage(result.error, devLoginEnabled(request, env)), 400);
  }
  if (pathname === "/auth/dev" && method === "POST") return devLogin(request, env);
  if (pathname === "/logout" && method === "POST") return logout(request);

  const w = pathname.match(/^\/w\/([0-9a-f]{32})(\/.*)?$/);
  if (w) return wishlistRoute(request, env, w[1], w[2] || "", url);
  const img = pathname.match(/^\/img\/([0-9a-f]{32})$/);
  if (img && method === "GET") return serveImage(env, img[1]);

  const user = await getSession(request, env);
  if (!user) return html(loginPage(url.searchParams.get("err"), devLoginEnabled(request, env)));

  if (pathname === "/" && method === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT e.id, e.name, e.drawn_at, COUNT(p.id) AS count FROM events e
       LEFT JOIN participants p ON p.event_id = e.id
       WHERE e.owner_email = ? GROUP BY e.id ORDER BY e.created_at DESC`,
    )
      .bind(user.email)
      .all();
    return html(dashboardPage(user, results, url));
  }

  if (pathname === "/events" && method === "POST") {
    const form = await request.formData();
    const name = str(form, "name", 100);
    if (!name) return redirect("/", { err: "Give the event a name." });
    const id = newId();
    await env.DB.prepare("INSERT INTO events (id, owner_email, name) VALUES (?, ?, ?)")
      .bind(id, user.email, name)
      .run();
    return redirect(`/events/${id}`);
  }

  const m = pathname.match(/^\/events\/([0-9a-f-]{36})(\/.*)?$/);
  if (!m) return html("<h1>Not found</h1>", 404);
  const event = await env.DB.prepare("SELECT * FROM events WHERE id = ? AND owner_email = ?")
    .bind(m[1], user.email)
    .first();
  if (!event) return html("<h1>Not found</h1>", 404);
  return eventRoutes(request, env, user, event, m[2] || "", url);
}

async function eventRoutes(request, env, user, event, sub, url) {
  const base = `/events/${event.id}`;
  const method = request.method;
  const db = env.DB;

  if (sub === "" && method === "GET") {
    const [{ results: participants }, { results: pairs }] = await Promise.all([
      db
        .prepare(
          `SELECT p.*, (SELECT COUNT(*) FROM wishlist_items i WHERE i.participant_id = p.id) AS item_count
           FROM participants p WHERE p.event_id = ? ORDER BY p.created_at, p.name`,
        )
        .bind(event.id)
        .all(),
      db.prepare("SELECT a_id, b_id FROM pairs WHERE event_id = ?").bind(event.id).all(),
    ]);
    return html(eventPage(user, event, participants, pairs, url));
  }
  if (method !== "POST") return html("<h1>Not found</h1>", 404);

  const isForm = /form/.test(request.headers.get("Content-Type") || "");
  const form = isForm ? await request.formData() : new FormData();
  const drawnGuard = () => redirect(base, { err: "Names are already drawn. Reset the draw to change things." });

  switch (sub) {
    case "/settings": {
      const name = str(form, "name", 100);
      if (!name) return redirect(base, { err: "Give the event a name." });
      const matchByGender = event.drawn_at ? event.match_by_gender : form.get("match_by_gender") ? 1 : 0;
      await db
        .prepare("UPDATE events SET name = ?, budget = ?, exchange_date = ?, message = ?, match_by_gender = ? WHERE id = ?")
        .bind(name, str(form, "budget", 50), str(form, "exchange_date", 50), str(form, "message", 1000), matchByGender, event.id)
        .run();
      return redirect(base, { ok: "Settings saved." });
    }

    case "/participants": {
      if (event.drawn_at) return drawnGuard();
      const name = str(form, "name", 100);
      const email = (str(form, "email", 200) || "").toLowerCase();
      const gender = ["male", "female"].includes(form.get("gender")) ? form.get("gender") : null;
      if (!name || !EMAIL_RE.test(email)) return redirect(base, { err: "Enter a name and a valid email address." });
      const exists = await db.prepare("SELECT 1 FROM participants WHERE event_id = ? AND email = ?").bind(event.id, email).first();
      if (exists) return redirect(base, { err: `${email} is already in this event.` });
      await db
        .prepare("INSERT INTO participants (id, event_id, name, email, gender, token) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(newId(), event.id, name, email, gender, newToken())
        .run();
      return redirect(base, { ok: `${name} added.` });
    }

    case "/pairs": {
      if (event.drawn_at) return drawnGuard();
      const a = form.get("a");
      const b = form.get("b");
      if (!a || !b || a === b) return redirect(base, { err: "Pick two different people for a couple." });
      const { results } = await db
        .prepare(
          `SELECT id FROM participants WHERE event_id = ?1 AND id IN (?2, ?3)
           AND id NOT IN (SELECT a_id FROM pairs WHERE event_id = ?1 UNION SELECT b_id FROM pairs WHERE event_id = ?1)`,
        )
        .bind(event.id, a, b)
        .all();
      if (results.length !== 2) return redirect(base, { err: "Each person can only be in one couple." });
      await db.prepare("INSERT INTO pairs (event_id, a_id, b_id) VALUES (?, ?, ?)").bind(event.id, a, b).run();
      return redirect(base, { ok: "Couple added." });
    }

    case "/pairs/delete": {
      if (event.drawn_at) return drawnGuard();
      await db
        .prepare("DELETE FROM pairs WHERE event_id = ? AND a_id = ? AND b_id = ?")
        .bind(event.id, form.get("a"), form.get("b"))
        .run();
      return redirect(base, { ok: "Couple removed." });
    }

    case "/draw":
      return runDraw(env, event, base, url.origin);

    case "/invite-wishlists": {
      const { results: people } = await db.prepare("SELECT * FROM participants WHERE event_id = ?").bind(event.id).all();
      if (!people.length) return redirect(base, { err: "Add participants first." });
      const transport = createTransport(env);
      const from = env.MAIL_FROM || env.SMTP_USER;
      let sent = 0;
      try {
        for (const p of people) {
          try {
            await transport.sendMail(wishlistInviteEmail(event, p, `${url.origin}/w/${p.token}`, from));
            sent++;
          } catch (err) {
            console.error("invite failed", p.email, err);
          }
        }
      } finally {
        transport.close();
      }
      const failed = people.length - sent;
      return redirect(base, failed ? { err: `${sent} invite(s) sent, ${failed} failed. Check your SMTP settings.` } : { ok: `Wishlist invites sent to ${sent} people.` });
    }

    case "/resend-failed": {
      if (!event.drawn_at) return redirect(base);
      const { sent, failed } = await sendEmails(env, event, url.origin, "AND notified_at IS NULL");
      return redirect(base, failed ? { err: `${sent} sent, ${failed} failed. Check your SMTP settings and retry.` } : { ok: `${sent} email(s) sent.` });
    }

    case "/reset": {
      await db.batch([
        db.prepare("UPDATE participants SET assigned_to = NULL, notified_at = NULL, notify_error = NULL WHERE event_id = ?").bind(event.id),
        db.prepare("UPDATE events SET drawn_at = NULL WHERE id = ?").bind(event.id),
      ]);
      return redirect(base, { ok: "Draw reset. You can edit participants and draw again." });
    }

    case "/delete": {
      await db.batch([
        db.prepare("DELETE FROM pairs WHERE event_id = ?").bind(event.id),
        db.prepare("DELETE FROM wishlist_items WHERE event_id = ?").bind(event.id),
        db.prepare("DELETE FROM wishlist_images WHERE event_id = ?").bind(event.id),
        db.prepare("DELETE FROM participants WHERE event_id = ?").bind(event.id),
        db.prepare("DELETE FROM events WHERE id = ?").bind(event.id),
      ]);
      return redirect("/", { ok: `"${event.name}" deleted.` });
    }
  }

  const pm = sub.match(/^\/participants\/([0-9a-f-]{36})\/(delete|resend)$/);
  if (pm) {
    const [, pid, action] = pm;
    if (action === "delete") {
      if (event.drawn_at) return drawnGuard();
      await db.batch([
        db.prepare("DELETE FROM pairs WHERE event_id = ?1 AND (a_id = ?2 OR b_id = ?2)").bind(event.id, pid),
        db.prepare("DELETE FROM wishlist_items WHERE event_id = ? AND participant_id = ?").bind(event.id, pid),
        db.prepare("DELETE FROM wishlist_images WHERE event_id = ? AND participant_id = ?").bind(event.id, pid),
        db.prepare("DELETE FROM participants WHERE event_id = ? AND id = ?").bind(event.id, pid),
      ]);
      return redirect(base, { ok: "Participant removed." });
    }
    if (!event.drawn_at) return redirect(base);
    const { sent } = await sendEmails(env, event, url.origin, "AND id = ?", [pid]);
    return redirect(base, sent ? { ok: "Email sent again." } : { err: "Could not send that email. Check your SMTP settings." });
  }

  return html("<h1>Not found</h1>", 404);
}

async function runDraw(env, event, base, origin) {
  if (event.drawn_at) return redirect(base, { err: "Names are already drawn." });
  const db = env.DB;
  const [{ results: participants }, { results: pairs }] = await Promise.all([
    db.prepare("SELECT id, name, email, gender FROM participants WHERE event_id = ?").bind(event.id).all(),
    db.prepare("SELECT a_id, b_id FROM pairs WHERE event_id = ?").bind(event.id).all(),
  ]);

  let assignment;
  try {
    assignment = draw(participants, {
      pairs: pairs.map((p) => [p.a_id, p.b_id]),
      matchByGender: Boolean(event.match_by_gender),
    });
  } catch (err) {
    if (err instanceof DrawError) return redirect(base, { err: err.message });
    throw err;
  }

  // Claim the draw atomically so a double click can't draw twice.
  const claim = await db
    .prepare("UPDATE events SET drawn_at = datetime('now') WHERE id = ? AND drawn_at IS NULL")
    .bind(event.id)
    .run();
  if (!claim.meta.changes) return redirect(base, { err: "Names are already drawn." });

  await db.batch(
    [...assignment].map(([giver, receiver]) =>
      db.prepare("UPDATE participants SET assigned_to = ? WHERE id = ?").bind(receiver, giver),
    ),
  );

  const { sent, failed } = await sendEmails(env, event, origin);
  return redirect(
    base,
    failed
      ? { err: `Names drawn. ${sent} email(s) sent, ${failed} failed. Fix your SMTP settings and use "Retry unsent emails".` }
      : { ok: `Names drawn and ${sent} email(s) sent! 🎉` },
  );
}

async function sendEmails(env, event, origin, extraWhere = "", extraBinds = []) {
  const db = env.DB;
  const { results: givers } = await db
    .prepare(`SELECT * FROM participants WHERE event_id = ? AND assigned_to IS NOT NULL ${extraWhere}`)
    .bind(event.id, ...extraBinds)
    .all();
  const { results: all } = await db.prepare("SELECT id, name, wishlist FROM participants WHERE event_id = ?").bind(event.id).all();
  const { results: items } = await db
    .prepare("SELECT participant_id, description, url, image_id FROM wishlist_items WHERE event_id = ? ORDER BY created_at")
    .bind(event.id)
    .all();
  const names = new Map(all.map((p) => [p.id, { ...p, items: [] }]));
  for (const i of items) {
    names.get(i.participant_id)?.items.push({ ...i, image: i.image_id ? `${origin}/img/${i.image_id}` : null });
  }

  const transport = createTransport(env);
  const from = env.MAIL_FROM || env.SMTP_USER;
  let sent = 0;
  let failed = 0;
  try {
    for (const giver of givers) {
      try {
        await transport.sendMail(assignmentEmail(event, giver, names.get(giver.assigned_to), `${origin}/w/${giver.token}`, from));
        await db.prepare("UPDATE participants SET notified_at = datetime('now'), notify_error = NULL WHERE id = ?").bind(giver.id).run();
        sent++;
      } catch (err) {
        console.error("send failed", giver.email, err);
        await db
          .prepare("UPDATE participants SET notify_error = ? WHERE id = ?")
          .bind(String(err.message || err).slice(0, 300), giver.id)
          .run();
        failed++;
      }
    }
  } finally {
    transport.close();
  }
  return { sent, failed };
}

function str(form, key, max) {
  const v = form.get(key);
  if (typeof v !== "string") return null;
  const t = v.trim().slice(0, max);
  return t || null;
}

// Private page for a participant, opened from the link in their email. No login:
// the unguessable token in the URL is the key.
async function wishlistRoute(request, env, token, sub, url) {
  const db = env.DB;
  const me = await db.prepare("SELECT * FROM participants WHERE token = ?").bind(token).first();
  if (!me) return html(notFoundPage("This link is not valid anymore. Ask the organizer to send it again."), 404);
  const event = await db.prepare("SELECT * FROM events WHERE id = ?").bind(me.event_id).first();
  const self = `/w/${token}`;
  const isForm = /form/.test(request.headers.get("Content-Type") || "");

  if (request.method === "POST" && sub === "") {
    const form = isForm ? await request.formData() : new FormData();
    await db.prepare("UPDATE participants SET wishlist = ? WHERE id = ?").bind(str(form, "wishlist", WISHLIST_MAX), me.id).run();
    return redirect(self, { ok: "Your notes are saved. 🎁" });
  }

  if (request.method === "POST" && sub === "/items") {
    const form = isForm ? await request.formData() : new FormData();
    const { count } = await db.prepare("SELECT COUNT(*) AS count FROM wishlist_items WHERE participant_id = ?").bind(me.id).first();
    if (count >= MAX_ITEMS) return redirect(self, { err: `You can add up to ${MAX_ITEMS} items.` });
    const item = await readItem(form);
    if (item.error) return redirect(self, { err: item.error });
    if (!item.description && !item.url && !item.photo) {
      return redirect(self, { err: "Add a description, a link or a photo." });
    }
    const imageId = item.photo ? newToken() : null;
    const stmts = [];
    if (item.photo) {
      stmts.push(
        db
          .prepare("INSERT INTO wishlist_images (id, event_id, participant_id, mime, data) VALUES (?, ?, ?, ?, ?)")
          .bind(imageId, me.event_id, me.id, item.photo.mime, item.photo.bytes),
      );
    }
    stmts.push(
      db
        .prepare("INSERT INTO wishlist_items (id, event_id, participant_id, description, url, image_id) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(newToken(), me.event_id, me.id, item.description || "", item.url, imageId),
    );
    await db.batch(stmts);
    return redirect(self, { ok: "Item added to your wishlist. 🎁" });
  }

  const im = sub.match(/^\/items\/([0-9a-f]{32})(\/delete)?$/);
  if (request.method === "POST" && im) {
    const existing = await db
      .prepare("SELECT * FROM wishlist_items WHERE id = ? AND participant_id = ?")
      .bind(im[1], me.id)
      .first();
    if (!existing) return redirect(self, { err: "That item doesn't exist anymore." });
    const dropImage = existing.image_id
      ? [db.prepare("DELETE FROM wishlist_images WHERE id = ? AND participant_id = ?").bind(existing.image_id, me.id)]
      : [];

    if (im[2]) {
      await db.batch([...dropImage, db.prepare("DELETE FROM wishlist_items WHERE id = ?").bind(existing.id)]);
      return redirect(self, { ok: "Item removed." });
    }

    const form = isForm ? await request.formData() : new FormData();
    const item = await readItem(form);
    if (item.error) return redirect(self, { err: item.error });
    let imageId = existing.image_id;
    const stmts = [];
    if (item.photo || form.get("remove_photo")) {
      stmts.push(...dropImage);
      imageId = null;
    }
    if (item.photo) {
      imageId = newToken();
      stmts.push(
        db
          .prepare("INSERT INTO wishlist_images (id, event_id, participant_id, mime, data) VALUES (?, ?, ?, ?, ?)")
          .bind(imageId, me.event_id, me.id, item.photo.mime, item.photo.bytes),
      );
    }
    if (!item.description && !item.url && !imageId) {
      return redirect(self, { err: "An item needs a description, a link or a photo." });
    }
    stmts.push(
      db
        .prepare("UPDATE wishlist_items SET description = ?, url = ?, image_id = ? WHERE id = ?")
        .bind(item.description || "", item.url, imageId, existing.id),
    );
    await db.batch(stmts);
    return redirect(self, { ok: "Item updated." });
  }

  if (sub !== "") return html(notFoundPage("Page not found."), 404);

  const itemsOf = async (pid) =>
    (
      await db
        .prepare("SELECT id, description, url, image_id FROM wishlist_items WHERE participant_id = ? ORDER BY created_at")
        .bind(pid)
        .all()
    ).results;
  me.items = await itemsOf(me.id);
  let recipient = null;
  if (event.drawn_at && me.assigned_to) {
    recipient = await db.prepare("SELECT id, name, wishlist FROM participants WHERE id = ?").bind(me.assigned_to).first();
    recipient.items = await itemsOf(recipient.id);
  }
  return html(wishlistPage(event, me, recipient, url, { maxItems: MAX_ITEMS }));
}

/** Reads and validates the description, link and photo of a wishlist item form. */
async function readItem(form) {
  const description = str(form, "description", ITEM_TEXT_MAX);
  let link = str(form, "url", 1000);
  if (link) {
    if (!/^https?:\/\//i.test(link)) link = `https://${link}`;
    try {
      const u = new URL(link);
      if (!["http:", "https:"].includes(u.protocol) || !u.hostname.includes(".")) throw new Error();
      link = u.toString();
    } catch {
      return { error: "That link doesn't look right. Paste the full product address." };
    }
  }
  let photo = null;
  const file = form.get("photo");
  if (file && typeof file === "object" && file.size > 0) {
    if (file.size > MAX_IMAGE_BYTES) return { error: "That photo is too large (max 1 MB)." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = imageType(bytes);
    if (!mime) return { error: "Only JPEG, PNG, WebP or GIF photos are allowed." };
    photo = { bytes, mime };
  }
  return { description, url: link, photo };
}

// Image ids are unguessable, so only people with a link to a page that shows them can load them.
async function serveImage(env, id) {
  const row = await env.DB.prepare("SELECT mime, data FROM wishlist_images WHERE id = ?").bind(id).first();
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.mime,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}

/** Detects the image type from its first bytes; returns null for anything else. */
function imageType(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
