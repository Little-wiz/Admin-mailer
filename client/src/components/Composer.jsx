import { useRef, useEffect, useState } from 'react';
import {
  FaBold, FaItalic, FaUnderline, FaStrikethrough,
  FaHeading, FaParagraph, FaFont, FaHighlighter,
  FaAlignLeft, FaAlignCenter, FaAlignRight, FaAlignJustify,
  FaListUl, FaListOl, FaLink, FaLinkSlash, FaImage, FaRegSquarePlus, FaEraser,
  FaRegAddressCard,
} from 'react-icons/fa6';
import ButtonDialog from './ButtonDialog.jsx';
import ImageDialog from './ImageDialog.jsx';
import FooterDialog from './FooterDialog.jsx';

// Rich-text editor over a contentEditable div, with a Google-Docs-style toolbar.
// It tracks the last selection inside the editor (savedRange) so dropdowns,
// color pickers and dialogs — which steal focus — can still apply to the text
// the manager had selected.

const FONTS = [
  { label: 'Default', value: '' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Tahoma', value: 'Tahoma, Geneva, sans-serif' },
  { label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
  { label: 'Trebuchet MS', value: "'Trebuchet MS', Helvetica, sans-serif" },
  { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Courier New', value: "'Courier New', monospace" },
  { label: 'Comic Sans MS', value: "'Comic Sans MS', cursive" },
];

const SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40];

function Btn({ title, onClick, active, children }) {
  // onMouseDown + preventDefault keeps the editor's text selection intact.
  return (
    <button
      type="button"
      className={`tool${active ? ' on' : ''}`}
      title={title}
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
    >
      {children}
    </button>
  );
}

export default function Composer({ bodyHtml, onChange }) {
  const editorRef = useRef(null);
  const savedRange = useRef(null);
  const [dialog, setDialog] = useState(null); // 'button' | 'image' | null

  // Keep the DOM in sync when the body is replaced externally (e.g. loading a
  // template) without disturbing the caret while typing.
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== bodyHtml) {
      editorRef.current.innerHTML = bodyHtml || '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bodyHtml]);

  // Remember the selection whenever it sits inside the editor.
  useEffect(() => {
    const onSel = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
        savedRange.current = range.cloneRange();
      }
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, []);

  const emit = () => {
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const restore = () => {
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (savedRange.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
  };

  // Run an execCommand with CSS styling on (produces inline styles that survive
  // in email, not deprecated <font> tags).
  const exec = (cmd, value = null) => {
    restore();
    document.execCommand('styleWithCSS', false, true);
    document.execCommand(cmd, false, value);
    emit();
  };

  // Wrap the current selection in a styled <span> — used for font size, which
  // execCommand can only do on a clumsy 1–7 scale.
  const styleSelection = (styleMap) => {
    restore();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const span = document.createElement('span');
    Object.assign(span.style, styleMap);
    try {
      range.surroundContents(span);
    } catch {
      const frag = range.extractContents();
      span.appendChild(frag);
      range.insertNode(span);
    }
    sel.removeAllRanges();
    emit();
  };

  const insertHtml = (html) => {
    restore();
    document.execCommand('insertHTML', false, html);
    emit();
  };

  const setFont = (value) => {
    if (!value) return;
    exec('fontName', value);
  };

  const setSize = (px) => {
    if (!px) return;
    styleSelection({ fontSize: `${px}px` });
  };

  const setHighlight = (color) => {
    restore();
    document.execCommand('styleWithCSS', false, true);
    if (!document.execCommand('hiliteColor', false, color)) {
      document.execCommand('backColor', false, color);
    }
    emit();
  };

  // Turn selected text into a link; if nothing is selected, ask for the text.
  const addLink = () => {
    restore();
    const sel = window.getSelection();
    const selected = sel && !sel.isCollapsed && sel.toString().trim();
    if (selected) {
      const url = window.prompt('Link URL', 'https://');
      if (url) exec('createLink', url);
    } else {
      const text = window.prompt('Link text');
      if (!text) return;
      const url = window.prompt('Link URL', 'https://');
      if (!url) return;
      const safe = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      insertHtml(`<a href="${url}">${safe}</a>`);
    }
  };

  return (
    <div className="composer">
      <div className="toolbar">
        <div className="toolbar-row">
          <select
            className="tool select font"
            defaultValue=""
            title="Font"
            onChange={(e) => {
              setFont(e.target.value);
              e.target.selectedIndex = 0;
            }}
          >
            {FONTS.map((f) => (
              <option key={f.label} value={f.value}>{f.label}</option>
            ))}
          </select>

          <select
            className="tool select size"
            defaultValue=""
            title="Font size"
            onChange={(e) => {
              setSize(e.target.value);
              e.target.selectedIndex = 0;
            }}
          >
            <option value="">Size</option>
            {SIZES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <Btn title="Bold" onClick={() => exec('bold')}><FaBold /></Btn>
          <Btn title="Italic" onClick={() => exec('italic')}><FaItalic /></Btn>
          <Btn title="Underline" onClick={() => exec('underline')}><FaUnderline /></Btn>
          <Btn title="Strikethrough" onClick={() => exec('strikeThrough')}><FaStrikethrough /></Btn>

          <label className="tool color" title="Text color">
            <FaFont />
            <input type="color" onChange={(e) => exec('foreColor', e.target.value)} />
          </label>
          <label className="tool color hl" title="Highlight color">
            <FaHighlighter />
            <input type="color" onChange={(e) => setHighlight(e.target.value)} />
          </label>
        </div>

        <div className="toolbar-row">
          <Btn title="Heading" onClick={() => exec('formatBlock', 'h2')}>
            <span className="ico-label"><FaHeading /><small>2</small></span>
          </Btn>
          <Btn title="Subheading" onClick={() => exec('formatBlock', 'h3')}>
            <span className="ico-label"><FaHeading /><small>3</small></span>
          </Btn>
          <Btn title="Normal text" onClick={() => exec('formatBlock', 'p')}><FaParagraph /></Btn>

          <span className="sep" />

          <Btn title="Align left" onClick={() => exec('justifyLeft')}><FaAlignLeft /></Btn>
          <Btn title="Align center" onClick={() => exec('justifyCenter')}><FaAlignCenter /></Btn>
          <Btn title="Align right" onClick={() => exec('justifyRight')}><FaAlignRight /></Btn>
          <Btn title="Justify" onClick={() => exec('justifyFull')}><FaAlignJustify /></Btn>

          <span className="sep" />

          <Btn title="Bulleted list" onClick={() => exec('insertUnorderedList')}><FaListUl /></Btn>
          <Btn title="Numbered list" onClick={() => exec('insertOrderedList')}><FaListOl /></Btn>

          <span className="sep" />

          <Btn title="Link selected text" onClick={addLink}><FaLink /></Btn>
          <Btn title="Remove link" onClick={() => exec('unlink')}><FaLinkSlash /></Btn>
          <Btn title="Insert image" onClick={() => setDialog('image')}><FaImage /></Btn>
          <Btn title="Insert button" onClick={() => setDialog('button')}>
            <FaRegSquarePlus /> <span className="btn-word">Button</span>
          </Btn>
          <Btn title="Insert footer (address block)" onClick={() => setDialog('footer')}>
            <FaRegAddressCard /> <span className="btn-word">Footer</span>
          </Btn>

          <span className="sep" />

          <Btn title="Clear formatting" onClick={() => { exec('removeFormat'); exec('unlink'); }}><FaEraser /></Btn>
        </div>
      </div>

      <div
        ref={editorRef}
        className="editor"
        contentEditable
        suppressContentEditableWarning
        onInput={emit}
        data-placeholder="Write your message…"
      />

      {dialog === 'button' && (
        <ButtonDialog
          onInsert={(html) => { insertHtml(html); setDialog(null); }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'image' && (
        <ImageDialog
          onInsert={(html) => { insertHtml(html); setDialog(null); }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'footer' && (
        <FooterDialog
          onInsert={(html) => { insertHtml(html); setDialog(null); }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
