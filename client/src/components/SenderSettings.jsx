import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function SenderSettings({ onClose }) {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    company: user.company || '',
    fromName: user.fromName || '',
    fromEmail: user.fromEmail || '',
    replyTo: user.replyTo || '',
    provider: user.provider || 'gmail',
    gmailClientId: user.gmail?.clientId || '',
    gmailClientSecret: '', // never prefilled; blank = keep existing
    gmailRefreshToken: '', // never prefilled; blank = keep existing
    smtpHost: user.smtp?.host || 'smtp.gmail.com',
    smtpPort: user.smtp?.port || 587,
    smtpUsername: user.smtp?.username || '',
    smtpPassword: '', // never prefilled; blank = keep existing
    resendKey: '', // never prefilled; blank = keep existing
    imapHost: user.imap?.host || '',
    imapUsername: user.imap?.username || '',
    imapPassword: '', // never prefilled; blank = keep existing
  });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
  };

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api('/auth/settings', {
        method: 'PUT',
        body: {
          company: form.company,
          fromName: form.fromName,
          fromEmail: form.fromEmail,
          replyTo: form.replyTo,
          provider: form.provider,
          gmail: {
            clientId: form.gmailClientId,
            clientSecret: form.gmailClientSecret, // blank keeps the stored one
            refreshToken: form.gmailRefreshToken, // blank keeps the stored one
          },
          smtp: {
            host: form.smtpHost,
            port: Number(form.smtpPort),
            secure: Number(form.smtpPort) === 465,
            username: form.smtpUsername,
            password: form.smtpPassword, // blank keeps the stored one
          },
          resend: { apiKey: form.resendKey }, // blank keeps the stored one
          imap: {
            host: form.imapHost,
            username: form.imapUsername,
            password: form.imapPassword, // blank keeps the stored one
          },
        },
      });
      await refreshUser();
      setMsg({ type: 'ok', text: 'Settings saved.' });
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const testConn = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await save(); // save first so the test uses the latest values
      const res = await api('/mail/test', { method: 'POST' });
      setMsg({ type: 'ok', text: res.message });
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const testLabel =
    form.provider === 'gmail'
      ? 'Test Gmail API'
      : form.provider === 'resend'
        ? 'Test Resend key'
        : 'Test connection';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Sender settings</h2>
          <button className="link" onClick={onClose}>Close</button>
        </div>

        <h3 className="section">Your identity</h3>
        <p className="muted small">
          This is who your emails come from. Use your own company's details and an
          address you control. The email body itself is designed entirely in the
          composer — logo, header and footer included.
        </p>
        <div className="grid2">
          <label className="field"><span>Company name</span>
            <input value={form.company} onChange={set('company')} /></label>
          <label className="field"><span>From name</span>
            <input value={form.fromName} onChange={set('fromName')} /></label>
          <label className="field"><span>From email</span>
            <input type="email" value={form.fromEmail} onChange={set('fromEmail')} placeholder="you@yourprovider.com" /></label>
          <label className="field"><span>Reply-to</span>
            <input type="email" value={form.replyTo} onChange={set('replyTo')} /></label>
        </div>

        <h3 className="section">Sending method</h3>
        <div className="grid2">
          <label className="field" style={{ gridColumn: '1 / -1' }}>
            <span>How to send your mail</span>
            <select value={form.provider} onChange={set('provider')}>
              <option value="gmail">Gmail API — send from your Gmail, free, works anywhere</option>
              <option value="smtp">SMTP — your own mail server (needs a host that allows SMTP)</option>
              <option value="resend">Resend (HTTP API) — needs a verified domain</option>
            </select>
          </label>
        </div>

        {form.provider === 'gmail' && (
          <>
            <p className="muted small">
              Sends through the <strong>Gmail API</strong> over HTTPS — so it works even on
              hosts that block SMTP (Render free tier), and mail comes from your real Gmail
              address. One-time setup in Google Cloud: enable the Gmail API, create an OAuth
              client, and generate a <strong>refresh token</strong> (full steps in SETUP.md).
              Paste the three values below. Set your From email to that Gmail address.
            </p>
            <div className="grid2">
              <label className="field" style={{ gridColumn: '1 / -1' }}><span>OAuth client ID</span>
                <input value={form.gmailClientId} onChange={set('gmailClientId')} placeholder="xxxx.apps.googleusercontent.com" autoComplete="off" /></label>
              <label className="field"><span>Client secret {user.gmail?.configured && <em className="muted">(saved — blank to keep)</em>}</span>
                <input type="password" value={form.gmailClientSecret} onChange={set('gmailClientSecret')} placeholder="GOCSPX-..." autoComplete="off" /></label>
              <label className="field"><span>Refresh token {user.gmail?.configured && <em className="muted">(saved — blank to keep)</em>}</span>
                <input type="password" value={form.gmailRefreshToken} onChange={set('gmailRefreshToken')} placeholder="1//0g..." autoComplete="off" /></label>
            </div>
          </>
        )}

        {form.provider === 'smtp' && (
          <>
            <p className="muted small">
              Your provider's outgoing mail server. For Gmail: <code>smtp.gmail.com</code>,
              port 587, and a 16-character <strong>App Password</strong> (Google Account →
              Security → App passwords — not your normal password). Encryption is set
              automatically from the port (587 = STARTTLS, 465 = SSL).
              <br />
              <em>Note:</em> SMTP needs a host that allows outbound SMTP — a paid Render
              instance, a VPS, etc. (the free tier blocks it — use Gmail API there instead).
            </p>
            <div className="grid2">
              <label className="field"><span>SMTP host</span>
                <input value={form.smtpHost} onChange={set('smtpHost')} placeholder="smtp.gmail.com" /></label>
              <label className="field"><span>Port</span>
                <input type="number" value={form.smtpPort} onChange={set('smtpPort')} /></label>
              <label className="field"><span>Username (your full email address)</span>
                <input value={form.smtpUsername} onChange={set('smtpUsername')} placeholder="you@gmail.com" /></label>
              <label className="field"><span>Password {user.smtp?.configured && <em className="muted">(saved — leave blank to keep)</em>}</span>
                <input type="password" value={form.smtpPassword} onChange={set('smtpPassword')} autoComplete="off" /></label>
            </div>
          </>
        )}

        {form.provider === 'resend' && (
          <>
            <p className="muted small">
              Email is sent through <a href="https://resend.com" target="_blank" rel="noreferrer">Resend</a>,
              which works on hosts that block SMTP. Create an API key at resend.com → API Keys,
              and verify your sending domain at resend.com → Domains so your “From” address is
              allowed. For a quick test, send from <code>onboarding@resend.dev</code>.
            </p>
            <div className="grid2">
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                <span>Resend API key {user.resend?.configured && <em className="muted">(saved — leave blank to keep)</em>}</span>
                <input type="password" value={form.resendKey} onChange={set('resendKey')} placeholder="re_..." autoComplete="off" />
              </label>
            </div>
          </>
        )}

        <h3 className="section">Incoming mail (IMAP) — optional</h3>
        <p className="muted small">
          Only needed to read the “Incoming” tab. For Gmail: <code>imap.gmail.com</code>,
          your full address, and a 16-character app password. Leave blank to skip.
        </p>
        <div className="grid2">
          <label className="field"><span>IMAP host</span>
            <input value={form.imapHost} onChange={set('imapHost')} placeholder="imap.gmail.com" /></label>
          <label className="field"><span>Username (full email address)</span>
            <input value={form.imapUsername} onChange={set('imapUsername')} placeholder="you@yourprovider.com" /></label>
          <label className="field"><span>Password {user.imap?.configured && <em className="muted">(leave blank to keep)</em>}</span>
            <input type="password" value={form.imapPassword} onChange={set('imapPassword')} autoComplete="off" /></label>
        </div>

        {msg && <div className={msg.type === 'ok' ? 'ok' : 'error'}>{msg.text}</div>}

        <div className="modal-actions">
          <button className="btn" onClick={testConn} disabled={busy}>
            {testLabel}
          </button>
          <button className="btn primary" onClick={save} disabled={busy}>Save settings</button>
        </div>
      </div>
    </div>
  );
}
