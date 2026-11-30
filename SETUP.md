# Admin Mailer — Setup & Deployment Manual

Admin Mailer is a two-part app:

- **`server/`** — Express + Nodemailer API (auth, sender settings, send, templates)
- **`client/`** — React + Vite admin UI (the composer, live preview, settings)

Every email is sent from **the manager's own verified address** and branded as
their **own** company. Admin Mailer does not impersonate other companies.

---

## 0. Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Node.js | 18 LTS or newer | `node -v` |
| npm | 9+ (ships with Node) | `npm -v` |
| An SMTP account | — | your email provider's outgoing server + an app password |

> **Gmail users:** turn on 2-Step Verification, then create an **App Password**
> (Google Account → Security → App passwords). Use that 16-char password, not your
> normal Google password. Host `smtp.gmail.com`, port `587`.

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
   reply-to, and your **SMTP** host/port/username/password. (The email body itself
   is designed entirely in the composer — logo, header and footer included.)
3. Click **Test connection** — you want "SMTP connection succeeded."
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
The cleanest split is **static host for the UI** + **Node host for the API**.

### 3a. Environment / secrets (backend)

Set these as real environment variables on your host (do **not** commit `.env`):

```ini
JWT_SECRET=<long random string>
PORT=5000                       # or whatever the host assigns
CORS_ORIGIN=https://mail.yourdomain.com   # your deployed frontend origin
```

### 3b. Build the frontend

Point the UI at your deployed API. In development it proxies `/api` to localhost,
but in production you serve static files, so set the API base URL at build time.

1. In `client/`, create `.env.production`:

   ```ini
   VITE_API_BASE=https://api.yourdomain.com
   ```

2. Make the client use it — in `client/src/api.js`, the fetch URL becomes:

   ```js
   const BASE = import.meta.env.VITE_API_BASE || '';
   // ...
   const res = await fetch(`${BASE}/api${path}`, { ... });
   ```

   (With no `VITE_API_BASE`, it keeps using the dev proxy — so local still works.)

3. Build:

   ```powershell
   cd client
   npm run build
   ```

   Upload the contents of `client/dist/` to any static host (Netlify, Vercel,
   Cloudflare Pages, S3+CloudFront, Nginx).

### 3c. Run the backend

On a Node host (Render, Railway, Fly.io, a VPS, etc.):

```powershell
cd server
npm install --omit=dev
npm start
```

On a VPS, keep it alive with **pm2**:

```powershell
npm install -g pm2
pm2 start src/index.js --name admin-mailer-api
pm2 save
pm2 startup
```

Put **Nginx** (or the host's proxy) in front for HTTPS, forwarding to `localhost:5000`.

### 3d. Persist the data

The default JSON store (`server/data/db.json`) is fine for a test or a single
small instance, but it is a flat file. For real production:

- Mount a **persistent volume** at `server/data/` so the file survives restarts, **or**
- Swap the store for a database. Only `server/src/store.js` touches storage — rewrite
  its exported functions against Postgres/MongoDB/SQLite and nothing else changes.

---

## 4. Email deliverability (important)

Sending from your own domain only lands in inboxes if that domain authorizes it.
In your DNS / email provider, set up:

- **SPF** — a TXT record listing who may send for your domain.
- **DKIM** — a signing key from your provider.
- **DMARC** — a policy record (start with `p=none` to monitor).

Without these, mail from your company address is likely to bounce or hit spam.
Admin Mailer sends through whatever SMTP credentials you give it; it can't
authenticate your domain for you.

---

## 5. Security checklist for production

- [ ] `JWT_SECRET` is long, random, and set via environment (never committed).
- [ ] Served over **HTTPS** end to end.
- [ ] `CORS_ORIGIN` pinned to your real frontend origin (not `*`).
- [ ] Data store on a persistent volume or a real database with backups.
- [ ] SMTP passwords stored only server-side (Admin Mailer never returns them to the browser).
- [ ] Only people you trust can register — consider disabling open registration
      and creating manager accounts manually once your team is set.

---

## 6. Troubleshooting

| Symptom | Likely cause / fix |
|---------|--------------------|
| `EADDRINUSE :5000` | Another process holds the port. Stop it, or change `PORT`. |
| Login works but sending fails | SMTP not configured, or wrong app password. Re-run **Test connection**. |
| UI loads but every call 401s | Token expired — sign out and back in. |
| CORS error in the browser console | `CORS_ORIGIN` doesn't match the frontend's URL. |
| Mail sends but lands in spam | Set up SPF/DKIM/DMARC for your sending domain (section 4). |
| Uploaded image doesn't show in received mail | Big inline (base64) images get stripped — host the image and paste its URL instead. |
