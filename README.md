# Mail Composer

A simple, friendly platform for composing and sending **honestly branded** email
from your own company address — for people who find a raw Gmail window awkward.

A manager registers, sets up their **own** company identity (name, logo, from-address)
and their **own** email provider's SMTP credentials, composes with light formatting,
sees a **live mobile/desktop preview of exactly what the recipient gets**, and sends.

> Scope note: every email is sent from the manager's own verified address and
> branded as their own company. The tool does not impersonate other brands.

## Stack
- **Frontend:** React + Vite + plain CSS
- **Backend:** Express + Nodemailer
- **Storage:** a small JSON file (`server/data/db.json`) — zero setup, swap for a
  real database later.

## Project layout
```
mail-composer/
  server/   Express API (auth, sender settings, send, templates)
  client/   React app (auth, composer, live preview)
```

## Getting started

### 1. Backend
```powershell
cd server
npm install
copy .env.example .env   # then edit .env and set a JWT_SECRET
npm run dev
```
API runs on http://localhost:5000

### 2. Frontend (in a second terminal)
```powershell
cd client
npm install
npm run dev
```
App runs on http://localhost:5173 and proxies `/api` to the backend.

## Using it
1. **Register** a manager account.
2. Open **Sender settings** and fill in:
   - Your company name, from-name, from-email, reply-to, logo URL, accent color.
   - Your provider's **SMTP** host / port / username / password.
     - Gmail: `smtp.gmail.com`, port `587`, and a [Google App Password](https://support.google.com/accounts/answer/185833).
   - Click **Test connection** to confirm the credentials work.
3. Pick a **starter template** or write from scratch in the composer.
4. Watch the **live preview**; toggle **Desktop / Mobile**.
5. Add recipients, a subject, and **Send email**.

## Deliverability note
To land in inboxes (not spam) when sending from your company domain, set up
**SPF** and **DKIM** records for that domain with your email provider. The app
sends through whatever SMTP credentials you provide; it can't fix an unauthenticated
domain for you.

## Security notes
- Passwords are hashed with bcrypt.
- SMTP passwords are stored to send your mail and are **never returned** to the
  browser (the UI shows only whether SMTP is configured).
- For production: move secrets to environment config, put the JSON store behind a
  real database, and serve over HTTPS.
