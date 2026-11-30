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
  if (findUserByEmail(email)) {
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
    smtp: { host: '', port: 587, secure: false, username: '', password: '' },
    createdAt: Date.now(),
  };
  createUser(user);
  return res.json({ token: signToken(user.id), user: publicUser(user) });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = findUserByEmail(email || '');
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  return res.json({ token: signToken(user.id), user: publicUser(user) });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// PUT /api/auth/settings  — sender identity + SMTP credentials
router.put('/settings', requireAuth, (req, res) => {
  const {
    company,
    fromName,
    fromEmail,
    replyTo,
    logoUrl,
    accent,
    smtp,
  } = req.body || {};

  const patch = {};
  if (company !== undefined) patch.company = company;
  if (fromName !== undefined) patch.fromName = fromName;
  if (fromEmail !== undefined) patch.fromEmail = fromEmail;
  if (replyTo !== undefined) patch.replyTo = replyTo;
  if (logoUrl !== undefined) patch.logoUrl = logoUrl;
  if (accent !== undefined) patch.accent = accent;

  if (smtp && typeof smtp === 'object') {
    const current = req.user.smtp || {};
    patch.smtp = {
      host: smtp.host ?? current.host ?? '',
      port: Number(smtp.port ?? current.port ?? 587),
      secure: smtp.secure ?? current.secure ?? false,
      username: smtp.username ?? current.username ?? '',
      // Keep the stored password if the client sends a blank one (it never
      // receives the real password back, so blank = "unchanged").
      password: smtp.password ? smtp.password : current.password ?? '',
    };
  }

  const updated = updateUser(req.user.id, patch);
  res.json({ user: publicUser(updated) });
});

export default router;
