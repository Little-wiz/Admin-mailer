import { useState } from 'react';

// Inserts a professional email footer: a divider followed by a muted block with
// the company name, physical mailing address, a contact/customer-service line,
// an optional website, and optional fine print (e.g. why they're receiving it).
// Only the fields you fill in are rendered.

function esc(s = '') {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function lines(addr) {
  return esc(addr)
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .join('<br/>');
}

export function buildFooterHtml({ company, address, contact, website, legal }) {
  // Spread the footer across columns (table-based so it holds up in email
  // clients), with a barely-visible divider separating it from the body.
  const cols = [];

  if (company || address) {
    let c = '';
    if (company) c += `<strong style="color:#374151;">${esc(company)}</strong>`;
    if (company && address) c += '<br/>';
    if (address) c += lines(address);
    cols.push(c);
  }
  if (contact) cols.push(esc(contact));
  if (website) {
    const url = /^https?:\/\//.test(website) ? website : `https://${website}`;
    cols.push(`<a href="${esc(url)}" style="color:#6b7280;text-decoration:none;">${esc(website)}</a>`);
  }

  const width = cols.length ? Math.floor(100 / cols.length) : 100;
  // Gap between columns via a small padding INSIDE the cell. With
  // table-layout:fixed the column width is authoritative and this padding stays
  // inside it, so the table never grows past 100% of the body width.
  const tds = cols
    .map((c, i) => {
      const pad = i < cols.length - 1 ? 'padding:0 16px 0 0;' : 'padding:0;';
      return `<td style="width:${width}%;vertical-align:top;word-break:break-word;${pad}">${c}</td>`;
    })
    .join('');

  const legalHtml = legal
    ? `<p style="margin:14px 0 0;font-size:11px;line-height:1.6;color:#9ca3af;">${esc(legal)}</p>`
    : '';

  return (
    `<div style="border-top:1px solid #edf0f4;margin:28px 0 0;padding-top:16px;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" ` +
    `style="width:100%;table-layout:fixed;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:#6b7280;">` +
    `<tr>${tds}</tr>` +
    `</table>` +
    legalHtml +
    `</div>`
  );
}

export default function FooterDialog({ onInsert, onClose }) {
  const [cfg, setCfg] = useState({
    company: '',
    address: '',
    contact: 'Questions? Contact customer service at support@yourcompany.com.',
    website: '',
    legal: 'You are receiving this email because you are a customer of our company.',
  });

  const set = (k) => (e) => setCfg((c) => ({ ...c, [k]: e.target.value }));
  const html = buildFooterHtml(cfg);
  const canInsert = Boolean(cfg.company.trim() || cfg.address.trim());

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal card dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Insert footer</h2>
          <button className="link" onClick={onClose}>Close</button>
        </div>

        <label className="field"><span>Company name</span>
          <input value={cfg.company} onChange={set('company')} placeholder="Your Company, Inc." /></label>

        <label className="field"><span>Mailing address</span>
          <textarea
            rows={3}
            value={cfg.address}
            onChange={set('address')}
            placeholder={'123 Market Street, Suite 400\nSan Francisco, CA 94105'}
            style={{ padding: '10px 12px', border: '1px solid var(--line-strong)', borderRadius: 'var(--radius-sm)', fontFamily: 'inherit', fontSize: 14, resize: 'vertical' }}
          />
        </label>

        <label className="field"><span>Contact / customer-service line</span>
          <input value={cfg.contact} onChange={set('contact')} /></label>

        <label className="field"><span>Website (optional)</span>
          <input value={cfg.website} onChange={set('website')} placeholder="yourcompany.com" /></label>

        <label className="field"><span>Fine print (optional)</span>
          <input value={cfg.legal} onChange={set('legal')} /></label>

        <h3 className="section">Preview</h3>
        <div className="dialog-preview" dangerouslySetInnerHTML={{ __html: html }} />

        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!canInsert} onClick={() => onInsert(html)}>
            Insert footer
          </button>
        </div>
        {!canInsert && <p className="muted small">Add at least a company name or address.</p>}
      </div>
    </div>
  );
}
