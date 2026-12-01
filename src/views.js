// Server-rendered HTML pages.

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
const e = escapeHtml;

/** Escapes text and turns http(s) links into clickable links. */
export function linkify(text) {
  return escapeHtml(text).replace(
    /https?:\/\/[^\s<]+[^\s<.,;:!?)"'\]]/g,
    (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`,
  );
}

const STYLE = `
:root{
  --night:#0b1a33;--night2:#13284d;--red:#c62828;--red-dark:#8e1b1b;--green:#1b6b3a;--green-dark:#124d29;
  --gold:#f4c95d;--snow:#f8fbff;--card:#fffffff7;--ink:#1d2433;--muted:#5d6b82;--border:#dfe6f1
}
*{box-sizing:border-box}
html{background:var(--night)}
body{margin:0;min-height:100vh;font-family:"Nunito",system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);
  background:radial-gradient(ellipse at top,#1f3d6e 0%,var(--night2) 40%,var(--night) 100%) fixed;position:relative;overflow-x:hidden}
/* Falling snow: two layers of dots drifting down */
body::before,body::after{content:"";position:fixed;inset:-100vh 0 0 0;height:200vh;pointer-events:none;z-index:0;
  background-image:radial-gradient(2px 2px at 20px 30px,#fff,transparent),radial-gradient(2px 2px at 140px 80px,#fff,transparent),
  radial-gradient(3px 3px at 90px 160px,#ffffffcc,transparent),radial-gradient(2px 2px at 200px 220px,#fff,transparent),
  radial-gradient(3px 3px at 260px 40px,#ffffffaa,transparent);background-size:300px 260px;animation:snow 22s linear infinite;opacity:.8}
body::after{background-size:420px 380px;animation-duration:34s;opacity:.5;filter:blur(1px)}
@keyframes snow{from{transform:translateY(0)}to{transform:translateY(100vh)}}
@media (prefers-reduced-motion:reduce){body::before,body::after{animation:none}}
header,main,footer{position:relative;z-index:1}
header{padding:16px 24px 26px;display:flex;justify-content:space-between;align-items:center;color:var(--snow)}
header .brand{font-family:"Mountains of Christmas",cursive;font-size:2rem;font-weight:700;color:var(--gold);text-decoration:none;text-shadow:0 2px 12px #f4c95d55}
header .user{font-size:.9rem;color:#cfd9ea;display:flex;gap:10px;align-items:center}
/* Garland of blinking lights under the header */
.garland{position:absolute;left:0;right:0;bottom:4px;height:18px;display:flex;justify-content:space-around;
  background:linear-gradient(transparent 6px,#2c3e2a 6px,#2c3e2a 8px,transparent 8px)}
.garland i{width:10px;height:14px;border-radius:50%;margin-top:6px;background:var(--c);box-shadow:0 0 10px 2px var(--c);animation:blink 1.6s ease-in-out infinite;animation-delay:var(--d)}
@keyframes blink{50%{opacity:.35;box-shadow:none}}
main{max-width:880px;margin:20px auto 40px;padding:0 16px}
main>p a,a.back{color:var(--gold);text-decoration:none}
.card{background:var(--card);backdrop-filter:blur(6px);border-radius:16px;padding:22px;margin-bottom:22px;position:relative;
  box-shadow:0 10px 30px #00000040;border-top:6px solid transparent;
  border-image:repeating-linear-gradient(45deg,var(--red) 0 12px,#fff 12px 24px) 6 0 0 0}
.page-title{font-family:"Mountains of Christmas",cursive;color:var(--snow);font-size:2.6rem;margin:6px 0 18px;text-shadow:0 3px 14px #0008}
h1,h2{margin-top:0}
h1{font-family:"Mountains of Christmas",cursive;font-size:2.2rem;color:var(--red-dark)}
h2{font-size:1.2rem;color:var(--green-dark);display:flex;align-items:center;gap:8px}
label{display:block;font-size:.85rem;color:var(--muted);margin-bottom:4px;font-weight:600}
input,select,textarea{width:100%;padding:9px 11px;border:1px solid var(--border);border-radius:10px;font:inherit;background:#fff}
input:focus,select:focus,textarea:focus{outline:2px solid var(--gold);border-color:var(--gold)}
textarea{min-height:70px}
.row{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end}
.row>div{flex:1;min-width:150px}
button,.btn{background:linear-gradient(180deg,#d33a3a,var(--red));color:#fff;border:0;border-radius:999px;padding:10px 20px;font:inherit;font-weight:700;
  cursor:pointer;text-decoration:none;display:inline-block;box-shadow:0 3px 0 var(--red-dark);transition:transform .1s}
button:hover,.btn:hover{transform:translateY(-1px)}
button:active,.btn:active{transform:translateY(2px);box-shadow:none}
button.secondary{background:#fff;color:var(--green-dark);border:1px solid #b9d7c3;box-shadow:none}
button.danger{background:#fff;color:var(--red);border:1px solid #f3c1c1;box-shadow:none}
button.small{padding:5px 12px;font-size:.85rem}
.btn.google{background:#fff;color:var(--ink);box-shadow:0 3px 0 #c9d3e3;border:1px solid var(--border)}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;padding:9px 6px;border-bottom:1px dashed var(--border);font-size:.95rem}
th{color:var(--muted);font-weight:700;font-size:.75rem;text-transform:uppercase;letter-spacing:.04em}
.flash{padding:12px 16px;border-radius:12px;margin-bottom:16px;font-weight:600;box-shadow:0 6px 20px #0003}
.flash.ok{background:#e3f5e9;color:var(--green-dark)}
.flash.err{background:#fde7e7;color:var(--red-dark)}
.muted{color:var(--muted)}
.check{display:flex;gap:8px;align-items:center;color:var(--ink);font-size:.95rem;font-weight:500}
.check input{width:auto;accent-color:var(--green)}
.badge{font-size:.8rem;padding:2px 10px;border-radius:999px;background:#eef2f7}
.badge.ok{background:#e3f5e9;color:var(--green-dark)}
.badge.err{background:#fde7e7;color:var(--red-dark)}
ul.events{list-style:none;padding:0;margin:0}
ul.events li{padding:12px 4px;border-bottom:1px dashed var(--border);display:flex;justify-content:space-between;gap:12px}
ul.events a{color:var(--red-dark);font-weight:700;text-decoration:none}
ul.events a::before{content:"🎄 "}
form.inline{display:inline}
summary{cursor:pointer}
.wish{white-space:pre-wrap;background:#f3f6fb;border-left:4px solid var(--gold);border-radius:10px;padding:12px 14px}
.wish a{color:var(--red-dark)}
.gallery{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
.gallery figure{margin:0;position:relative}
.gallery img{width:140px;height:140px;object-fit:cover;border-radius:12px;border:3px solid #fff;box-shadow:0 3px 10px #0003;display:block}
.gallery form{position:absolute;top:6px;right:6px}
.gallery form button{padding:2px 9px;border-radius:999px;font-size:.8rem;box-shadow:none}
.hero{text-align:center;padding:48px 24px}
.hero .tree{font-size:4rem;line-height:1;filter:drop-shadow(0 4px 12px #f4c95d66)}
.hero h1{font-size:3rem;margin:12px 0 4px}
.hero .year{color:var(--gold);font-weight:800;letter-spacing:.3em;text-transform:uppercase;font-size:.8rem;margin-bottom:16px;
  background:var(--night);display:inline-block;padding:4px 14px;border-radius:999px}
footer{text-align:center;color:#8fa3c4;font-size:.85rem;padding:0 0 28px}
`;

const LIGHTS = ["#ff4d4d", "#f4c95d", "#3ddc84", "#4dabff", "#ff7ad9"];
const garland = () =>
  `<div class="garland">${Array.from(
    { length: 24 },
    (_, i) => `<i style="--c:${LIGHTS[i % LIGHTS.length]};--d:${((i * 0.37) % 1.6).toFixed(2)}s"></i>`,
  ).join("")}</div>`;

function layout(title, body, user) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="same-origin">
<title>${e(title)}</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🎄</text></svg>">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Mountains+of+Christmas:wght@700&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${STYLE}</style></head><body>
<header><a class="brand" href="/">🎅 Secret Santa</a>${
    user
      ? `<span class="user">${e(user.email)} <form class="inline" method="post" action="/logout"><button class="small secondary">Sign out</button></form></span>`
      : ""
  }${garland()}</header>
<main>${body}</main>
<footer>❄️ Happy New Year! ❄️</footer></body></html>`;
}

function flash(url) {
  const ok = url.searchParams.get("ok");
  const err = url.searchParams.get("err");
  return (ok ? `<div class="flash ok">${e(ok)}</div>` : "") + (err ? `<div class="flash err">${e(err)}</div>` : "");
}

export function loginPage(error, devLogin = false) {
  return layout(
    "Secret Santa",
    `<div class="card hero">
  <div class="tree">🎄</div>
  <h1>Secret Santa</h1>
  <div class="year">✨ New Year gift exchange ✨</div>
  <p class="muted">Add your friends, draw names, and everyone gets a festive email with who they're buying a gift for.</p>
  ${error ? `<div class="flash err">${e(error)}</div>` : ""}
  <a class="btn google" href="/auth/login"><svg width="18" height="18" viewBox="0 0 48 48" style="vertical-align:-3px;margin-right:8px"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Sign in with Google</a>
  ${
    devLogin
      ? `<form method="post" action="/auth/dev" style="margin:28px auto 0;max-width:380px;padding-top:20px;border-top:1px dashed var(--border)">
  <p class="muted" style="margin-top:0">🛠️ Development login (localhost only)</p>
  <div class="row"><div><input name="email" type="email" required placeholder="any@email.com" value="dev@example.com"></div><div style="flex:0"><button class="secondary">Sign in</button></div></div>
</form>`
      : ""
  }
</div>`,
  );
}

export function dashboardPage(user, events, url) {
  const list = events.length
    ? `<ul class="events">${events
        .map(
          (ev) =>
            `<li><a href="/events/${e(ev.id)}">${e(ev.name)}</a><span class="muted">${ev.count} people · ${
              ev.drawn_at ? "drawn" : "not drawn yet"
            }</span></li>`,
        )
        .join("")}</ul>`
    : `<p class="muted">No events yet. Create your first one below.</p>`;
  return layout(
    "Your events",
    `${flash(url)}
<h1 class="page-title">Your gift exchanges</h1><div class="card">${list}</div>
<div class="card"><h2>✨ New event</h2>
<form method="post" action="/events">
  <div class="row"><div><label>Name</label><input name="name" required maxlength="100" placeholder="Family New Year 2027"></div></div>
  <p><button>Create event</button></p>
</form></div>`,
    user,
  );
}

const genderLabel = (g) => (g === "male" ? "Male" : g === "female" ? "Female" : "—");

export function eventPage(user, event, participants, pairs, url) {
  const drawn = Boolean(event.drawn_at);
  const byId = new Map(participants.map((p) => [p.id, p]));
  const partnerOf = new Map();
  for (const pr of pairs) {
    partnerOf.set(pr.a_id, pr.b_id);
    partnerOf.set(pr.b_id, pr.a_id);
  }
  const base = `/events/${e(event.id)}`;

  const settings = `<div class="card"><h2>⚙️ Settings</h2>
<form method="post" action="${base}/settings">
  <div class="row">
    <div><label>Event name</label><input name="name" required maxlength="100" value="${e(event.name)}"></div>
    <div><label>Budget</label><input name="budget" maxlength="50" value="${e(event.budget)}" placeholder="€30"></div>
    <div><label>Gift exchange date</label><input name="exchange_date" maxlength="50" value="${e(event.exchange_date)}" placeholder="31 December"></div>
  </div>
  <p><label>Message for everyone (optional)</label><textarea name="message" maxlength="1000">${e(event.message)}</textarea></p>
  <p><label class="check"><input type="checkbox" name="match_by_gender" value="1" ${event.match_by_gender ? "checked" : ""} ${drawn ? "disabled" : ""}> Match by gender (males give to males, females give to females)</label></p>
  <p><button class="secondary">Save settings</button></p>
</form></div>`;

  const rows = participants
    .map((p) => {
      const partner = partnerOf.get(p.id);
      let status = "";
      if (drawn) {
        status = p.notified_at
          ? `<span class="badge ok">Email sent</span>`
          : p.notify_error
            ? `<span class="badge err" title="${e(p.notify_error)}">Failed</span>`
            : `<span class="badge">Not sent</span>`;
      }
      const actions = drawn
        ? `<form class="inline" method="post" action="${base}/participants/${e(p.id)}/resend"><button class="small secondary">Resend</button></form>`
        : `<form class="inline" method="post" action="${base}/participants/${e(p.id)}/delete"><button class="small danger">Remove</button></form>`;
      return `<tr><td>${e(p.name)}</td><td>${e(p.email)}</td><td>${genderLabel(p.gender)}</td><td>${
        partner ? e(byId.get(partner)?.name) : '<span class="muted">—</span>'
      }</td>${drawn ? `<td>${status}</td>` : ""}<td style="text-align:right">${actions}</td></tr>`;
    })
    .join("");

  const addForm = drawn
    ? ""
    : `<form method="post" action="${base}/participants" style="margin-top:16px">
  <div class="row">
    <div><label>Name</label><input name="name" required maxlength="100"></div>
    <div><label>Email</label><input name="email" type="email" required maxlength="200"></div>
    <div style="max-width:140px"><label>Gender</label><select name="gender"><option value="">—</option><option value="male">Male</option><option value="female">Female</option></select></div>
    <div style="flex:0"><button>Add</button></div>
  </div>
</form>`;

  const people = `<div class="card"><h2>🧑‍🎄 Participants (${participants.length})</h2>
${
  participants.length
    ? `<table><tr><th>Name</th><th>Email</th><th>Gender</th><th>Partner</th>${drawn ? "<th>Status</th>" : ""}<th></th></tr>${rows}</table>`
    : `<p class="muted">Nobody yet. Add your friends below.</p>`
}
${addForm}</div>`;

  const withWishlist = participants.filter((p) => p.wishlist || p.image_count).length;
  const wishlists = participants.length
    ? `<div class="card"><h2>📝 Wishlists (${withWishlist} of ${participants.length})</h2>
<p class="muted">Each Santa gets their recipient's wishlist in the email, plus a private link that always shows the latest version. Friends write their own through that link. You only see who has written one, not what's in it.</p>
<form method="post" action="${base}/invite-wishlists" onsubmit="return confirm('Email all ${participants.length} participants a private link to write their wishlist?')" style="margin-bottom:12px"><button class="secondary">✉️ Invite everyone to write a wishlist</button></form>
<table>${participants
        .map(
          (p) =>
            `<tr><td>${e(p.name)}</td><td style="text-align:right">${
              p.wishlist || p.image_count
                ? `<span class="badge ok">Written${p.image_count ? ` · ${p.image_count} 📸` : ""}</span>`
                : '<span class="badge">Not yet</span>'
            }</td></tr>`,
        )
        .join("")}</table></div>`
    : "";

  const single = participants.filter((p) => !partnerOf.has(p.id));
  const options = single.map((p) => `<option value="${e(p.id)}">${e(p.name)}</option>`).join("");
  const couples = drawn
    ? ""
    : `<div class="card"><h2>💞 Couples</h2>
<p class="muted">People in a couple will never draw each other.</p>
${
  pairs.length
    ? `<table>${pairs
        .map(
          (pr) =>
            `<tr><td>${e(byId.get(pr.a_id)?.name)} ❤️ ${e(byId.get(pr.b_id)?.name)}</td><td style="text-align:right"><form class="inline" method="post" action="${base}/pairs/delete"><input type="hidden" name="a" value="${e(pr.a_id)}"><input type="hidden" name="b" value="${e(pr.b_id)}"><button class="small danger">Remove</button></form></td></tr>`,
        )
        .join("")}</table>`
    : ""
}
${
  single.length >= 2
    ? `<form method="post" action="${base}/pairs" style="margin-top:12px"><div class="row">
  <div><label>Person</label><select name="a">${options}</select></div>
  <div><label>Partner</label><select name="b">${options}</select></div>
  <div style="flex:0"><button class="secondary">Add couple</button></div></div></form>`
    : ""
}</div>`;

  const drawCard = drawn
    ? `<div class="card"><h2>🎉 Names drawn</h2>
<p>Drawn on ${e(event.drawn_at)} UTC. Assignments stay secret, even from you.</p>
<div class="row" style="align-items:center">
  <form class="inline" method="post" action="${base}/resend-failed"><button>Retry unsent emails</button></form>
  <form class="inline" method="post" action="${base}/reset" onsubmit="return confirm('Reset the draw? Everyone will need a new email after you draw again.')"><button class="danger">Reset draw</button></form>
</div></div>`
    : `<div class="card"><h2>🎁 Draw names</h2>
<p class="muted">Everyone gets an email with the name of the person they give a gift to.</p>
<form method="post" action="${base}/draw" onsubmit="return confirm('Draw names and email all ${participants.length} participants now?')"><button>🎲 Draw names and send emails</button></form></div>`;

  const danger = `<div class="card"><form method="post" action="${base}/delete" onsubmit="return confirm('Delete this event for good?')"><button class="danger">Delete event</button></form></div>`;

  return layout(
    event.name,
    `${flash(url)}<p><a class="back" href="/">← All events</a></p><h1 class="page-title">${e(event.name)}</h1>${people}${wishlists}${couples}${settings}${drawCard}${danger}`,
    user,
  );
}

export function notFoundPage(message) {
  return layout("Not found", `<div class="card hero"><div class="tree">🎄</div><p>${e(message)}</p></div>`);
}

const gallery = (ids, deleteBase) =>
  ids.length
    ? `<div class="gallery">${ids
        .map(
          (id) => `<figure><a href="/img/${e(id)}" target="_blank" rel="noopener noreferrer"><img src="/img/${e(id)}" alt="Wishlist photo" loading="lazy"></a>${
            deleteBase
              ? `<form method="post" action="${deleteBase}/${e(id)}/delete"><button class="danger" title="Remove photo">✕</button></form>`
              : ""
          }</figure>`,
        )
        .join("")}</div>`
    : "";

// Shrinks photos in the browser (max 1280px, JPEG) so uploads stay small, then posts them.
const UPLOAD_SCRIPT = `<script>
document.getElementById("upload").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const form = ev.target, input = form.querySelector("input[type=file]"), btn = form.querySelector("button");
  if (!input.files.length) return;
  btn.disabled = true; btn.textContent = "Uploading...";
  const data = new FormData();
  for (const file of input.files) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82));
      data.append("images", blob, "photo.jpg");
    } catch { data.append("images", file); }
  }
  const res = await fetch(form.action, { method: "POST", body: data });
  location.href = res.url;
});
</script>`;

export function wishlistPage(event, me, recipient, url, { maxImages }) {
  const self = `/w/${e(me.token)}`;
  const santa = recipient
    ? `<div class="card"><h2>🎁 You're the Secret Santa for ${e(recipient.name)}</h2>
${
  recipient.wishlist
    ? `<p class="muted">${e(recipient.name)}'s wishlist:</p><div class="wish">${linkify(recipient.wishlist)}</div>`
    : recipient.images.length
      ? ""
      : `<p class="muted">${e(recipient.name)} hasn't written a wishlist yet. Check back later.</p>`
}
${gallery(recipient.images)}
${event.budget ? `<p><b>Budget:</b> ${e(event.budget)}</p>` : ""}
${event.exchange_date ? `<p><b>Gift exchange:</b> ${e(event.exchange_date)}</p>` : ""}
</div>`
    : `<div class="card"><h2>🎲 Names aren't drawn yet</h2><p class="muted">You'll get an email when the organizer draws names. Meanwhile, write your wishlist below.</p></div>`;

  return layout(
    `${event.name} · Secret Santa`,
    `${flash(url)}<h1 class="page-title">Hi ${e(me.name)}! 🎄</h1>
<p style="color:#cfd9ea;margin-top:-8px">${e(event.name)}</p>
${santa}
<div class="card"><h2>📝 My wishlist</h2>
<p class="muted">Your Secret Santa will see this. Ideas, sizes, links, or things you'd rather not get. You can change it any time.</p>
<form method="post" action="${self}">
<textarea name="wishlist" maxlength="2000" style="min-height:140px" placeholder="For example: a warm scarf (blue or grey), a book by Haruki Murakami, https://...">${e(me.wishlist)}</textarea>
<p><button>Save my wishlist</button></p></form>
<h2 style="margin-top:22px">📸 Photos (${me.images.length} of ${maxImages})</h2>
<p class="muted">Add pictures of things you'd like, for example a screenshot from a shop.</p>
${gallery(me.images, `${self}/images`)}
${
  me.images.length < maxImages
    ? `<form id="upload" method="post" action="${self}/images" enctype="multipart/form-data" style="margin-top:14px">
<div class="row"><div><input type="file" name="images" accept="image/*" multiple required></div><div style="flex:0"><button class="secondary">Add photos</button></div></div></form>${UPLOAD_SCRIPT}`
    : ""
}</div>
<p style="color:#8fa3c4;text-align:center;font-size:.85rem">🔒 This page is private to you. Don't share the link.</p>`,
  );
}
