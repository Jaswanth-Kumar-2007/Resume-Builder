import { useState } from 'react';
import { useAi } from './AiContext.jsx';
import { SortableList, SortableRow } from './Sortable.jsx';
import { SECTION_TYPES, newBullet, newItem, newLink, newSection, uid } from '../lib/model.js';

const move = (arr, from, to) => { const a = [...arr]; a.splice(to, 0, a.splice(from, 1)[0]); return a; };
const patch = (arr, id, p) => arr.map((x) => (x.id === id ? { ...x, ...p } : x));
const remove = (arr, id) => arr.filter((x) => x.id !== id);

const Field = ({ label, wide, children }) => (
  <label className={`field ${wide ? 'wide' : ''}`}><span>{label}</span>{children}</label>
);

const Btn = ({ children, ...p }) => <button type="button" className="btn small" {...p}>{children}</button>;
const IconBtn = ({ title, children, ...p }) => (
  <button type="button" className="icon-btn" title={title} aria-label={title} {...p}>{children}</button>
);

// ------------------------------------------------------------- profile

function ProfileEditor({ profile, onChange }) {
  const set = (k, v) => onChange({ ...profile, [k]: v });
  return (
    <div className="card">
      <div className="card-head"><h3>Personal details</h3></div>
      <div className="card-body grid">
        <Field label="Full name" wide><input value={profile.name} onChange={(e) => set('name', e.target.value)} placeholder="Your Name" /></Field>
        <Field label="Phone"><input value={profile.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 98765 43210" /></Field>
        <Field label="Email"><input value={profile.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" /></Field>
        <Field label="Location (optional)" wide><input value={profile.location} onChange={(e) => set('location', e.target.value)} placeholder="City, Country" /></Field>
        <div className="wide">
          <div className="sub-head">
            <span>Links (LinkedIn, GitHub, portfolio…)</span>
            <Btn onClick={() => set('links', [...profile.links, newLink()])}>+ Add link</Btn>
          </div>
          <SortableList items={profile.links} onReorder={(links) => set('links', links)}>
            {profile.links.map((l) => (
              <SortableRow key={l.id} id={l.id} className="mini-row">
                {(handle) => (
                  <>
                    {handle}
                    <input className="grow" placeholder="Label (e.g. LinkedIn)" value={l.label} onChange={(e) => set('links', patch(profile.links, l.id, { label: e.target.value }))} />
                    <input className="grow2" placeholder="URL" value={l.url} onChange={(e) => set('links', patch(profile.links, l.id, { url: e.target.value }))} />
                    <IconBtn title="Remove link" onClick={() => set('links', remove(profile.links, l.id))}>✕</IconBtn>
                  </>
                )}
              </SortableRow>
            ))}
          </SortableList>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- items

function BulletsEditor({ bullets, onChange, context }) {
  const ai = useAi();
  return (
    <div className="wide">
      <div className="sub-head">
        <span>Bullet points <em>(wrap words in **double asterisks** for bold)</em></span>
        <Btn onClick={() => onChange([...bullets, newBullet()])}>+ Add bullet</Btn>
      </div>
      <SortableList items={bullets} onReorder={onChange}>
        {bullets.map((b) => (
          <SortableRow key={b.id} id={b.id} className="mini-row top">
            {(handle) => (
              <>
                {handle}
                <textarea
                  className="grow" rows={2} value={b.text} placeholder="Describe what you did and the impact…"
                  onChange={(e) => onChange(patch(bullets, b.id, { text: e.target.value }))}
                />
                <IconBtn title="Improve with AI" onClick={() => ai.improve(b.text, (t) => onChange(patch(bullets, b.id, { text: t })), context)}>✨</IconBtn>
                <IconBtn title="Remove bullet" onClick={() => onChange(remove(bullets, b.id))}>✕</IconBtn>
              </>
            )}
          </SortableRow>
        ))}
      </SortableList>
    </div>
  );
}

function ItemLinks({ links, onChange }) {
  return (
    <div className="wide">
      <div className="sub-head">
        <span>Links (GitHub, demo…)</span>
        <Btn onClick={() => onChange([...(links || []), newLink()])}>+ Add link</Btn>
      </div>
      {(links || []).map((l) => (
        <div key={l.id} className="mini-row">
          <input className="grow" placeholder="Label" value={l.label} onChange={(e) => onChange(patch(links, l.id, { label: e.target.value }))} />
          <input className="grow2" placeholder="URL" value={l.url} onChange={(e) => onChange(patch(links, l.id, { url: e.target.value }))} />
          <IconBtn title="Remove link" onClick={() => onChange(remove(links, l.id))}>✕</IconBtn>
        </div>
      ))}
    </div>
  );
}

function ItemCard({ section, item, handle, onChange, onDelete, onDuplicate }) {
  const [open, setOpen] = useState(true);
  const def = SECTION_TYPES[section.type];
  const set = (p) => onChange({ ...item, ...p });
  return (
    <div className="card inner">
      <div className="card-head">
        {handle}
        <button type="button" className="title-btn" onClick={() => setOpen(!open)}>{def.summary(item)}</button>
        <IconBtn title="Duplicate" onClick={onDuplicate}>⧉</IconBtn>
        <IconBtn title="Delete" onClick={onDelete}>🗑</IconBtn>
        <IconBtn title={open ? 'Collapse' : 'Expand'} onClick={() => setOpen(!open)}>{open ? '▾' : '▸'}</IconBtn>
      </div>
      {open && (
        <div className="card-body grid">
          {def.fields.map((f) => (
            <Field key={f.key} label={f.label} wide={f.wide}>
              {f.multiline
                ? <textarea rows={2} value={item[f.key] || ''} placeholder={f.placeholder} onChange={(e) => set({ [f.key]: e.target.value })} />
                : <input value={item[f.key] || ''} placeholder={f.placeholder} onChange={(e) => set({ [f.key]: e.target.value })} />}
            </Field>
          ))}
          {def.hasLinks && <ItemLinks links={item.links} onChange={(links) => set({ links })} />}
          {def.hasBullets && <BulletsEditor bullets={item.bullets || []} context={item.role || item.name} onChange={(bullets) => set({ bullets })} />}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------- section

function SectionCard({ section, handle, onChange, onDelete }) {
  const [open, setOpen] = useState(true);
  const def = SECTION_TYPES[section.type];
  const setItems = (items) => onChange({ ...section, items });
  const dup = (it) => ({
    ...it, id: uid(),
    bullets: it.bullets?.map((b) => ({ ...b, id: uid() })),
    links: it.links?.map((l) => ({ ...l, id: uid() })),
  });
  return (
    <div className={`card section ${section.visible ? '' : 'hidden-sec'}`}>
      <div className="card-head">
        {handle}
        <input className="sec-title" value={section.title} onChange={(e) => onChange({ ...section, title: e.target.value })} aria-label="Section title" />
        <span className="badge">{def.label}</span>
        <IconBtn title={section.visible ? 'Hide in resume' : 'Show in resume'} onClick={() => onChange({ ...section, visible: !section.visible })}>
          {section.visible ? '👁' : '🚫'}
        </IconBtn>
        <IconBtn title="Delete section" onClick={() => { if (confirm(`Delete the "${section.title}" section?`)) onDelete(); }}>🗑</IconBtn>
        <IconBtn title={open ? 'Collapse' : 'Expand'} onClick={() => setOpen(!open)}>{open ? '▾' : '▸'}</IconBtn>
      </div>
      {open && (
        <div className="card-body">
          <SortableList items={section.items} onReorder={setItems}>
            {section.items.map((it) => (
              <SortableRow key={it.id} id={it.id}>
                {(h) => (
                  <ItemCard
                    section={section} item={it} handle={h}
                    onChange={(n) => setItems(patch(section.items, it.id, n))}
                    onDelete={() => setItems(remove(section.items, it.id))}
                    onDuplicate={() => { const i = section.items.findIndex((x) => x.id === it.id); setItems(move([...section.items, dup(it)], section.items.length, i + 1)); }}
                  />
                )}
              </SortableRow>
            ))}
          </SortableList>
          <Btn onClick={() => setItems([...section.items, newItem(section.type)])}>+ Add {section.type === 'list' ? 'entry' : def.itemLabel || def.label.toLowerCase()}</Btn>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------- editor

export default function Editor({ data, setData }) {
  const { profile, sections } = data;
  const setSections = (s) => setData({ ...data, sections: s });
  return (
    <div className="editor-inner">
      <ProfileEditor profile={profile} onChange={(p) => setData({ ...data, profile: p })} />
      <div className="sec-bar"><h2>Sections</h2><small>Drag the ⠿ handle to change the order</small></div>
      <SortableList items={sections} onReorder={setSections}>
        {sections.map((s) => (
          <SortableRow key={s.id} id={s.id} className="sec-row">
            {(handle) => (
              <SectionCard
                section={s} handle={handle}
                onChange={(n) => setSections(patch(sections, s.id, n))}
                onDelete={() => setSections(remove(sections, s.id))}
              />
            )}
          </SortableRow>
        ))}
      </SortableList>
      <div className="add-sec">
        <span>Add section:</span>
        {Object.entries(SECTION_TYPES).map(([type, d]) => (
          <Btn key={type} onClick={() => setSections([...sections, newSection(type, type === 'list' ? 'Achievements' : undefined)])}>+ {d.label}</Btn>
        ))}
      </div>
    </div>
  );
}
