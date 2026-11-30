import { STARTER_TEMPLATES } from '../lib/starterTemplates.js';

export default function Templates({ saved, onLoad, onDelete }) {
  return (
    <div className="templates">
      <h3 className="section">Starter templates</h3>
      <ul className="tpl-list">
        {STARTER_TEMPLATES.map((t) => (
          <li key={t.name}>
            <button className="tpl" onClick={() => onLoad(t)}>{t.name}</button>
          </li>
        ))}
      </ul>

      <h3 className="section">Your saved</h3>
      {saved.length === 0 ? (
        <p className="muted small">Nothing saved yet. Compose something and hit “Save”.</p>
      ) : (
        <ul className="tpl-list">
          {saved.map((t) => (
            <li key={t.id} className="tpl-row">
              <button className="tpl" onClick={() => onLoad(t)}>{t.name}</button>
              <button className="link danger" onClick={() => onDelete(t.id)} title="Delete">✕</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
