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

const STYLE = `
:root{--red:#b91c1c;--green:#166534;--bg:#fdf8f3;--card:#fff;--muted:#6b7280;--border:#e5e7eb}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:#111827}
header{background:var(--red);color:#fff;padding:14px 24px;display:flex;justify-content:space-between;align-items:center}
header a{color:#fff;text-decoration:none;font-weight:600}
main{max-width:860px;margin:24px auto;padding:0 16px}
.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:20px;margin-bottom:20px}
h1,h2{margin-top:0}
h2{font-size:1.15rem}
label{display:block;font-size:.85rem;color:var(--muted);margin-bottom:4px}
input,select,textarea{width:100%;padding:8px 10px;border:1px solid var(--border);border-radius:8px;font:inherit}
textarea{min-height:70px}
.row{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end}
.row>div{flex:1;min-width:150px}
button,.btn{background:var(--green);color:#fff;border:0;border-radius:8px;padding:9px 16px;font:inherit;font-weight:600;cursor:pointer;text-decoration:none;display:inline-block}
button.secondary{background:#fff;color:#111827;border:1px solid var(--border)}
button.danger{background:#fff;color:var(--red);border:1px solid #fecaca}
button.small{padding:4px 10px;font-size:.85rem}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--border);font-size:.95rem}
th{color:var(--muted);font-weight:500;font-size:.8rem;text-transform:uppercase}
.flash{padding:12px 16px;border-radius:8px;margin-bottom:16px}
.flash.ok{background:#dcfce7;color:var(--green)}
.flash.err{background:#fee2e2;color:var(--red)}
.muted{color:var(--muted)}
.check{display:flex;gap:8px;align-items:center;color:#111827;font-size:.95rem}
.check input{width:auto}
.badge{font-size:.8rem;padding:2px 8px;border-radius:999px;background:#f3f4f6}
.badge.ok{background:#dcfce7;color:var(--green)}
.badge.err{background:#fee2e2;color:var(--red)}
ul.events{list-style:none;padding:0;margin:0}
ul.events li{padding:10px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between}
form.inline{display:inline}
`;

function layout(title, body, user) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)}</title><style>${STYLE}</style></head><body>
<header><a href="/">🎅 Secret Santa</a>${
    user
      ? `<span>${e(user.email)} · <form class="inline" method="post" action="/logout"><button class="small secondary">Sign out</button></form></span>`
      : ""
  }</header>
<main>${body}</main></body></html>`;
}

function flash(url) {
  const ok = url.searchParams.get("ok");
  const err = url.searchParams.get("err");
  return (ok ? `<div class="flash ok">${e(ok)}</div>` : "") + (err ? `<div class="flash err">${e(err)}</div>` : "");
}

export function loginPage(error) {
  return layout(
    "Secret Santa",
    `<div class="card" style="text-align:center;padding:48px 20px">
  <h1>🎁 Secret Santa</h1>
  <p class="muted">Add your friends, draw names, and everyone gets an email with who they're buying for.</p>
  ${error ? `<div class="flash err">${e(error)}</div>` : ""}
  <a class="btn" href="/auth/login">Sign in with Google</a>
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
<div class="card"><h1>Your Secret Santa events</h1>${list}</div>
<div class="card"><h2>New event</h2>
<form method="post" action="/events">
  <div class="row"><div><label>Name</label><input name="name" required maxlength="100" placeholder="Family Christmas 2026"></div></div>
  <p><button>Create event</button></p>
</form></div>`,
    user,
  );
}

const genderLabel = (g) => (g === "male" ? "Boy" : g === "female" ? "Girl" : "—");

export function eventPage(user, event, participants, pairs, url) {
  const drawn = Boolean(event.drawn_at);
  const byId = new Map(participants.map((p) => [p.id, p]));
  const partnerOf = new Map();
  for (const pr of pairs) {
    partnerOf.set(pr.a_id, pr.b_id);
    partnerOf.set(pr.b_id, pr.a_id);
  }
  const base = `/events/${e(event.id)}`;

  const settings = `<div class="card"><h2>Settings</h2>
<form method="post" action="${base}/settings">
  <div class="row">
    <div><label>Event name</label><input name="name" required maxlength="100" value="${e(event.name)}"></div>
    <div><label>Budget</label><input name="budget" maxlength="50" value="${e(event.budget)}" placeholder="€30"></div>
    <div><label>Gift exchange date</label><input name="exchange_date" maxlength="50" value="${e(event.exchange_date)}" placeholder="24 December"></div>
  </div>
  <p><label>Message for everyone (optional)</label><textarea name="message" maxlength="1000">${e(event.message)}</textarea></p>
  <p><label class="check"><input type="checkbox" name="match_by_gender" value="1" ${event.match_by_gender ? "checked" : ""} ${drawn ? "disabled" : ""}> Match by gender (boys give to boys, girls give to girls)</label></p>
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
    <div style="max-width:140px"><label>Gender</label><select name="gender"><option value="">—</option><option value="male">Boy</option><option value="female">Girl</option></select></div>
    <div style="flex:0"><button>Add</button></div>
  </div>
</form>`;

  const people = `<div class="card"><h2>Participants (${participants.length})</h2>
${
  participants.length
    ? `<table><tr><th>Name</th><th>Email</th><th>Gender</th><th>Partner</th>${drawn ? "<th>Status</th>" : ""}<th></th></tr>${rows}</table>`
    : `<p class="muted">Nobody yet. Add your friends below.</p>`
}
${addForm}</div>`;

  const single = participants.filter((p) => !partnerOf.has(p.id));
  const options = single.map((p) => `<option value="${e(p.id)}">${e(p.name)}</option>`).join("");
  const couples = drawn
    ? ""
    : `<div class="card"><h2>Couples</h2>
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
    ? `<div class="card"><h2>Names drawn</h2>
<p>Drawn on ${e(event.drawn_at)} UTC. Assignments stay secret, even from you.</p>
<div class="row" style="align-items:center">
  <form class="inline" method="post" action="${base}/resend-failed"><button>Retry unsent emails</button></form>
  <form class="inline" method="post" action="${base}/reset" onsubmit="return confirm('Reset the draw? Everyone will need a new email after you draw again.')"><button class="danger">Reset draw</button></form>
</div></div>`
    : `<div class="card"><h2>Draw names</h2>
<p class="muted">Everyone gets an email with the name of the person they give a gift to.</p>
<form method="post" action="${base}/draw" onsubmit="return confirm('Draw names and email all ${participants.length} participants now?')"><button>🎲 Draw names and send emails</button></form></div>`;

  const danger = `<div class="card"><form method="post" action="${base}/delete" onsubmit="return confirm('Delete this event for good?')"><button class="danger">Delete event</button></form></div>`;

  return layout(
    event.name,
    `${flash(url)}<p><a href="/">← All events</a></p><h1>${e(event.name)}</h1>${people}${couples}${settings}${drawCard}${danger}`,
    user,
  );
}
