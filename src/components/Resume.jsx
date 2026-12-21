import { forwardRef, useEffect, useRef, useState } from 'react';
import { newBullet } from '../lib/model.js';
import { ICON_PATHS, cleanUrl, iconFor } from '../lib/icons.js';
import { safeHref } from '../lib/sanitize.js';
import { useAi } from './AiContext.jsx';

// ---- helpers -------------------------------------------------------------

const href = safeHref;

/** Render **bold** markup. */
export function Rich({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <b key={i}>{part.slice(2, -2)}</b>
      : <span key={i}>{part}</span>
  );
}

/**
 * Click-to-edit text. Idle: renders the formatted value. Active: a plain-text
 * contentEditable showing the raw value (with **bold** markers). Enter/blur
 * saves, Esc cancels.
 */
function Ed({ value, onChange, display, placeholder, link, rich, className = '' }) {
  const [editing, setEditing] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!editing || !ref.current) return;
    const el = ref.current;
    el.focus();
    const r = document.createRange();
    r.selectNodeContents(el);
    r.collapse(false);
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }, [editing]);

  if (editing) {
    return (
      <span
        ref={ref}
        className={`ed editing ${className}`}
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        spellCheck
        onBlur={(e) => {
          const v = e.currentTarget.innerText.replace(/\s*\n+\s*/g, ' ').trim();
          setEditing(false);
          if (v !== value) onChange(v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
          if (e.key === 'Escape') { e.currentTarget.textContent = value; e.currentTarget.blur(); }
        }}
      >{value}</span>
    );
  }
  const Tag = link ? 'a' : 'span';
  return (
    <Tag
      className={`ed ${className}`}
      href={link || undefined}
      tabIndex={0}
      title="Click to edit"
      onClick={(e) => { e.preventDefault(); setEditing(true); }}
      onKeyDown={(e) => { if (e.key === 'Enter') setEditing(true); }}
    >
      {value ? (display ?? (rich ? <Rich text={value} /> : value)) : <span className="ph">{placeholder}</span>}
    </Tag>
  );
}

const Icon = ({ name }) => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={ICON_PATHS[name] || ICON_PATHS.link} /></svg>
);

const Row = ({ left, right, cls = '' }) => (
  <div className={`row ${cls}`}>
    <div className="l">{left}</div>
    {right ? <div className="r">{right}</div> : null}
  </div>
);

/** Name as real uppercase characters (ATS-safe) styled like small caps. */
function NameCaps({ name }) {
  return name.split(/\s+/).filter(Boolean).map((w, i, a) => (
    <span key={i}>
      <span className="cap">{w[0].toUpperCase()}</span>
      <span className="sc">{w.slice(1).toUpperCase()}</span>
      {i < a.length - 1 ? ' ' : ''}
    </span>
  ));
}

// ---- header --------------------------------------------------------------

function Header({ data, api }) {
  const { profile, settings } = data;
  const text = (l) => (settings.linkText === 'url' && l.url ? cleanUrl(l.url) : (l.label || cleanUrl(l.url)));
  const items = [];
  items.push(
    <span key="p" className="c-item"><Icon name="phone" />
      <Ed value={profile.phone} placeholder="Phone" link={profile.phone ? 'tel:' + profile.phone.replace(/\s/g, '') : null} onChange={(v) => api.profile({ phone: v })} /></span>,
    <span key="e" className="c-item"><Icon name="mail" />
      <Ed value={profile.email} placeholder="Email" link={profile.email ? 'mailto:' + profile.email : null} onChange={(v) => api.profile({ email: v })} /></span>,
  );
  if (profile.location) items.push(
    <span key="loc" className="c-item"><Icon name="pin" />
      <Ed value={profile.location} placeholder="Location" onChange={(v) => api.profile({ location: v })} /></span>);
  profile.links.filter((l) => l.label || l.url).forEach((l) => items.push(
    <span key={l.id} className="c-item"><Icon name={iconFor(l)} />
      <Ed value={l.url} display={text(l)} placeholder={l.label || 'URL'} link={href(l.url)}
        onChange={(v) => api.profile({ links: profile.links.map((x) => (x.id === l.id ? { ...x, url: v } : x)) })} /></span>));
  return (
    <header className="r-head">
      <h1><Ed value={profile.name} display={<NameCaps name={profile.name} />} placeholder="Your Name" onChange={(v) => api.profile({ name: v })} /></h1>
      <div className="contact">{items}</div>
    </header>
  );
}

// ---- sections ------------------------------------------------------------

function Bullets({ sid, item, api }) {
  const list = item.bullets || [];
  const set = (bullets) => api.item(sid, item.id, { bullets });
  const ai = useAi();
  return (
    <ul>
      {list.map((b, idx) => (
        <li key={b.id} className={b.text.trim() ? '' : 'empty'}>
          <Ed rich value={b.text} placeholder="Add a bullet point…"
            onChange={(t) => set(list.map((x) => (x.id === b.id ? { ...x, text: t } : x)))} />
          <span className="bx">
            <button type="button" title="Improve with AI" className="ai" onClick={() => ai.improve(b.text, (t) => set(list.map((x) => (x.id === b.id ? { ...x, text: t } : x))), item.role || item.name)}>✨</button>
            <button type="button" title="Add bullet below" onClick={() => { const c = [...list]; c.splice(idx + 1, 0, newBullet()); set(c); }}>+</button>
            <button type="button" title="Delete bullet" onClick={() => set(list.filter((x) => x.id !== b.id))}>×</button>
          </span>
        </li>
      ))}
      {!list.length && (
        <li className="empty"><button type="button" className="bx-add" onClick={() => set([newBullet()])}>+ Add bullet</button></li>
      )}
    </ul>
  );
}

function Section({ section, data, api }) {
  const sid = section.id;
  const F = (item, key, placeholder, extra = {}) => (
    <Ed value={item[key] || ''} placeholder={placeholder} onChange={(v) => api.item(sid, item.id, { [key]: v })} {...extra} />
  );
  const { type, items } = section;
  return (
    <section className="r-sec">
      <h2><Ed value={section.title} placeholder="Section title" onChange={(v) => api.section(sid, { title: v })} /></h2>

      {type === 'education' && items.map((i) => (
        <div className="item" key={i.id}>
          <Row left={<b>{F(i, 'school', 'Institution')}</b>} right={<b>{F(i, 'date', 'Dates')}</b>} />
          <Row cls="sub"
            left={<i>{F(i, 'degree', 'Degree')}</i>}
            right={(i.score || i.location) ? <i>{i.score && F(i, 'score', 'Grade')}{i.score && i.location ? ' · ' : ''}{i.location && F(i, 'location', 'Location')}</i> : null} />
        </div>
      ))}

      {type === 'experience' && items.map((i) => (
        <div className="item" key={i.id}>
          <Row left={<b>{F(i, 'org', 'Company')}</b>} right={<b>{F(i, 'date', 'Dates')}</b>} />
          <Row cls="sub"
            left={<><i>{F(i, 'role', 'Role')}</i>{i.tech && <>{'  '}<span className="tech">[{F(i, 'tech', 'Tech')}]</span></>}</>}
            right={i.location ? <i>{F(i, 'location', 'Location')}</i> : null} />
          <Bullets sid={sid} item={i} api={api} />
        </div>
      ))}

      {type === 'projects' && items.map((i) => {
        const links = (i.links || []).filter((l) => l.label || l.url);
        return (
          <div className="item" key={i.id}>
            <Row cls="proj"
              left={<><b className="pname">{F(i, 'name', 'Project name')}</b>{i.tech && <> <span className="tech">[{F(i, 'tech', 'Tech')}]</span></>}</>}
              right={(links.length || i.date) ? <>
                {links.map((l) => (
                  <a key={l.id} className="plink" href={href(l.url)} onClick={(e) => e.preventDefault()} title="Edit the URL in the sidebar">{l.label || cleanUrl(l.url)}</a>
                ))}
                {i.date && <span className="pdate"><b>{F(i, 'date', 'Dates')}</b></span>}
              </> : null} />
            <Bullets sid={sid} item={i} api={api} />
          </div>
        );
      })}

      {type === 'skills' && (
        <ul className="skills">
          {items.map((i) => (
            <li key={i.id} className={(i.label || i.value) ? '' : 'empty'}>
              <b>{F(i, 'label', 'Category')}</b>: {F(i, 'value', 'Skills, comma separated')}
            </li>
          ))}
        </ul>
      )}

      {type === 'list' && (
        <ul className="plist">
          {items.map((i) => (
            <li key={i.id} className={(i.text || i.date) ? '' : 'empty'}>
              <span className="l">{F(i, 'text', 'Entry', { rich: true })}</span>
              {i.date && <span className="r"><i>{F(i, 'date', 'Date')}</i></span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---- document ------------------------------------------------------------

const Resume = forwardRef(function Resume({ data, onChange }, ref) {
  const { sections, settings } = data;
  const mapSec = (sid, fn) => onChange({ ...data, sections: data.sections.map((s) => (s.id === sid ? fn(s) : s)) });
  const api = {
    profile: (p) => onChange({ ...data, profile: { ...data.profile, ...p } }),
    section: (sid, p) => mapSec(sid, (s) => ({ ...s, ...p })),
    item: (sid, iid, p) => mapSec(sid, (s) => ({ ...s, items: s.items.map((i) => (i.id === iid ? { ...i, ...p } : i)) })),
  };
  const style = { fontSize: `${settings.fontSize}pt`, '--ls': settings.lineSpacing, '--sg': settings.sectionGap };
  return (
    <div ref={ref} className="resume" style={style}>
      <Header data={data} api={api} />
      {sections.filter((s) => s.visible).map((s) => <Section key={s.id} section={s} data={data} api={api} />)}
    </div>
  );
});

export default Resume;
