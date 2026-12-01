import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { buildEmailHtml } from '../lib/emailHtml.js';
import { addLog, id } from '../store.js';

// Email is sent through Resend's HTTP API (https://resend.com) rather than raw
// SMTP. HTTP(S) on port 443 is never blocked by hosts like Render/Vercel, where
// outbound SMTP ports (25/465/587) are closed — so this works on the free tier.

const router = Router();

// The API key comes from the user's saved settings, or falls back to a
// server-wide RESEND_API_KEY env var. The env var is useful on hosts whose disk
// resets (Render's free tier wipes the JSON store on restart): the key then
// survives even when saved settings don't.
function resendKeyFor(user) {
  return (user.resend && user.resend.apiKey) || process.env.RESEND_API_KEY || '';
}

function fromHeader(user) {
  const name = user.fromName || user.company || '';
  return name ? `${name} <${user.fromEmail}>` : user.fromEmail;
}

function recipients(to) {
  return Array.isArray(to)
    ? to
    : String(to)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

async function resendRequest(path, key, init = {}) {
  const res = await fetch(`https://api.resend.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// Turn a Resend API error into something a person can act on.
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
  if (status === 422) {
    return `${msg} — Resend rejected the request. Check the From and To addresses.`;
  }
  return msg;
}

// POST /api/mail/test — verify the Resend API key works (read-only domains call)
router.post('/test', requireAuth, async (req, res) => {
  const key = resendKeyFor(req.user);
  if (!key) {
    return res.status(400).json({ error: 'Add your Resend API key in Sender settings first.' });
  }
  try {
    const { ok, status, data } = await resendRequest('/domains', key, { method: 'GET' });
    if (!ok) {
      return res.status(400).json({ error: `Resend key check failed: ${explainResendError(status, data)}` });
    }
    res.json({ ok: true, message: 'Resend API key is valid.' });
  } catch (err) {
    console.error('[Resend test failed]', err);
    res.status(400).json({ error: `Could not reach Resend: ${err.message}` });
  }
});

// POST /api/mail/send
router.post('/send', requireAuth, async (req, res) => {
  const { to, subject, bodyHtml } = req.body || {};
  if (!to || !subject || !bodyHtml) {
    return res.status(400).json({ error: 'Recipient, subject and body are required.' });
  }

  const key = resendKeyFor(req.user);
  if (!key) {
    return res.status(400).json({ error: 'Add your Resend API key in Sender settings before sending.' });
  }
  if (!req.user.fromEmail) {
    return res.status(400).json({ error: 'Set your From email in Sender settings first.' });
  }

  const html = buildEmailHtml({ bodyHtml });
  const toList = recipients(to);

  const logBase = {
    userId: req.user.id,
    direction: 'outgoing',
    from: req.user.fromEmail,
    to: toList.join(', '),
    subject,
  };

  try {
    const { ok, status, data } = await resendRequest('/emails', key, {
      method: 'POST',
      body: JSON.stringify({
        from: fromHeader(req.user),
        to: toList,
        subject,
        html,
        reply_to: req.user.replyTo || req.user.fromEmail,
      }),
    });

    if (!ok) {
      const message = explainResendError(status, data);
      addLog({ id: id(), ...logBase, status: 'failed', error: message, at: Date.now() });
      return res.status(400).json({ error: `Send failed: ${message}` });
    }

    addLog({ id: id(), ...logBase, status: 'sent', messageId: data.id, at: Date.now() });
    res.json({ ok: true, messageId: data.id });
  } catch (err) {
    console.error('[Send failed]', err);
    addLog({ id: id(), ...logBase, status: 'failed', error: err.message, at: Date.now() });
    res.status(400).json({ error: `Send failed: ${err.message}` });
  }
});

export default router;
