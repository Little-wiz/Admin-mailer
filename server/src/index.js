import 'dotenv/config';
import dns from 'node:dns';
import express from 'express';
import cors from 'cors';

// Prefer IPv4 when resolving hostnames. On networks with broken IPv6, Node
// would otherwise try an unreachable IPv6 address first and SMTP sends stall.
dns.setDefaultResultOrder('ipv4first');

import { initStore } from './store.js';
import authRoutes from './routes/auth.js';
import mailRoutes from './routes/mail.js';
import templateRoutes from './routes/templates.js';
import logRoutes from './routes/logs.js';

const app = express();

const origins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim());

app.use(cors({ origin: origins }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/mail', mailRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/logs', logRoutes);

const PORT = process.env.PORT || 5000;

// Initialise the data store (create Postgres tables, or ensure the JSON file)
// before accepting requests, so the first login/register can't race it.
initStore()
  .then((backend) => {
    app.listen(PORT, () => {
      console.log(`Admin Mailer API listening on http://localhost:${PORT} (store: ${backend})`);
    });
  })
  .catch((err) => {
    console.error('[store init failed]', err);
    process.exit(1);
  });
