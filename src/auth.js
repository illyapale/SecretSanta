// Google sign-in (OAuth 2.0 authorization code flow) and signed session cookies.

const SESSION_COOKIE = "ss_session";
const STATE_COOKIE = "ss_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

const enc = new TextEncoder();

function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

async function sign(value, secret) {
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(value));
  return `${value}.${b64url(new Uint8Array(sig))}`;
}

async function unsign(signed, secret) {
  const dot = signed.lastIndexOf(".");
  if (dot < 0) return null;
  const value = signed.slice(0, dot);
  let sig;
  try {
    sig = b64urlDecode(signed.slice(dot + 1));
  } catch {
    return null;
  }
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), sig, enc.encode(value));
  return ok ? value : null;
}

export function getCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

function cookie(request, name, value, maxAge) {
  // Secure everywhere except plain http://localhost during development (Safari drops Secure cookies there).
  const secure = new URL(request.url).protocol === "https:" ? " Secure;" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly;${secure} SameSite=Lax; Max-Age=${maxAge}`;
}

/** Returns {email, name} for the signed-in user, or null. */
export async function getSession(request, env) {
  const raw = getCookie(request, SESSION_COOKIE);
  if (!raw) return null;
  const value = await unsign(raw, env.SESSION_SECRET);
  if (!value) return null;
  try {
    const session = JSON.parse(new TextDecoder().decode(b64urlDecode(value)));
    if (session.exp < Date.now() / 1000) return null;
    return session;
  } catch {
    return null;
  }
}

function redirectUri(request) {
  return new URL("/auth/callback", request.url).toString();
}

export async function startLogin(request, env) {
  const state = b64url(crypto.getRandomValues(new Uint8Array(24)));
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  url.searchParams.set("redirect_uri", redirectUri(request));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  return new Response(null, {
    status: 302,
    headers: { Location: url.toString(), "Set-Cookie": cookie(request, STATE_COOKIE, state, 600) },
  });
}

export async function finishLogin(request, env) {
  const url = new URL(request.url);
  const state = url.searchParams.get("state");
  const code = url.searchParams.get("code");
  if (!code || !state || state !== getCookie(request, STATE_COOKIE)) {
    return { error: "Sign-in failed or expired. Please try again." };
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri(request),
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return { error: "Google sign-in failed. Please try again." };
  const { access_token } = await tokenRes.json();

  const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (!userRes.ok) return { error: "Could not read your Google profile." };
  const user = await userRes.json();
  if (!user.email || !user.email_verified) return { error: "Your Google email address is not verified." };

  const email = user.email.toLowerCase();
  const allowed = (env.ALLOWED_ORGANIZERS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length && !allowed.includes(email)) {
    return { error: `${email} is not allowed to organize draws on this site.` };
  }

  return { response: await sessionResponse(request, env, email, user.name || email) };
}

async function sessionResponse(request, env, email, name) {
  const payload = { email, name, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS };
  const value = await sign(b64url(enc.encode(JSON.stringify(payload))), env.SESSION_SECRET);
  const headers = new Headers({ Location: "/" });
  headers.append("Set-Cookie", cookie(request, SESSION_COOKIE, value, SESSION_TTL_SECONDS));
  headers.append("Set-Cookie", cookie(request, STATE_COOKIE, "", 0));
  return new Response(null, { status: 302, headers });
}

/**
 * Development login without Google. Only works when DEV_LOGIN=true (set it in .dev.vars,
 * never in Cloudflare) AND the app is opened on localhost, so it can't be used in production.
 */
export function devLoginEnabled(request, env) {
  const host = new URL(request.url).hostname;
  return env.DEV_LOGIN === "true" && (host === "localhost" || host === "127.0.0.1");
}

export async function devLogin(request, env) {
  if (!devLoginEnabled(request, env)) return new Response("Not found", { status: 404 });
  const form = await request.formData();
  const email = String(form.get("email") || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
    return new Response(null, { status: 303, headers: { Location: "/?err=Enter+an+email+address." } });
  }
  return sessionResponse(request, env, email, email);
}

export function logout(request) {
  return new Response(null, {
    status: 302,
    headers: { Location: "/", "Set-Cookie": cookie(request, SESSION_COOKIE, "", 0) },
  });
}
