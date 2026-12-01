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

  const testKey = async () => {
    setBusy(true);
    setMsg(null);
    try {
      // Save first so the test uses the latest key.
      await save();
      const res = await api('/mail/test', { method: 'POST' });
      setMsg({ type: 'ok', text: res.message });
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  };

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
          address on a domain you've verified in Resend. The email body itself is
          fully yours to design in the composer — add your own logo, header and
          footer however you like.
        </p>
        <div className="grid2">
          <label className="field"><span>Company name</span>
            <input value={form.company} onChange={set('company')} /></label>
          <label className="field"><span>From name</span>
            <input value={form.fromName} onChange={set('fromName')} /></label>
          <label className="field"><span>From email</span>
            <input type="email" value={form.fromEmail} onChange={set('fromEmail')} placeholder="you@yourdomain.com" /></label>
          <label className="field"><span>Reply-to</span>
            <input type="email" value={form.replyTo} onChange={set('replyTo')} /></label>
        </div>

        <h3 className="section">Resend (sending)</h3>
        <p className="muted small">
          Email is sent through <a href="https://resend.com" target="_blank" rel="noreferrer">Resend</a>,
          which works on hosts that block SMTP. Create an API key at
          resend.com → API Keys, and verify your sending domain at resend.com → Domains
          so your “From” address is allowed. For a quick test you can send from
          <code> onboarding@resend.dev</code>. The key is stored only to send your mail
          and is never shown back to you.
        </p>
        <div className="grid2">
          <label className="field" style={{ gridColumn: '1 / -1' }}>
            <span>Resend API key {user.resend?.configured && <em className="muted">(saved — leave blank to keep)</em>}</span>
            <input type="password" value={form.resendKey} onChange={set('resendKey')} placeholder="re_..." autoComplete="off" />
          </label>
        </div>

        <h3 className="section">Incoming mail (IMAP) — optional</h3>
        <p className="muted small">
          Only needed to read the “Incoming” tab. Resend doesn't receive mail, so
          point this at your mailbox's IMAP server. For Gmail: imap.gmail.com with
          your full address and a 16-character app password. Leave blank to skip.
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
          <button className="btn" onClick={testKey} disabled={busy}>Test Resend key</button>
          <button className="btn primary" onClick={save} disabled={busy}>Save settings</button>
        </div>
      </div>
    </div>
  );
}
