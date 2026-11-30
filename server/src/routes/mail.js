import { Router } from 'express';
import nodemailer from 'nodemailer';
import { requireAuth } from '../middleware/auth.js';
import { buildEmailHtml } from '../lib/emailHtml.js';
import { addLog, id } from '../store.js';

const router = Router();

function makeTransport(smtp) {
  const port = Number(smtp.port) || 587;
  const secure = port === 465; // 465 = implicit SSL; 587/25 = STARTTLS
  return nodemailer.createTransport({
    host: smtp.host,
    port,
    secure,
    requireTLS: !secure, // enforce the STARTTLS upgrade on 587
    family: 4, // force IPv4 — many networks have broken IPv6 to mail servers
    auth: { user: smtp.username, pass: smtp.password },
  });
}

function hasSmtp(user) {
  const s = user.smtp || {};
  return Boolean(s.host && s.username && s.password);
}

// Turn a raw nodemailer/SMTP error into something a person can act on.
function explainSmtpError(err) {
  const raw = (err && (err.response || err.message)) || 'Unknown error';
  const code = err && err.code ? ` [${err.code}]` : '';
  let hint = '';
  if (/invalid login|535|5\.7\.8|username and password not accepted/i.test(raw)) {
    hint =
      ' — Gmail rejected the login. Use a 16-character App Password (not your normal password), ' +
      'and set the SMTP username to your full email address.';
  } else if (/5\.7\.0|BadCredentials|application-specific/i.test(raw)) {
    hint = ' — enable 2-Step Verification and use an App Password.';
  } else if (/ECONNECTION|ETIMEDOUT|ENOTFOUND|getaddrinfo/i.test(raw)) {
    hint = ' — could not reach the SMTP host. Check the host name and port.';
  } else if (/from|envelope|sender/i.test(raw)) {
    hint = ' — the From address must match the authenticated SMTP account.';
  }
  return `${raw}${code}${hint}`;
}

// POST /api/mail/test  — verify the manager's SMTP credentials connect
router.post('/test', requireAuth, async (req, res) => {
  if (!hasSmtp(req.user)) {
    return res.status(400).json({ error: 'Add your SMTP host, username and password first.' });
  }
  try {
    await makeTransport(req.user.smtp).verify();
    res.json({ ok: true, message: 'SMTP connection succeeded.' });
  } catch (err) {
    console.error('[SMTP test failed]', err);
    res.status(400).json({ error: `SMTP connection failed: ${explainSmtpError(err)}` });
  }
});

// POST /api/mail/send
router.post('/send', requireAuth, async (req, res) => {
  const { to, subject, bodyHtml } = req.body || {};
  if (!to || !subject || !bodyHtml) {
    return res.status(400).json({ error: 'Recipient, subject and body are required.' });
  }
  if (!hasSmtp(req.user)) {
    return res
      .status(400)
      .json({ error: 'Configure your SMTP credentials in Sender Settings before sending.' });
  }

  const html = buildEmailHtml({ bodyHtml });

  try {
    const info = await makeTransport(req.user.smtp).sendMail({
      from: `"${req.user.fromName || req.user.company}" <${req.user.fromEmail}>`,
      to,
      replyTo: req.user.replyTo || req.user.fromEmail,
      subject,
      html,
    });
    addLog({
      id: id(),
      userId: req.user.id,
      direction: 'outgoing',
      status: 'sent',
      from: req.user.fromEmail,
      to,
      subject,
      messageId: info.messageId,
      at: Date.now(),
    });
    res.json({ ok: true, messageId: info.messageId, accepted: info.accepted });
  } catch (err) {
    console.error('[Send failed]', err);
    const message = explainSmtpError(err);
    addLog({
      id: id(),
      userId: req.user.id,
      direction: 'outgoing',
      status: 'failed',
      from: req.user.fromEmail,
      to,
      subject,
      error: message,
      at: Date.now(),
    });
    res.status(400).json({ error: `Send failed: ${message}` });
  }
});

export default router;
