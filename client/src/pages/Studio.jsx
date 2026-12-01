import { useEffect, useState } from 'react';
import { FiEdit3, FiMail } from 'react-icons/fi';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api.js';
import Composer from '../components/Composer.jsx';
import Preview from '../components/Preview.jsx';
import SenderSettings from '../components/SenderSettings.jsx';
import Templates from '../components/Templates.jsx';
import Messages from '../components/Messages.jsx';

function fillVars(str, user) {
  return (str || '').replaceAll('{{company}}', user.company || 'your company');
}

export default function Studio() {
  const { user, logout } = useAuth();
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [saved, setSaved] = useState([]);
  const [showSettings, setShowSettings] = useState(false);
  const [msg, setMsg] = useState(null);
  const [sending, setSending] = useState(false);
  const [view, setView] = useState('compose'); // 'compose' | 'messages'

  const loadTemplates = async () => {
    try {
      const { templates } = await api('/templates');
      setSaved(templates);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplate = (t) => {
    setSubject(fillVars(t.subject, user));
    setBodyHtml(fillVars(t.bodyHtml, user));
    setMsg(null);
  };

  const saveTemplate = async () => {
    const name = window.prompt('Save as template — name it:');
    if (!name) return;
    try {
      await api('/templates', { method: 'POST', body: { name, subject, bodyHtml } });
      await loadTemplates();
      setMsg({ type: 'ok', text: `Saved “${name}”.` });
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    }
  };

  const deleteTemplate = async (tplId) => {
    if (!window.confirm('Delete this template?')) return;
    await api(`/templates/${tplId}`, { method: 'DELETE' });
    await loadTemplates();
  };

  const send = async () => {
    setMsg(null);
    if (!to.trim()) return setMsg({ type: 'err', text: 'Add at least one recipient.' });
    if (!subject.trim()) return setMsg({ type: 'err', text: 'Add a subject.' });
    const sendReady =
      user.provider === 'gmail'
        ? user.gmail?.configured
        : user.provider === 'resend'
          ? user.resend?.configured
          : user.smtp?.configured;
    if (!sendReady)
      return setMsg({
        type: 'err',
        text:
          user.provider === 'gmail'
            ? 'Add your Gmail API credentials in Sender settings first.'
            : user.provider === 'resend'
              ? 'Add your Resend API key in Sender settings first.'
              : 'Set up your SMTP credentials in Sender settings first.',
      });

    setSending(true);
    try {
      await api('/mail/send', { method: 'POST', body: { to, subject, bodyHtml } });
      setMsg({ type: 'ok', text: `Sent to ${to}.` });
    } catch (err) {
      setMsg({ type: 'err', text: err.message });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="studio">
      <header className="topbar">
        <div className="brand-sm"><Logo size={26} /> <span className="wordmark">Admin&nbsp;Mailer</span></div>
        <nav className="topnav">
          <button className={view === 'compose' ? 'navbtn on' : 'navbtn'} onClick={() => setView('compose')}>
            <FiEdit3 /> <span>Compose</span>
          </button>
          <button className={view === 'messages' ? 'navbtn on' : 'navbtn'} onClick={() => setView('messages')}>
            <FiMail /> <span>Messages</span>
          </button>
        </nav>
        <div className="top-right">
          {!(user.provider === 'gmail'
            ? user.gmail?.configured
            : user.provider === 'resend'
              ? user.resend?.configured
              : user.smtp?.configured) && (
            <span className="badge warn">
              {user.provider === 'gmail'
                ? 'Gmail API not set up'
                : user.provider === 'resend'
                  ? 'Resend key not set'
                  : 'SMTP not set up'}
            </span>
          )}
          <span className="muted small">{user.fromEmail}</span>
          <button className="btn" onClick={() => setShowSettings(true)}>Sender settings</button>
          <button className="link" onClick={logout}>Sign out</button>
        </div>
      </header>

      {view === 'messages' && <Messages />}

      {view === 'compose' && (
      <div className="studio-grid">
        <aside className="sidebar card">
          <Templates saved={saved} onLoad={loadTemplate} onDelete={deleteTemplate} />
        </aside>

        <main className="editor-col card">
          <label className="field"><span>To</span>
            <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="recipient@example.com, another@example.com" />
          </label>
          <label className="field"><span>Subject</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject line" />
          </label>

          <Composer bodyHtml={bodyHtml} onChange={setBodyHtml} />

          {msg && <div className={msg.type === 'ok' ? 'ok' : 'error'}>{msg.text}</div>}

          <div className="editor-actions">
            <button className="btn" onClick={saveTemplate}>Save as template</button>
            <button className="btn primary" onClick={send} disabled={sending}>
              {sending ? 'Sending…' : 'Send email'}
            </button>
          </div>
        </main>

        <section className="preview-col card">
          <Preview user={user} subject={subject} bodyHtml={bodyHtml} />
        </section>
      </div>
      )}

      {showSettings && <SenderSettings onClose={() => setShowSettings(false)} />}
    </div>
  );
}
