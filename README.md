# 🎅 Secret Santa

A small web app for running a Secret Santa. The organizer signs in with Google, adds friends' names and emails, and draws names. Each friend gets an email telling them who they give a gift to. Nobody, including the organizer, can see the full list of assignments in the app.

It runs entirely on Cloudflare's free tier: one **Worker** serves the pages, **D1** (SQLite) stores events, and **Nodemailer** sends the emails over SMTP.

## Features

- Google sign-in for organizers (optionally limited to an allow-list of emails).
- Multiple events per organizer, each with a budget, gift exchange date and a message included in the email.
- **Couples:** mark two people as a couple and they will never draw each other.
- **Gender matching (optional):** males give to males and females give to females.
- Clear errors when a draw is impossible, for example "only one male participant", "gender is missing for Carol", or "Alice has nobody they are allowed to give a gift to".
- **Wishlists:** each friend gets a private link (no login needed) where they add up to 10 items, each with a description, a link to the product and a photo, plus free-text notes (sizes, colours). Their Secret Santa sees the items as cards in the assignment email and on their own private page, which always shows the latest version. Photos are shrunk in the browser and stored in D1. The organizer only sees who has filled one in.
- Per-person email status, resend to one person, retry failed emails, reset the draw.

## How Nodemailer runs on Cloudflare

Workers don't run full Node.js, but with the `nodejs_compat` compatibility flag (already set in `wrangler.toml`) they provide `node:net` and `node:tls` on top of Cloudflare's TCP sockets, which is what Nodemailer's SMTP transport needs. This was checked with `wrangler dev`: Nodemailer delivered mail over SMTP from inside the Workers runtime, including a pooled connection for a batch of emails.

Things to know:

- **Port 25 is blocked** on Cloudflare. Use **465** (TLS, recommended) or **587** (STARTTLS).
- TLS certificates are always verified. Options like `tls.rejectUnauthorized: false` aren't supported on Workers, so you need an SMTP server with a valid certificate. Gmail, Outlook, Brevo, Mailgun and similar all work this way.
- Gmail's free sending limit is about 500 emails a day, which is plenty for a Secret Santa.

If your SMTP provider doesn't work from Workers, the fallback is to swap `src/mailer.js` for an HTTP email API (for example Resend, Brevo or Mailgun, all of which have free tiers). Only that one file would change.

## Setup

You need Node.js 18+ and a free Cloudflare account.

```bash
npm install
npx wrangler login
```

### 1. Create the database

```bash
npx wrangler d1 create secret-santa
```

Copy the `database_id` it prints into `wrangler.toml`, then create the tables (or paste each file from `migrations/` into the D1 Console in the dashboard, in order):

```bash
npm run db:migrate:remote
```

### 2. Create the Google OAuth client

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create (or pick) a project.
2. Go to **APIs & Services → OAuth consent screen**. Choose **External**, fill in the app name and your email, and add yourself as a test user (or publish the app so any Google account can sign in).
3. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**.
4. Add these **Authorized redirect URIs**:
   - `https://secret-santa.<your-subdomain>.workers.dev/auth/callback` (your deployed URL; `npx wrangler deploy` prints it)
   - `http://localhost:8787/auth/callback` (for local development)
5. Copy the **Client ID** and **Client secret**.

### 3. Get SMTP credentials

With Gmail:

1. Turn on 2-Step Verification on the Google account that will send the emails.
2. Create an **App password** at <https://myaccount.google.com/apppasswords>.
3. Use host `smtp.gmail.com`, port `465`, your Gmail address as the user and the app password as the password.

### 4. Add the secrets

```bash
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put SESSION_SECRET      # any long random string, e.g. `openssl rand -base64 32`
npx wrangler secret put SMTP_HOST           # smtp.gmail.com
npx wrangler secret put SMTP_PORT           # 465
npx wrangler secret put SMTP_USER           # you@gmail.com
npx wrangler secret put SMTP_PASS           # the app password
npx wrangler secret put MAIL_FROM           # Secret Santa <you@gmail.com>
```

**Recommended:** set `ALLOWED_ORGANIZERS` in `wrangler.toml` to a comma-separated list of Google emails that may organize draws. Otherwise anyone with a Google account can sign in and send emails through your SMTP account.

### 5. Deploy

```bash
npm run deploy
```

Open the URL it prints, sign in with Google, and create your first event.

### Updating an existing deployment

When a new file appears in `migrations/`, apply it before (or right after) pushing the code: run `npm run db:migrate:remote`, or paste the file's SQL into the D1 **Console** in the Cloudflare dashboard. For example, wishlists need `migrations/0002_wishlists.sql`, wishlist photos need `migrations/0003_wishlist_images.sql`, and wishlist items need `migrations/0004_wishlist_items.sql`.

## Local development

```bash
cp .dev.vars.example .dev.vars   # fill in your values
npm run db:migrate:local
npm run dev                      # http://localhost:8787
```

You don't need Google or Gmail to work locally:

- `DEV_LOGIN=true` in `.dev.vars` adds a "sign in with any email" form to the login page. It only works on `localhost`, and only when that variable is set, so never add it in Cloudflare.
- `SMTP_HOST=console` prints every email in the terminal instead of sending it. The private wishlist links are in the printed emails.

Run the draw tests:

```bash
npm test
```

## Project layout

| File | What it does |
| --- | --- |
| `src/index.js` | Routes and request handling |
| `src/auth.js` | Google OAuth flow and signed session cookies |
| `src/draw.js` | The draw algorithm and its rules (couples, gender) |
| `src/mailer.js` | Nodemailer SMTP transport and the email template |
| `src/views.js` | Server-rendered HTML pages |
| `migrations/` | D1 database schema |
| `test/` | Tests for the draw logic |

## How the draw works

Each person gets a list of people they're allowed to give to (not themselves, not their partner, and the same gender if gender matching is on). The app shuffles everything and finds a perfect matching between givers and receivers. If no matching exists, no valid draw is possible with those rules, and the app says so instead of sending anything.
