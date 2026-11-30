import { useState } from 'react';

// Insert an image either by pasting a hosted URL (best for real email) or by
// uploading a file, which is embedded as a data URL. Lets the manager set width
// and alignment, with a live preview.

function esc(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildImageHtml({ src, alt, width, align }) {
  return (
    `<p style="text-align:${align};margin:14px 0;">` +
    `<img src="${esc(src)}" alt="${esc(alt)}" style="max-width:${width}%;height:auto;border:0;display:inline-block;" />` +
    `</p>`
  );
}

export default function ImageDialog({ onInsert, onClose }) {
  const [src, setSrc] = useState('');
  const [alt, setAlt] = useState('');
  const [width, setWidth] = useState(100);
  const [align, setAlign] = useState('center');
  const [fromUpload, setFromUpload] = useState(false);
  const [note, setNote] = useState('');

  const onFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNote('That file is not an image.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setNote('Heads up: images over ~1MB embedded this way bloat the email and may be blocked. A hosted URL is better.');
    } else {
      setNote('');
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSrc(reader.result);
      setFromUpload(true);
    };
    reader.readAsDataURL(file);
  };

  const html = buildImageHtml({ src, alt, width: Number(width), align });
  const canInsert = Boolean(src);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal card dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Insert image</h2>
          <button className="link" onClick={onClose}>Close</button>
        </div>

        <label className="field"><span>Image URL (recommended for sending)</span>
          <input
            value={fromUpload ? '' : src}
            onChange={(e) => { setSrc(e.target.value); setFromUpload(false); setNote(''); }}
            placeholder="https://yourcompany.com/image.png"
          />
        </label>

        <div className="or-row"><span>or</span></div>

        <label className="field"><span>Upload from your computer</span>
          <input type="file" accept="image/*" onChange={onFile} />
        </label>
        {note && <p className="muted small">{note}</p>}

        <div className="grid2">
          <label className="field"><span>Alt text</span>
            <input value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Describe the image" /></label>
          <label className="field"><span>Alignment</span>
            <select value={align} onChange={(e) => setAlign(e.target.value)}>
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select></label>
          <label className="field"><span>Width: {width}%</span>
            <input type="range" min="10" max="100" value={width} onChange={(e) => setWidth(e.target.value)} /></label>
        </div>

        {canInsert && (
          <>
            <h3 className="section">Preview</h3>
            <div className="dialog-preview" dangerouslySetInnerHTML={{ __html: html }} />
          </>
        )}

        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!canInsert} onClick={() => onInsert(html)}>
            Insert image
          </button>
        </div>
      </div>
    </div>
  );
}
