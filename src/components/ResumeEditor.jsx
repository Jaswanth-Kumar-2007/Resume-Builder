import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Editor from './Editor.jsx';
import Resume from './Resume.jsx';
import JobMatch from './JobMatch.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import Tour, { EDITOR_TOUR, tourSeen } from './Tour.jsx';
import { AiProvider } from './AiContext.jsx';
import { defaultSettings, starterResume } from '../lib/model.js';
import { runChecks } from '../lib/checks.js';
import { useHistory } from '../lib/history.js';
import { sanitizeResume } from '../lib/sanitize.js';
import { api } from '../lib/api.js';
import { downloadDocx, downloadPdf } from '../lib/exporters.jsx';

const JD_KEY = 'resume-builder:jd';
const PAGES = { letter: { w: 8.5, h: 11, label: 'US Letter' }, a4: { w: 8.27, h: 11.69, label: 'A4' } };
const PX = 96; // CSS px per inch
const MOBILE_Q = '(max-width: 900px)';

const load = (initialContent) => sanitizeResume(initialContent) || starterResume();
const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage full or blocked */ } };

const Slider = ({ label, value, unit = '', ...p }) => (
  <label className="slider">
    <span>{label}<b>{value}{unit}</b></span>
    <input type="range" value={value} {...p} />
  </label>
);

function LayoutPanel({ settings, set }) {
  return (
    <div className="card pad">
      <h3>Page</h3>
      <label className="field"><span>Paper size</span>
        <select value={settings.pageSize} onChange={(e) => set({ pageSize: e.target.value })}>
          {Object.entries(PAGES).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
        </select>
      </label>
      <label className="field"><span>Header link text</span>
        <select value={settings.linkText} onChange={(e) => set({ linkText: e.target.value })}>
          <option value="url">Full URL (best for ATS)</option>
          <option value="label">Label only (LinkedIn, GitHub…)</option>
        </select>
      </label>
      <Slider label="Font size" unit="pt" min="8" max="13" step="0.25" value={settings.fontSize} onChange={(e) => set({ fontSize: +e.target.value })} />
      <Slider label="Page margin" unit="in" min="0.25" max="1" step="0.05" value={settings.margin} onChange={(e) => set({ margin: +e.target.value })} />
      <Slider label="Line spacing" min="0.85" max="1.4" step="0.01" value={settings.lineSpacing} onChange={(e) => set({ lineSpacing: +e.target.value })} />
      <Slider label="Section gap" min="0.3" max="2.5" step="0.05" value={settings.sectionGap} onChange={(e) => set({ sectionGap: +e.target.value })} />
      <button className="btn small" onClick={() => set(defaultSettings())}>Reset layout</button>
    </div>
  );
}

const ICON = { error: '⛔', warn: '⚠️', info: '💡', ok: '✅' };
function ChecksPanel({ checks }) {
  return (
    <div className="card pad">
      <h3>ATS &amp; submission check</h3>
      <ul className="checks">
        {checks.map((c, i) => <li key={i} className={c.level}><span aria-hidden="true">{ICON[c.level]}</span><p>{c.text}</p></li>)}
      </ul>
    </div>
  );
}

export default function ResumeEditor({ account, resumeId, initialContent, initialTitle, onExit }) {
  const cacheKey = `resume-builder:v5:${account.id}:${resumeId}`;
  const { data, set: setData, undo, redo, canUndo, canRedo } = useHistory(() => load(initialContent));
  const [title, setTitle] = useState(initialTitle || `${account.name}'s resume`);
  const [tab, setTab] = useState('content');
  const [jd, setJd] = useState(() => { try { return localStorage.getItem(JD_KEY) || ''; } catch { return ''; } });
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_Q).matches);
  const [sidebar, setSidebar] = useState(() => {
    let v = null;
    try { v = localStorage.getItem('resume-builder:sidebar'); } catch { /* storage blocked */ }
    return v ? v !== 'closed' : !window.matchMedia(MOBILE_Q).matches;
  });
  const [tour, setTour] = useState(() => !tourSeen('resume-builder:tour-editor'));
  const [zoom, setZoom] = useState(1);
  const [scale, setScale] = useState(1);
  const [pages, setPages] = useState(1);
  const [boxH, setBoxH] = useState(0);
  const [busy, setBusy] = useState('');
  const [syncState, setSyncState] = useState('saved');
  const [syncError, setSyncError] = useState('');
  const [saveRetry, setSaveRetry] = useState(0);
  const saveVersion = useRef(0);
  const saveQueue = useRef(Promise.resolve());
  const autosaveTimer = useRef(null);
  const paneRef = useRef(null);
  const pageRef = useRef(null);
  const fileRef = useRef(null);
  const { settings } = data;
  const pg = PAGES[settings.pageSize];
  const pageW = pg.w * PX;

  const queueSave = (content, resumeTitle, version) => {
    const operation = saveQueue.current.catch(() => {}).then(() => api(`/api/resume/${encodeURIComponent(resumeId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: resumeTitle.trim() || 'Untitled resume', content }),
    }));
    saveQueue.current = operation;
    return operation.then(() => {
      if (saveVersion.current === version) {
        save(cacheKey, JSON.stringify({ content, pending: false }));
        setSyncState('saved');
      }
      return true;
    }).catch((error) => {
      if (saveVersion.current === version) {
        setSyncState('error');
        setSyncError(error.message);
      }
      return false;
    });
  };

  const saveNow = async () => {
    clearTimeout(autosaveTimer.current);
    const version = ++saveVersion.current;
    save(cacheKey, JSON.stringify({ content: data, pending: true }));
    setSyncState('saving');
    setSyncError('');
    return queueSave(data, title, version);
  };

  useEffect(() => {
    const version = ++saveVersion.current;
    save(cacheKey, JSON.stringify({ content: data, pending: true }));
    setSyncState('saving');
    setSyncError('');
    autosaveTimer.current = setTimeout(() => {
      queueSave(data, title, version);
    }, 650);
    return () => clearTimeout(autosaveTimer.current);
  }, [cacheKey, data, title, resumeId, saveRetry]);
  useEffect(() => {
    if (syncState === 'saved') return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [syncState]);
  useEffect(() => { save(JD_KEY, jd); }, [jd]);
  useEffect(() => { save('resume-builder:sidebar', sidebar ? 'open' : 'closed'); }, [sidebar]);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_Q);
    const on = () => setIsMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useLayoutEffect(() => {
    const fit = () => {
      const pane = paneRef.current, page = pageRef.current;
      if (!pane || !page) return;
      const s = Math.min(1.3, (pane.clientWidth - (isMobile ? 16 : 48)) / pageW) * zoom;
      setScale(s);
      setBoxH(page.offsetHeight * s);
      const contentH = (pg.h - settings.margin * 2) * PX;
      const inner = page.firstElementChild?.offsetHeight || 0;
      setPages(Math.max(1, Math.ceil(inner / contentH - 0.02)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(paneRef.current);
    ro.observe(pageRef.current);
    return () => ro.disconnect();
  }, [data, pageW, pg.h, settings.margin, zoom, isMobile, sidebar]);

  const checks = useMemo(() => runChecks(data, pages), [data, pages]);
  const issues = checks.filter((c) => c.level === 'error' || c.level === 'warn').length;
  const setSettings = (p) => setData({ ...data, settings: { ...settings, ...p } });

  const saveAndExit = async () => {
    if (await saveNow()) onExit();
  };

  const addSkill = (name) => {
    const secs = data.sections;
    const idx = secs.findIndex((s) => s.type === 'skills');
    if (idx < 0) { alert('Add a Skills section first (Content tab).'); return; }
    const sec = secs[idx];
    const items = sec.items.length ? [...sec.items] : [{ id: crypto.randomUUID?.() || String(Math.random()), label: 'Skills', value: '' }];
    let k = items.findIndex((i) => /tool|platform|other/i.test(i.label));
    if (k < 0) k = items.length - 1;
    items[k] = { ...items[k], value: items[k].value ? `${items[k].value}, ${name}` : name };
    setData({ ...data, sections: secs.map((s, i) => (i === idx ? { ...sec, items } : s)) });
  };

  const guardErrors = () => !checks.some((c) => c.level === 'error')
    || confirm('The ATS check found errors (placeholders, wrong dates or invalid details). Export anyway?');

  const exportAs = async (kind) => {
    if (busy || !guardErrors()) return;
    setBusy(kind);
    try {
      if (kind === 'pdf') await downloadPdf(data, title);
      else await downloadDocx(data, title);
    } catch (e) {
      console.error(e);
      alert(`Could not create the ${kind.toUpperCase()} file. ${kind === 'pdf' ? 'You can use Data → Print instead.' : ''}`);
    }
    setBusy('');
  };

  const print = () => {
    if (!guardErrors()) return;
    const prev = document.title;
    document.title = `${(title || data.profile.name || 'Resume').trim().replace(/\s+/g, '_')}_Resume`;
    const restore = () => { document.title = prev; window.removeEventListener('afterprint', restore); };
    window.addEventListener('afterprint', restore);
    window.print();
  };

  const closeMenu = (e) => e.currentTarget.closest('details')?.removeAttribute('open');
  const exportJson = (e) => {
    closeMenu(e);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'resume-data.json' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const importJson = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 1_000_000) { alert('That file is too large to be a resume backup.'); return; }
    try {
      const clean = sanitizeResume(JSON.parse(await f.text()));
      if (!clean) throw new Error('bad');
      setData(clean);
    } catch { alert('That file is not a valid resume-data.json export.'); }
  };
  const reset = (e) => {
    closeMenu(e);
    if (confirm('Replace everything with Puneti Hemanth Kumar Reddy’s resume template? You can undo this.')) setData(starterResume());
  };

  return (
    <AiProvider jd={jd}>
      <div className="app">
        <style>{`@page { size: ${settings.pageSize === 'a4' ? 'A4' : 'letter'}; margin: ${settings.margin}in; }`}</style>

        <header className="topbar">
          <button className="btn small dashboard-back" onClick={saveAndExit}>← Workspace</button>
          <button className="burger" onClick={() => setSidebar(!sidebar)} aria-label={sidebar ? 'Close sidebar' : 'Open sidebar'} aria-expanded={sidebar} title={sidebar ? 'Close sidebar' : 'Open sidebar'}>
            <span /><span /><span />
          </button>
          <div className="brand"><span className="logo logo-image"><img src="/hiring.png" alt="" /></span><span className="brand-name">Resume Builder</span></div>
          <div className="status">
            <span className={`pill ${pages > 1 ? 'warn' : 'ok'}`}>{pages} page{pages > 1 ? 's' : ''}</span>
            {syncState === 'error'
              ? <button className="pill warn save-retry" onClick={() => setSaveRetry((value) => value + 1)} title={syncError}>Retry save</button>
              : <span className={`pill ${syncState === 'saved' ? 'ok' : ''}`} aria-live="polite">{syncState === 'saving' ? 'Saving…' : 'Saved'}</span>}
            <button className={`pill ${issues ? 'warn' : 'ok'}`} onClick={() => { setTab('checks'); setSidebar(true); }}>
              {issues ? `${issues} issue${issues > 1 ? 's' : ''}` : 'ATS ready'}
            </button>
          </div>
          <div className="actions">
            <button className="btn icon" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">↶</button>
            <button className="btn icon" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Y)" aria-label="Redo">↷</button>
            <ThemeToggle />
            <details className="menu">
              <summary className="btn">Data ▾</summary>
              <div className="menu-pop">
                <button onClick={(e) => { closeMenu(e); exportAs('docx'); }}>Download Word (.docx)</button>
                <button onClick={(e) => { closeMenu(e); print(); }}>Print…</button>
                <hr />
                <button onClick={exportJson}>Export backup (.json)</button>
                <button onClick={(e) => { closeMenu(e); fileRef.current.click(); }}>Import backup (.json)</button>
                <hr />
                <button onClick={(e) => { closeMenu(e); setSidebar(true); setTab('content'); setTour(true); }}>Take the tour</button>
                <button onClick={reset}>Load Puneti Hemanth Kumar Reddy template</button>
              </div>
            </details>
            <details className="menu info">
              <summary className="btn icon" aria-label="How to format text" title="How to format text">ⓘ</summary>
              <div className="menu-pop info-pop">
                <h4>Make words bold</h4>
                <p>Wrap them in two asterisks on each side:</p>
                <p className="ex"><code>Built a **React dashboard** that cut load time by **40%**</code></p>
                <p>becomes: Built a <b>React dashboard</b> that cut load time by <b>40%</b></p>
                <ul>
                  <li>Works in bullet points and in Awards / Positions entries.</li>
                  <li>Click a bullet in the resume to see the <code>**</code> markers; remove them to un-bold.</li>
                  <li>Bold the key skills and numbers, not whole sentences. ATS reads bold text normally.</li>
                </ul>
                <h4>Other tips</h4>
                <ul>
                  <li>Click any text in the resume to edit it; Enter saves, Esc cancels.</li>
                  <li>✨ on a bullet suggests rewrites (needs a Gemini key in <code>.env</code>).</li>
                  <li>Ctrl+Z / Ctrl+Y to undo and redo.</li>
                </ul>
              </div>
            </details>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={importJson} />
            <button className="btn primary" onClick={() => exportAs('pdf')} disabled={!!busy}>
              {busy ? 'Preparing…' : <>⬇ <span className="hide-sm">Download </span>PDF</>}
            </button>
          </div>
        </header>

        <div className="resume-actionbar">
          <label className="resume-title-control">
            <span>Resume name</span>
            <input aria-label="Resume name" value={title} maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              onBlur={() => setTitle((current) => current.trim() || 'Untitled resume')} />
          </label>
          <button className="btn primary" type="button" onClick={saveNow}>Save</button>
        </div>

        <main className="main">
          <aside className={`editor ${sidebar ? '' : 'collapsed'}`}>
            <nav className="tabs" role="tablist" aria-label="Editor sections">
              {[['content', 'Content'], ['match', 'Job match'], ['layout', 'Layout'], ['checks', `ATS${issues ? ` (${issues})` : ''}`]].map(([k, l]) => (
                <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
              ))}
            </nav>
            <div className="tab-body" role="tabpanel">
              {tab === 'content' && <Editor data={data} setData={setData} />}
              {tab === 'match' && <JobMatch data={data} jd={jd} setJd={setJd} addSkill={addSkill} />}
              {tab === 'layout' && <LayoutPanel settings={settings} set={setSettings} />}
              {tab === 'checks' && <ChecksPanel checks={checks} />}
            </div>
          </aside>

          <section className="preview" ref={paneRef}>
            <div className="preview-info">
              <div><b>Click any text in the resume to edit it.</b> Enter saves · Esc cancels · hover a bullet for ✨ + ×.</div>
              <div className="zoom" role="group" aria-label="Zoom">
                <button className="btn small" onClick={() => setZoom(Math.max(0.4, +(zoom - 0.15).toFixed(2)))} aria-label="Zoom out">−</button>
                <button className="btn small" onClick={() => setZoom(1)} aria-label="Fit to width">Fit</button>
                <button className="btn small" onClick={() => setZoom(Math.min(2.5, +(zoom + 0.15).toFixed(2)))} aria-label="Zoom in">+</button>
              </div>
            </div>
            <div className="scale-box" style={{ height: boxH, width: pageW * scale }}>
              <div ref={pageRef} className="paper"
                style={{ width: pageW, minHeight: pg.h * PX, padding: `${settings.margin}in`, transform: `scale(${scale})` }}>
                <Resume data={data} onChange={setData} />
              </div>
            </div>
          </section>
        </main>
      </div>
      {tour && <Tour steps={EDITOR_TOUR} storageKey="resume-builder:tour-editor" onClose={() => setTour(false)} />}
    </AiProvider>
  );
}
