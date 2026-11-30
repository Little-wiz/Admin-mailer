import { useState } from 'react';

// Builds a customizable call-to-action button and returns email-safe HTML.
// Shows a live preview so the manager sees the exact button before inserting.

function esc(s = '') {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildButtonHtml({
  label,
  url,
  bg,
  color,
  align,
  radius,
  paddingY,
  paddingX,
  fullWidth,
}) {
  const display = fullWidth ? 'block' : 'inline-block';
  const btn =
    `<a href="${esc(url)}" style="background:${bg};color:${color};text-decoration:none;` +
    `padding:${paddingY}px ${paddingX}px;border-radius:${radius}px;display:${display};` +
    `font-family:Arial,Helvetica,sans-serif;font-weight:600;font-size:15px;text-align:center;">` +
    `${esc(label) || 'Button'}</a>`;
  return `<p style="text-align:${align};margin:20px 0;">${btn}</p>`;
}

export default function ButtonDialog({ onInsert, onClose }) {
  const [cfg, setCfg] = useState({
    label: 'Get started',
    url: 'https://',
    bg: '#2563eb',
    color: '#ffffff',
    align: 'center',
    radius: 8,
    paddingY: 12,
    paddingX: 24,
    fullWidth: false,
  });

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setCfg((c) => ({ ...c, [k]: v }));
  };

  const html = buildButtonHtml({
    ...cfg,
    radius: Number(cfg.radius),
    paddingY: Number(cfg.paddingY),
    paddingX: Number(cfg.paddingX),
  });

  const canInsert = cfg.label.trim() && /^https?:\/\/.+/.test(cfg.url.trim());

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal card dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Insert button</h2>
          <button className="link" onClick={onClose}>Close</button>
        </div>

        <div className="grid2">
          <label className="field"><span>Button text</span>
            <input value={cfg.label} onChange={set('label')} /></label>
          <label className="field"><span>Link URL</span>
            <input value={cfg.url} onChange={set('url')} placeholder="https://…" /></label>
          <label className="field"><span>Background</span>
            <input type="color" value={cfg.bg} onChange={set('bg')} /></label>
          <label className="field"><span>Text color</span>
            <input type="color" value={cfg.color} onChange={set('color')} /></label>
          <label className="field"><span>Alignment</span>
            <select value={cfg.align} onChange={set('align')}>
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select></label>
          <label className="field"><span>Corner radius: {cfg.radius}px</span>
            <input type="range" min="0" max="30" value={cfg.radius} onChange={set('radius')} /></label>
          <label className="field"><span>Vertical padding: {cfg.paddingY}px</span>
            <input type="range" min="6" max="24" value={cfg.paddingY} onChange={set('paddingY')} /></label>
          <label className="field"><span>Horizontal padding: {cfg.paddingX}px</span>
            <input type="range" min="10" max="48" value={cfg.paddingX} onChange={set('paddingX')} /></label>
          <label className="field checkbox">
            <input type="checkbox" checked={cfg.fullWidth} onChange={set('fullWidth')} />
            <span>Full width</span>
          </label>
        </div>

        <h3 className="section">Preview</h3>
        <div className="dialog-preview" dangerouslySetInnerHTML={{ __html: html }} />

        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!canInsert} onClick={() => onInsert(html)}>
            Insert button
          </button>
        </div>
        {!canInsert && <p className="muted small">Add button text and a valid https:// link.</p>}
      </div>
    </div>
  );
}
