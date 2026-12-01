import { Router } from 'express';
import nodemailer from 'nodemailer';
import { requireAuth } from '../middleware/auth.js';
import { buildEmailHtml } from '../lib/emailHtml.js';
import { addLog, id } from '../store.js';

// Three sending methods, chosen per user by `provider`:
//  - 'gmail'  → Gmail API over HTTPS (OAuth2). Sends as your own Gmail address,
//               free, and works even where SMTP is blocked (Render free tier).
//  - 'smtp'   → Nodemailer over SMTP (e.g. Gmail app password). Needs a host that
//               allows outbound SMTP (a paid Render instance, a VPS, etc.).
//  - 'resend' → Resend's HTTP API. Works where SMTP is blocked, but needs a
//               domain verified in Resend.

const router = Router();

function providerOf(user) {
  const p = user.provider;
  return p === 'resend' || p === 'smtp' ? p : 'gmail';
}

function recipients(to) {
  return Array.isArray(to)
    ? to
    : String(to)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

function fromHeader(user) {
  const name = user.fromName || user.company || '';
  return name ? `${name} <${user.fromEmail}>` : user.fromEmail;
}

// ---- Gmail API (OAuth2 over HTTPS) -----------------------------------------

function hasGmail(user) {
  const g = user.gmail || {};
  return Boolean(g.clientId && g.clientSecret && g.refreshToken);
}

// Exchange the long-lived refresh token for a short-lived access token.
async function gmailAccessToken(g) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: g.clientId,
      client_secret: g.clientSecret,
      refresh_token: g.refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const msg = data.error_description || data.error || `HTTP ${res.status}`;
    const err = new Error(
      `Google rejected the credentials: ${msg} — check the client ID/secret and refresh token, ` +
        `and that the OAuth consent screen lists your Gmail as a test user.`
    );
    err.handled = true;
    throw err;
  }
  return data.access_token;
}

function base64url(buf) {
  return Buffer.from(buf, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function buildMime({ from, to, replyTo, subject, html }) {
  const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    replyTo ? `Reply-To: ${replyTo}` : null,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ].filter(Boolean);
  const body = Buffer.from(html, 'utf8').toString('base64');
  return `${headers.join('\r\n')}\r\n\r\n${body}`;
}

async function sendViaGmail(user, { to, subject, html }) {
  const token = await gmailAccessToken(user.gmail);
  const raw = base64url(
    buildMime({ from: fromHeader(user), to, replyTo: user.replyTo || user.fromEmail, subject, html })
  );
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data.error && (data.error.message || data.error.status)) || `HTTP ${res.status}`;
    const err = new Error(`Gmail API rejected the send: ${msg}`);
    err.handled = true;
    throw err;
  }
  return { messageId: data.id };
}

// ---- SMTP (Nodemailer) -----------------------------------------------------

function makeTransport(smtp) {
  const port = Number(smtp.port) || 587;
  const secure = port === 465;
  return nodemailer.createTransport({
    host: smtp.host,
    port,
    secure,
    requireTLS: !secure,
    family: 4,
    auth: { user: smtp.username, pass: smtp.password },
  });
}

function hasSmtp(user) {
  const s = user.smtp || {};
  return Boolean(s.host && s.username && s.password);
}

function explainSmtpError(err) {
  const raw = (err && (err.response || err.message)) || 'Unknown error';
  const code = err && err.code ? ` [${err.code}]` : '';
  let hint = '';
  if (/invalid login|535|5\.7\.8|username and password not accepted/i.test(raw)) {
    hint =
      ' — the mail server rejected the login. For Gmail, use a 16-character App Password ' +
      'and set the username to your full email address.';
  } else if (/5\.7\.0|BadCredentials|application-specific/i.test(raw)) {
    hint = ' — enable 2-Step Verification and use an App Password.';
  } else if (/ECONNECTION|ETIMEDOUT|ENOTFOUND|getaddrinfo/i.test(raw)) {
    hint =
      ' — could not reach the SMTP host. Some hosts (Render free tier, Vercel) block outbound ' +
      'SMTP — use a paid instance, or switch the sending method to Gmail API / Resend.';
  } else if (/from|envelope|sender/i.test(raw)) {
    hint = ' — the From address must match the authenticated SMTP account.';
  }
  return `${raw}${code}${hint}`;
}

async function sendViaSmtp(user, { to, subject, html }) {
  const info = await makeTransport(user.smtp).sendMail({
    from: fromHeader(user),
    to,
    replyTo: user.replyTo || user.fromEmail,
    subject,
    html,
  });
  return { messageId: info.messageId };
}

// ---- Resend (HTTP API) -----------------------------------------------------

function resendKeyFor(user) {
  return (user.resend && user.resend.apiKey) || process.env.RESEND_API_KEY || '';
}

async function resendRequest(path, key, init = {}) {
  const res = await fetch(`https://api.resend.com${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function explainResendError(status, data) {
  const msg = (data && (data.message || data.error || data.name)) || `HTTP ${status}`;
  if (status === 401 || status === 403) {
    return `${msg} — the Resend API key was rejected. Check it in Sender settings (it starts with "re_").`;
  }
  if (/not verified|verify|domain/i.test(String(msg))) {
    return (
      `${msg} — your "From" address must be on a domain you've verified in Resend ` +
      `(resend.com → Domains). For a quick test, send from onboarding@resend.dev.`
    );
  }
  if (status === 422) return `${msg} — Resend rejected the request. Check the From and To addresses.`;
  return msg;
}

async function sendViaResend(user, { toList, subject, html }) {
  const { ok, status, data } = await resendRequest('/emails', resendKeyFor(user), {
    method: 'POST',
    body: JSON.stringify({
      from: fromHeader(user),
      to: toList,
      subject,
      html,
      reply_to: user.replyTo || user.fromEmail,
    }),
  });
  if (!ok) {
    const err = new Error(explainResendError(status, data));
    err.handled = true;
    throw err;
  }
  return { messageId: data.id };
}

// ---- Routes ----------------------------------------------------------------

const NEEDS = {
  gmail: 'Add your Google client ID, client secret and refresh token in Sender settings first.',
  smtp: 'Configure your SMTP credentials in Sender settings first.',
  resend: 'Add your Resend API key in Sender settings first.',
};

function configured(user, provider) {
  if (provider === 'gmail') return hasGmail(user);
  if (provider === 'resend') return Boolean(resendKeyFor(user));
  return hasSmtp(user);
}

// POST /api/mail/test — verify the active provider's credentials
router.post('/test', requireAuth, async (req, res) => {
  const provider = providerOf(req.user);
  if (!configured(req.user, provider)) return res.status(400).json({ error: NEEDS[provider] });
  try {
    if (provider === 'gmail') {
      // Getting an access token already proves the client ID/secret + refresh
      // token are valid. We then check the granted scope via tokeninfo — NOT a
      // Gmail read endpoint, since the send-only `gmail.send` scope can't read.
      const token = await gmailAccessToken(req.user.gmail);
      const r = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`
      );
      const info = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw Object.assign(new Error('Could not validate the Gmail access token.'), { handled: true });
      }
      if (!String(info.scope || '').includes('gmail.send')) {
        throw Object.assign(
          new Error(
            'The token is missing the gmail.send scope — regenerate the refresh token in OAuth ' +
              'Playground with the scope https://www.googleapis.com/auth/gmail.send.'
          ),
          { handled: true }
        );
      }
      return res.json({ ok: true, message: 'Gmail API connection succeeded.' });
    }
    if (provider === 'resend') {
      const { ok, status, data } = await resendRequest('/domains', resendKeyFor(req.user), { method: 'GET' });
      if (!ok) return res.status(400).json({ error: `Resend key check failed: ${explainResendError(status, data)}` });
      return res.json({ ok: true, message: 'Resend API key is valid.' });
    }
    await makeTransport(req.user.smtp).verify();
    res.json({ ok: true, message: 'SMTP connection succeeded.' });
  } catch (err) {
    console.error('[Provider test failed]', err);
    const message = err.handled ? err.message : explainSmtpError(err);
    res.status(400).json({ error: `Connection test failed: ${message}` });
  }
});

// POST /api/mail/send
router.post('/send', requireAuth, async (req, res) => {
  const { to, subject, bodyHtml } = req.body || {};
  if (!to || !subject || !bodyHtml) {
    return res.status(400).json({ error: 'Recipient, subject and body are required.' });
  }
  if (!req.user.fromEmail) {
    return res.status(400).json({ error: 'Set your From email in Sender settings first.' });
  }

  const provider = providerOf(req.user);
  if (!configured(req.user, provider)) {
    return res.status(400).json({ error: NEEDS[provider].replace('first.', 'before sending.') });
  }

  const html = buildEmailHtml({ bodyHtml });
  const toList = recipients(to);
  const toStr = toList.join(', ');
  const logBase = { userId: req.user.id, direction: 'outgoing', from: req.user.fromEmail, to: toStr, subject };

  try {
    let result;
    if (provider === 'gmail') result = await sendViaGmail(req.user, { to: toStr, subject, html });
    else if (provider === 'resend') result = await sendViaResend(req.user, { toList, subject, html });
    else result = await sendViaSmtp(req.user, { to: toStr, subject, html });

    await addLog({ id: id(), ...logBase, status: 'sent', messageId: result.messageId, at: Date.now() });
    res.json({ ok: true, messageId: result.messageId });
  } catch (err) {
    console.error('[Send failed]', err);
    const message = err.handled ? err.message : explainSmtpError(err);
    await addLog({ id: id(), ...logBase, status: 'failed', error: message, at: Date.now() });
    res.status(400).json({ error: `Send failed: ${message}` });
  }
});

export default router;
