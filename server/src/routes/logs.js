import { Router } from 'express';
import { ImapFlow } from 'imapflow';
import { requireAuth } from '../middleware/auth.js';
import { listLogs } from '../store.js';

const router = Router();

// GET /api/logs/sent — outgoing history we recorded on each send
router.get('/sent', requireAuth, async (req, res) => {
  res.json({ logs: await listLogs(req.user.id) });
});

function imapCreds(user) {
  const im = user.imap || {};
  return { host: im.host || '', username: im.username || '', password: im.password || '' };
}

async function fetchInbox(user, limit = 25) {
  const { host, username, password } = imapCreds(user);
  if (!host || !username || !password) {
    throw new Error('IMAP is not configured (needs host, username and password).');
  }

  const client = new ImapFlow({
    host,
    port: 993,
    secure: true,
    auth: { user: username, pass: password },
    logger: false,
  });

  await client.connect();
  const messages = [];
  const lock = await client.getMailboxLock('INBOX');
  try {
    const total = client.mailbox.exists || 0;
    if (total > 0) {
      const start = Math.max(1, total - limit + 1);
      for await (const msg of client.fetch(`${start}:*`, { envelope: true, flags: true })) {
        const env = msg.envelope || {};
        const first = (env.from && env.from[0]) || {};
        messages.push({
          uid: msg.uid,
          from: first.name || first.address || '(unknown)',
          fromAddress: first.address || '',
          subject: env.subject || '(no subject)',
          date: env.date ? new Date(env.date).getTime() : null,
          seen: msg.flags ? msg.flags.has('\\Seen') : true,
        });
      }
    }
  } finally {
    lock.release();
    await client.logout();
  }

  return messages.sort((a, b) => (b.date || 0) - (a.date || 0));
}

// GET /api/logs/inbox — live fetch of the most recent received messages
router.get('/inbox', requireAuth, async (req, res) => {
  const { host, username, password } = imapCreds(req.user);
  if (!host || !username || !password) {
    return res
      .status(400)
      .json({ error: 'Add your IMAP (incoming mail) credentials in Sender settings to read the inbox.' });
  }
  try {
    const messages = await fetchInbox(req.user, 25);
    res.json({ messages, host });
  } catch (err) {
    console.error('[Inbox fetch failed]', err);
    res.status(400).json({ error: `Could not read inbox: ${err.message}` });
  }
});

export default router;
