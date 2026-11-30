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
    smtpHost: user.smtp?.host || '',
    smtpPort: user.smtp?.port || 587,
    smtpUsername: user.smtp?.username || '',
    smtpPassword: '', // never prefilled; blank = keep existing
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
          smtp: {
            host: form.smtpHost,
            port: Number(form.smtpPort),
            secure: Number(form.smtpPort) === 465,
            username: form.smtpUsername,
            password: form.smtpPassword, // blank keeps the stored one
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

  const testSmtp = async () => {
    setBusy(true);
    setMsg(null);
    try {
      // Save first so the test uses the latest credentials.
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
          address you control. The email body itself is fully yours to design in the
          composer — add your own logo, header and footer however you like.
        </p>
        <div className="grid2">
          <label className="field"><span>Company name</span>
            <input value={form.company} onChange={set('company')} /></label>
          <label className="field"><span>From name</span>
            <input value={form.fromName} onChange={set('fromName')} /></label>
          <label className="field"><span>From email</span>
            <input type="email" value={form.fromEmail} onChange={set('fromEmail')} /></label>
          <label className="field"><span>Reply-to</span>
            <input type="email" value={form.replyTo} onChange={set('replyTo')} /></label>
        </div>

        <h3 className="section">SMTP (your email provider)</h3>
        <p className="muted small">
          Your provider's outgoing mail server. For Gmail: smtp.gmail.com, port 587,
          and an app password. Encryption is set automatically from the port
          (587 = STARTTLS, 465 = SSL). The password is stored only to send your mail
          and is never shown back to you.
        </p>
        <div className="grid2">
          <label className="field"><span>SMTP host</span>
            <input value={form.smtpHost} onChange={set('smtpHost')} placeholder="smtp.yourprovider.com" /></label>
          <label className="field"><span>Port</span>
            <input type="number" value={form.smtpPort} onChange={set('smtpPort')} /></label>
          <label className="field"><span>Username (your full email address)</span>
            <input value={form.smtpUsername} onChange={set('smtpUsername')} placeholder="you@yourprovider.com" /></label>
          <label className="field"><span>Password {user.smtp?.configured && <em className="muted">(leave blank to keep)</em>}</span>
            <input type="password" value={form.smtpPassword} onChange={set('smtpPassword')} /></label>
        </div>

        {msg && <div className={msg.type === 'ok' ? 'ok' : 'error'}>{msg.text}</div>}

        <div className="modal-actions">
          <button className="btn" onClick={testSmtp} disabled={busy}>Test connection</button>
          <button className="btn primary" onClick={save} disabled={busy}>Save settings</button>
        </div>
      </div>
    </div>
  );
}
