import { useState } from 'react';
import { buildEmailHtml } from '../lib/emailHtml.js';

// Renders the exact email HTML inside a sandboxed iframe, at a phone or desktop
// width so the manager sees what the recipient will see.

export default function Preview({ user, subject, bodyHtml }) {
  const [device, setDevice] = useState('desktop'); // 'mobile' | 'desktop'

  const html = buildEmailHtml({ bodyHtml });

  const width = device === 'mobile' ? 375 : 600;

  return (
    <div className="preview">
      <div className="preview-head">
        <div className="device-toggle">
          <button
            className={device === 'desktop' ? 'active' : ''}
            onClick={() => setDevice('desktop')}
          >
            🖥 Desktop
          </button>
          <button
            className={device === 'mobile' ? 'active' : ''}
            onClick={() => setDevice('mobile')}
          >
            📱 Mobile
          </button>
        </div>
      </div>

      <div className="preview-meta">
        <div><span className="muted">From</span> {user.fromName || user.company} &lt;{user.fromEmail}&gt;</div>
        <div><span className="muted">Subject</span> {subject || <em className="muted">(no subject)</em>}</div>
      </div>

      <div className="preview-stage">
        <iframe
          title="Email preview"
          sandbox=""
          srcDoc={html}
          style={{ width, maxWidth: '100%', height: 560, border: '1px solid #e5e7eb', borderRadius: 8, background: '#fff' }}
        />
      </div>
    </div>
  );
}
