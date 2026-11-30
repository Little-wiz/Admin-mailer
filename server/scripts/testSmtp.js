// Standalone SMTP diagnostic. Reads the stored credentials for one account and
// asks the mail server to verify them — it does NOT send any email. Prints the
// server's exact response so you can see why a login is being rejected.
//
// Usage (from the server/ folder):
//   node scripts/testSmtp.js you@gmail.com

import dns from 'node:dns';
import nodemailer from 'nodemailer';
import { findUserByEmail } from '../src/store.js';

dns.setDefaultResultOrder('ipv4first');

const email = process.argv[2];
if (!email) {
  console.error('Usage: node scripts/testSmtp.js <account-email>');
  process.exit(1);
}

const user = findUserByEmail(email);
if (!user) {
  console.error(`No account found for "${email}".`);
  process.exit(1);
}

const s = user.smtp || {};
const port = Number(s.port) || 587;
const secure = port === 465; // 465 = implicit SSL; 587/25 = STARTTLS
console.log(`\nTesting SMTP for ${email}`);
console.log(`  host:     ${s.host}`);
console.log(`  port:     ${port}`);
console.log(`  secure:   ${secure} (auto from port)`);
console.log(`  username: ${s.username}`);
console.log(`  password: ${(s.password || '').length} chars (value hidden)\n`);

const transport = nodemailer.createTransport({
  host: s.host,
  port,
  secure,
  requireTLS: !secure,
  family: 4,
  auth: { user: s.username, pass: s.password },
});

try {
  await transport.verify();
  console.log('✅  SMTP connection succeeded — these credentials are valid.');
  console.log('    If the app still fails, restart the backend so it runs the latest code.');
} catch (err) {
  console.error('❌  SMTP login failed. The server said:\n');
  if (err.response) console.error('    response: ' + err.response);
  console.error('    message:  ' + err.message);
  if (err.code) console.error('    code:     ' + err.code);
  console.error('\n    535 / 5.7.8  = username or App Password not accepted.');
  console.error('    534 / 5.7.9  = an App Password is required (turn on 2-Step Verification).');
  console.error('    5.7.14 / blocked = Gmail blocked the sign-in; approve it in your Google security settings.');
}
