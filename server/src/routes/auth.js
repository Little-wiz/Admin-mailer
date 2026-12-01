import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { signToken, requireAuth } from '../middleware/auth.js';
import { publicUser } from '../lib/publicUser.js';
import { findUserByEmail, createUser, updateUser, id } from '../store.js';

const router = Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email and password are required.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }
  if (await findUserByEmail(email)) {
    return res.status(409).json({ error: 'An account with that email already exists.' });
  }

  const user = {
    id: id(),
    name,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    // Sender identity — defaults to the login email until the manager sets it.
    company: name,
    fromName: name,
    fromEmail: email,
    replyTo: email,
    logoUrl: '',
    accent: '#2563eb',
    // Sending method: 'gmail' (Gmail API), 'smtp' (Nodemailer), or 'resend' (HTTP API).
    provider: 'gmail',
    gmail: { clientId: '', clientSecret: '', refreshToken: '' },
    smtp: { host: 'smtp.gmail.com', port: 587, secure: false, username: '', password: '' },
    resend: { apiKey: '' },
    // Optional IMAP credentials, used only to read the "Incoming" tab.
    imap: { host: '', username: '', password: '' },
    createdAt: Date.now(),
  };
  await createUser(user);
  return res.json({ token: signToken(user.id), user: publicUser(user) });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = await findUserByEmail(email || '');
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  return res.json({ token: signToken(user.id), user: publicUser(user) });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// PUT /api/auth/settings  — sender identity + Resend key + optional IMAP
router.put('/settings', requireAuth, async (req, res) => {
  const {
    company,
    fromName,
    fromEmail,
    replyTo,
    logoUrl,
    accent,
    provider,
    gmail,
    smtp,
    resend,
    imap,
  } = req.body || {};

  const patch = {};
  if (company !== undefined) patch.company = company;
  if (fromName !== undefined) patch.fromName = fromName;
  if (fromEmail !== undefined) patch.fromEmail = fromEmail;
  if (replyTo !== undefined) patch.replyTo = replyTo;
  if (logoUrl !== undefined) patch.logoUrl = logoUrl;
  if (accent !== undefined) patch.accent = accent;
  if (provider === 'gmail' || provider === 'smtp' || provider === 'resend') patch.provider = provider;

  // The client never receives secrets back, so a blank value means "unchanged".
  if (gmail && typeof gmail === 'object') {
    const current = req.user.gmail || {};
    patch.gmail = {
      clientId: gmail.clientId ?? current.clientId ?? '',
      clientSecret: gmail.clientSecret ? gmail.clientSecret : current.clientSecret ?? '',
      refreshToken: gmail.refreshToken ? gmail.refreshToken : current.refreshToken ?? '',
    };
  }

  if (smtp && typeof smtp === 'object') {
    const current = req.user.smtp || {};
    patch.smtp = {
      host: smtp.host ?? current.host ?? '',
      port: Number(smtp.port ?? current.port ?? 587),
      secure: smtp.secure ?? current.secure ?? false,
      username: smtp.username ?? current.username ?? '',
      password: smtp.password ? smtp.password : current.password ?? '',
    };
  }

  if (resend && typeof resend === 'object') {
    const current = req.user.resend || {};
    patch.resend = { apiKey: resend.apiKey ? resend.apiKey : current.apiKey ?? '' };
  }

  if (imap && typeof imap === 'object') {
    const current = req.user.imap || {};
    patch.imap = {
      host: imap.host ?? current.host ?? '',
      username: imap.username ?? current.username ?? '',
      password: imap.password ? imap.password : current.password ?? '',
    };
  }

  const updated = await updateUser(req.user.id, patch);
  res.json({ user: publicUser(updated) });
});

export default router;
