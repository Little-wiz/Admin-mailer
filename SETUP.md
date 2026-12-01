# Admin Mailer — Setup & Deployment Manual

Admin Mailer is a two-part app:

- **`server/`** — Express API that sends email via **Resend's HTTP API** (auth, sender settings, send, templates). Sending over HTTPS means it works on hosts that block outbound SMTP (Render, Vercel, etc.).
- **`client/`** — React + Vite admin UI (the composer, live preview, settings)

Every email is sent from **the manager's own verified address** and branded as
their **own** company. Admin Mailer does not impersonate other companies.

---

## 0. Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Node.js | 18 LTS or newer | `node -v` |
| npm | 9+ (ships with Node) | `npm -v` |
| A Resend account | free tier is fine | [resend.com](https://resend.com) → **API Keys** (key starts with `re_`) |
| A sending domain | — | verified in Resend → **Domains** (adds SPF/DKIM DNS records) |

> **Resend setup (once):**
> 1. Sign up at [resend.com](https://resend.com) and create an **API key** (API Keys → Create).
> 2. Add your domain under **Domains** and add the DNS records Resend shows you
>    (SPF + DKIM). Once it's "Verified", you can send from any address on that
>    domain (e.g. `hello@yourdomain.com`).
> 3. No domain yet? You can send test mail from `onboarding@resend.dev` immediately,
>    but verify your own domain before going live.
>
> **Incoming tab (optional):** Resend only *sends*. To read the "Incoming" tab you
> provide IMAP credentials for your mailbox (e.g. Gmail: `imap.gmail.com`, your full
> address, and a 16-char **App Password** from Google Account → Security → App passwords).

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
2. Open **Sender settings** → fill in your company name, from-name, **from-email
   (an address on your Resend-verified domain)**, reply-to, and your **Resend API
   key**. (Optionally add IMAP creds for the Incoming tab.) The email body itself
   is designed entirely in the composer — logo, header and footer included.
3. Click **Test Resend key** — you want "Resend API key is valid."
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
Recommended split: **Vercel for the UI** + **Render for the API**. Because sending
goes through Resend over HTTPS, the API runs fine on a host that blocks outbound
SMTP — so **Render's free tier works** for sending.

> **Why not SMTP?** Render (free) and Vercel block outbound SMTP ports (25/465/587),
> so Nodemailer-style sending times out (`ETIMEDOUT`). Resend sends over HTTPS (443),
> which is never blocked. That's why this app uses Resend.

### 3a. Deploy the backend → Render

1. [render.com](https://render.com) → **New ＋ → Web Service** → connect the GitHub repo.
2. **Root Directory:** `server` · **Build:** `npm install` · **Start:** `npm start`.
3. **Environment variables:**
   ```ini
   JWT_SECRET=<long random string>          # node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   RESEND_API_KEY=re_your_key_here          # survives restarts even if the JSON store resets
   CORS_ORIGIN=https://your-app.vercel.app  # fill in after the frontend is deployed (step 3b)
   # Do NOT set PORT — Render injects it automatically.
   ```
4. Create the service. Note the URL (e.g. `https://admin-mailer-api.onrender.com`)
   and check `https://<that-url>/api/health` returns `{"ok":true}`.

> **Free-tier caveats:** the service sleeps after ~15 min idle (first request then
> takes ~50s), and the disk is **ephemeral** — `server/data/db.json` is wiped on
> every restart/redeploy, so accounts and logs don't persist. To keep data, attach a
> **Render Persistent Disk** (requires a paid instance, ~$7/mo) mounted at
> `/opt/render/project/src/server/data`, or move the store to a database (see 3d).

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

### 3d. Persist the data

The default JSON store (`server/data/db.json`) is fine for a test or a single
small instance, but it is a flat file. For real production:

- Mount a **persistent volume** at `server/data/` so the file survives restarts, **or**
- Swap the store for a database. Only `server/src/store.js` touches storage — rewrite
  its exported functions against Postgres/MongoDB/SQLite and nothing else changes.

---

## 4. Email deliverability (important)

Sending from your own domain only lands in inboxes if that domain authorizes it.
Verifying your domain in **Resend → Domains** walks you through most of this:

- **SPF + DKIM** — Resend gives you the exact DNS records to add; once they verify,
  your mail is signed and authorized.
- **DMARC** — add a policy record yourself (start with `p=none` to monitor).

Until your domain shows **Verified** in Resend, sends from that domain are rejected
(you'll see a "domain is not verified" error). For a quick test before DNS is set,
send from `onboarding@resend.dev`.

---

## 5. Security checklist for production

- [ ] `JWT_SECRET` is long, random, and set via environment (never committed).
- [ ] Served over **HTTPS** end to end.
- [ ] `CORS_ORIGIN` pinned to your real frontend origin (not `*`).
- [ ] Data store on a persistent volume or a real database with backups.
- [ ] Resend API key and IMAP password stored only server-side (never returned to the browser).
- [ ] Sending domain **Verified** in Resend (SPF/DKIM) before going live.
- [ ] Only people you trust can register — consider disabling open registration
      and creating manager accounts manually once your team is set.

---

## 6. Troubleshooting

| Symptom | Likely cause / fix |
|---------|--------------------|
| `EADDRINUSE :5000` | Another process holds the port. Stop it, or change `PORT`. |
| Login works but sending fails | No Resend key saved, or key rejected. Re-run **Test Resend key**. |
| `Send failed: ... domain is not verified` | Verify your sending domain in Resend → Domains, or send from `onboarding@resend.dev`. |
| `ETIMEDOUT` sending from a host | That host blocks SMTP — this app uses Resend (HTTPS) specifically to avoid that. Make sure a `RESEND_API_KEY` (or saved key) is set. |
| UI loads but every call 401s | Token expired — sign out and back in. |
| CORS error in the browser console | `CORS_ORIGIN` doesn't match the frontend's URL. |
| Mail sends but lands in spam | Finish SPF/DKIM (verify domain in Resend) and add DMARC (section 4). |
| Accounts/logs vanish after a redeploy | Free-tier disk is ephemeral — attach a Render persistent disk or move to a DB (section 3a / 3d). |
| Uploaded image doesn't show in received mail | Big inline (base64) images get stripped — host the image and paste its URL instead. |
