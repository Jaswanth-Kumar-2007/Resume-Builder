import { useEffect, useLayoutEffect, useState } from 'react';

export const tourSeen = (key) => { try { return localStorage.getItem(key) === '1'; } catch { return true; } };
const markSeen = (key) => { try { localStorage.setItem(key, '1'); } catch { /* ignore */ } };

// Spotlight tour. Each step: { target?: CSS selector, title, body }. Steps without a visible target are centred.
export default function Tour({ steps, storageKey, onClose }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState(null);
  const step = steps[i];
  const last = i === steps.length - 1;

  const close = () => { markSeen(storageKey); onClose(); };

  useLayoutEffect(() => {
    const place = () => {
      const el = step.target && document.querySelector(step.target);
      if (!el || !el.offsetParent) { setRect(null); return; }
      el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [step]);

  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { if (last) close(); else setI((n) => n + 1); }
      else if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const pad = 8;
  const vw = window.innerWidth, vh = window.innerHeight;
  const cardW = Math.min(340, vw - 24);
  let pos = { top: vh / 2, left: vw / 2, transform: 'translate(-50%, -50%)' };
  if (rect) {
    const below = rect.top + rect.height + 16 + 190 < vh;
    pos = {
      top: below ? rect.top + rect.height + pad + 8 : Math.max(12, rect.top - 190 - pad),
      left: Math.min(Math.max(12, rect.left + rect.width / 2 - cardW / 2), vw - cardW - 12),
    };
  }

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="Product tour">
      <div className="tour-shield" onClick={close} />
      {rect ? <div className="tour-spot" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        : <div className="tour-dim" />}
      <div className="tour-card" style={{ ...pos, width: cardW }}>
        <p className="tour-step">Step {i + 1} of {steps.length}</p>
        <h3>{step.title}</h3>
        <p>{step.body}</p>
        <div className="tour-dots" aria-hidden="true">{steps.map((_, n) => <i key={n} className={n === i ? 'on' : ''} />)}</div>
        <div className="tour-actions">
          <button className="tour-skip" onClick={close}>Skip</button>
          <span>
            {i > 0 && <button className="btn small" onClick={() => setI(i - 1)}>Back</button>}
            {' '}
            <button className="btn small primary" autoFocus onClick={() => (last ? close() : setI(i + 1))}>{last ? 'Done' : 'Next'}</button>
          </span>
        </div>
      </div>
    </div>
  );
}

export const DASHBOARD_TOUR = [
  { title: 'Welcome to Resume Builder ✨', body: 'A quick 30-second tour of the essentials. Use ← → keys, or Skip anytime.' },
  { target: '.dashboard-heading .btn.primary', title: 'Start a resume', body: 'Create a new resume from a ready-made template. Everything saves to your account automatically.' },
  { target: '.resume-grid', title: 'Your resumes', body: 'All your resumes live here. Open one to edit, or use × to delete.' },
  { target: '.jobs-panel', title: 'Find jobs', body: 'Search live remote and international listings, then tailor your resume to the ones you like.' },
  { target: '.job-assistant-toggle', title: 'Job assistant', body: 'Chat to refine searches. Your resume is never sent to the assistant.' },
  { target: '.profile-avatar', title: 'Account & theme', body: 'Manage your account here. Use the 🌙 button any time to switch dark mode.' },
];

export const EDITOR_TOUR = [
  { target: '.resume-actionbar', title: 'Name & save', body: 'Rename your resume here. Changes autosave, and Save forces a sync.' },
  { target: '.tabs', title: 'Edit, match, layout, check', body: 'Content edits sections. Job match compares against a job description. Layout tunes spacing. ATS flags problems.' },
  { target: '.preview .paper', title: 'Click to edit', body: 'Click any text in the live resume to edit it. Wrap words in **double asterisks** for bold. Drag handles reorder.' },
  { target: '.status', title: 'Live status', body: 'Page count, save state and the ATS check at a glance.' },
  { target: '.actions .btn.primary', title: 'Download', body: 'Export a real-text PDF (ATS-safe), or Word from the Data menu.' },
];
