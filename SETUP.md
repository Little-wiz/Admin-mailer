# Admin Mailer — Setup & Deployment Manual

Admin Mailer is a two-part app:

- **`server/`** — Express API (auth, sender settings, send, templates). It can send via **three methods**, chosen per account in Sender settings:
  - **Gmail API** (default) — sends from your own Gmail over HTTPS. Free, and works even on hosts that block SMTP (Render free tier).
  - **SMTP** (Nodemailer) — your own mail server; needs a host that allows outbound SMTP (paid Render, a VPS).
  - **Resend** — HTTP email API; needs a domain verified in Resend.
- **`client/`** — React + Vite admin UI (the composer, live preview, settings)

Every email is sent from **the manager's own verified address** and branded as
their **own** company. Admin Mailer does not impersonate other companies.

---

## 0. Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Node.js | 18 LTS or newer | `node -v` |
| npm | 9+ (ships with Node) | `npm -v` |
| A Google account | — | for the default **Gmail API** sending method |

### Set up the Gmail API (one time) — the default sending method

This lets the app send from your own Gmail, free, over HTTPS (so it works on Render's
free tier). You'll end up with three values to paste into Sender settings: a **client
ID**, a **client secret**, and a **refresh token**.

1. **Create a project** at [console.cloud.google.com](https://console.cloud.google.com)
   (top bar → project dropdown → New Project).
2. **Enable the Gmail API:** APIs & Services → Library → search "Gmail API" → **Enable**.
3. **OAuth consent screen:** APIs & Services → OAuth consent screen → **External** →
   fill in an app name + your email. Under **Test users**, add the Gmail address you'll
   send from. (Leave it in "Testing" mode — that's fine for your own use.) Add the scope
   `https://www.googleapis.com/auth/gmail.send` if prompted.
4. **Create credentials:** APIs & Services → Credentials → **Create Credentials →
   OAuth client ID → Web application**. Under **Authorized redirect URIs**, add
   `https://developers.google.com/oauthplayground`. Create it and copy the **client ID**
   and **client secret**.
5. **Get a refresh token** at [OAuth Playground](https://developers.google.com/oauthplayground):
   - Click the ⚙️ (top right) → tick **Use your own OAuth credentials** → paste your
     client ID + secret.
   - Step 1: in the input box type `https://www.googleapis.com/auth/gmail.send` →
     **Authorize APIs** → sign in with your Gmail → allow.
   - Step 2: **Exchange authorization code for tokens** → copy the **Refresh token**.
6. In the app → **Sender settings** → method **Gmail API** → paste the client ID,
   client secret and refresh token, and set **From email** to that Gmail address.

> **Prefer SMTP or Resend?** You can switch the method in Sender settings. SMTP needs
> a 16-char Gmail **App Password** (Google Account → Security → App passwords) and a
> host that allows SMTP. Resend needs an API key (`re_…`) and a verified domain.
>
> **Incoming tab (optional):** to read the "Incoming" tab, add IMAP credentials
> (Gmail: `imap.gmail.com`, your full address, and a 16-char App Password).

---

## 1. Local test setup

Open **two terminals** — one for the API, one for the UI.

### Terminal 1 — backend

```powershell
cd server
npm install
copy .env.example .env
```

Edit `server/.env` and set a strong secret:

```ini
JWT_SECRET=paste-a-long-random-string-here
PORT=5000
CORS_ORIGIN=http://localhost:5173
# Optional: a server-wide Resend key used if a user hasn't saved one in settings.
# Handy because env vars survive restarts even when the JSON store is reset.
RESEND_API_KEY=re_your_key_here
```

Start it:

```powershell
npm run dev
```

You should see `Admin Mailer API listening on http://localhost:5000`.

### Terminal 2 — frontend

```powershell
cd client
npm install
npm run dev
```

Open **http://localhost:5173**.

### First run

1. **Register** a manager account.
2. Open **Sender settings** → fill in your company name, from-name, from-email,
   reply-to, and your **sending method** (default **Gmail API** — paste the client
   ID, secret and refresh token from the setup above; set From email to that Gmail).
   (Optionally add IMAP creds for the Incoming tab.) The email body itself is
   designed entirely in the composer — logo, header and footer included.
3. Click **Test Gmail API** — you want "Gmail API connection succeeded."
4. Compose, watch the **live desktop/mobile preview**, add a recipient, **Send email**.

> Local data lives in `server/data/db.json` (gitignored). Delete that file to reset
> to a clean slate.

---

## 2. Useful scripts

| Location | Command | Does |
|----------|---------|------|
| `server/` | `npm run dev` | API with auto-reload |
| `server/` | `npm start` | API without reload (production) |
| `client/` | `npm run dev` | Vite dev server (hot reload) |
| `client/` | `npm run build` | Production build → `client/dist/` |
| `client/` | `npm run preview` | Serve the built `dist/` locally to test it |

---

## 3. Production deployment

The frontend builds to static files; the backend is a long-running Node service.
Recommended split: **Vercel for the UI** + **Render for the API**. With the default
**Gmail API** method, sending goes over HTTPS, so the API runs fine on **Render's free
tier** — no paid instance needed just to send.

> **Why not plain SMTP on the host?** Render (free) and Vercel block outbound SMTP
> ports (25/465/587), so SMTP sending times out (`ETIMEDOUT`). The Gmail API and Resend
> both send over HTTPS (443), which is never blocked — so pick one of those on Render's
> free tier (use SMTP only on a paid instance or a VPS).

### 3a. Deploy the backend → Render

1. [render.com](https://render.com) → **New ＋ → Web Service** → connect the GitHub repo.
2. **Root Directory:** `server` · **Build:** `npm install` · **Start:** `npm start`.
3. **Environment variables:**
   ```ini
   JWT_SECRET=<long random string>          # node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   CORS_ORIGIN=https://your-app.vercel.app  # fill in after the frontend is deployed (step 3b)
   # RESEND_API_KEY=re_...                   # optional — only if you use the Resend method
   # Do NOT set PORT — Render injects it automatically.
   ```
   The Gmail API credentials are saved per-account in the app, so no email env vars
   are required for the default method.
4. Create the service. Note the URL (e.g. `https://admin-mailer-api.onrender.com`)
   and check `https://<that-url>/api/health` returns `{"ok":true}`.

> **Free-tier caveats:** the service sleeps after ~15 min idle (first request then
> takes ~50s), and the disk is **ephemeral** — the local JSON store would be wiped on
> every restart/redeploy. **Fix: set `DATABASE_URL`** so data lives in an external
> Postgres that survives restarts (free, and keeps the whole app free). See **3d**.

### 3b. Deploy the frontend → Vercel

1. [vercel.com](https://vercel.com) → **Add New → Project** → import the GitHub repo.
2. **Root Directory:** `client` (framework **Vite** is auto-detected; build `npm run
   build`, output `dist`).
3. **Environment variable:**
   ```ini
   VITE_API_BASE=https://admin-mailer-api.onrender.com   # your Render URL — no trailing slash, no /api
   ```
   The client reads this in `client/src/api.js` and prefixes every request with it;
   with it unset, local dev keeps using the Vite proxy.
4. **Deploy.** Note the URL (e.g. `https://your-app.vercel.app`).

> `VITE_API_BASE` is baked in at **build time**. If you change the backend URL later,
> **redeploy** the Vercel project — a restart won't pick it up.

### 3c. Close the loop (CORS)

Back on **Render → Environment**, set `CORS_ORIGIN` to your Vercel URL
(`https://your-app.vercel.app`, no trailing slash) and save — Render redeploys. Now
the browser is allowed to call the API. Open the Vercel URL, register, and send a test.

### 3d. Persist the data (set `DATABASE_URL`)

The app has **two storage backends**, chosen automatically:

- **No `DATABASE_URL`** → a local JSON file (`server/data/db.json`). Great for local
  dev; **do not** rely on it in production (it's wiped on an ephemeral host).
- **`DATABASE_URL` set** → **PostgreSQL**. Tables are created automatically on
  startup, and the data survives restarts/redeploys. This is what makes the free
  tier safe for real use.

**Get a free Postgres and wire it up:**

1. Create a free database at **[Neon](https://neon.tech)** (or Supabase, or Render's
   own Postgres). Copy its **connection string** (looks like
   `postgresql://user:pass@host/dbname?sslmode=require`).
2. On **Render → your web service → Environment**, add:
   ```ini
   DATABASE_URL=postgresql://user:pass@host/dbname?sslmode=require
   ```
3. Save. Render redeploys; the startup log prints `(store: postgres)` and the tables
   are created on first boot. Accounts and logs now persist.

> Switching a running service from JSON to Postgres starts it **empty** — existing
> JSON accounts aren't migrated, so everyone re-registers once. A paid **Render
> Persistent Disk** mounted at the JSON path is an alternative, but external Postgres
> is free and the recommended path.

---

## 4. Email deliverability (important)

Deliverability depends on the sending method:

- **Gmail API (default):** Google sends the mail from your actual Gmail account, so
  it's already authenticated (SPF/DKIM via Google) and lands normally. Nothing extra
  to configure — this is the easiest path with no domain.
- **Resend:** verify your domain in **Resend → Domains** (add the SPF + DKIM records
  it shows). Until it's **Verified**, sends from that domain are rejected. Add a
  **DMARC** policy yourself (`p=none` to start). For a quick test, use `onboarding@resend.dev`.
- **SMTP:** mail is authenticated as the SMTP account you log in with (e.g. your Gmail).

---

## 5. Security checklist for production

- [ ] `JWT_SECRET` is long, random, and set via environment (never committed).
- [ ] Served over **HTTPS** end to end.
- [ ] `CORS_ORIGIN` pinned to your real frontend origin (not `*`).
- [ ] `DATABASE_URL` set to a managed Postgres in production (not the JSON file) so data persists.
- [ ] Sending secrets (Gmail client secret + refresh token, SMTP/IMAP passwords, Resend key) stored only server-side (never returned to the browser).
- [ ] For the Gmail API method, keep the OAuth client **secret** private; the refresh token grants send access to that account.
- [ ] Only people you trust can register — consider disabling open registration
      and creating manager accounts manually once your team is set.

---

## 6. Troubleshooting

| Symptom | Likely cause / fix |
|---------|--------------------|
| `EADDRINUSE :5000` | Another process holds the port. Stop it, or change `PORT`. |
| Login works but sending fails | Credentials for the selected method aren't saved/valid. Re-run **Test** in Sender settings. |
| Gmail: `Google rejected the credentials` | Check the client ID/secret + refresh token, and that your Gmail is added as a **Test user** on the OAuth consent screen. Refresh tokens from an app in "Testing" mode can expire after ~7 days of inactivity — re-generate in OAuth Playground. |
| `Send failed: ... domain is not verified` (Resend) | Verify your sending domain in Resend → Domains, or send from `onboarding@resend.dev`. |
| `ETIMEDOUT` sending from a host | That host blocks SMTP. Switch the method to **Gmail API** or **Resend** (both HTTPS), or use a paid instance/VPS for SMTP. |
| UI loads but every call 401s | Token expired — sign out and back in. |
| CORS error in the browser console | `CORS_ORIGIN` doesn't match the frontend's URL. |
| Mail sends but lands in spam | Finish SPF/DKIM (verify domain in Resend) and add DMARC (section 4). |
| "Incorrect email or password" after the app restarts / redeploys, or accounts & logs vanish | The JSON store was wiped on an ephemeral host. Set **`DATABASE_URL`** to a Postgres DB so data persists (section 3d). |
| Uploaded image doesn't show in received mail | Big inline (base64) images get stripped — host the image and paste its URL instead. |
