import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getAiConfig, giveConsent, hasConsent, improveBullet } from '../lib/gemini.js';

const Ctx = createContext({ enabled: false, improve: () => {}, ensureConsent: () => false });
export const useAi = () => useContext(Ctx);

export function ensureConsent() {
  if (hasConsent()) return true;
  const ok = window.confirm('AI features send your resume text (and the job description, if any) to Google\'s Gemini API to generate suggestions. Continue?');
  if (ok) giveConsent();
  return ok;
}

function ImproveModal({ req, jd, onClose }) {
  const [state, setState] = useState({ loading: true, options: [], error: '' });
  const [useJd, setUseJd] = useState(!!jd);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let live = true;
    setState({ loading: true, options: [], error: '' });
    improveBullet({ text: req.text, jd: useJd ? jd : '', context: req.context })
      .then((options) => live && setState({ loading: false, options, error: options.length ? '' : 'No suggestions came back. Try again.' }))
      .catch((e) => live && setState({ loading: false, options: [], error: e.message || 'Something went wrong.' }));
    return () => { live = false; };
  }, [req, useJd, jd, nonce]);

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="AI suggestions">
        <div className="modal-head">
          <h3>✨ Improve this bullet</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal-body">
          <div className="orig"><small>Original</small><p>{req.text.replace(/\*\*/g, '') || '(empty)'}</p></div>
          {jd && (
            <label className="check"><input type="checkbox" checked={useJd} onChange={(e) => setUseJd(e.target.checked)} /> Tailor to the job description</label>
          )}
          {state.loading && <p className="muted">Asking Gemini…</p>}
          {state.error && <p className="err">{state.error}</p>}
          {state.options.map((o, i) => (
            <div key={i} className="opt">
              <p>{o.text.replace(/\*\*/g, '')}</p>
              {o.why && <small>{o.why}</small>}
              <button className="btn small primary" onClick={() => { req.apply(o.text); onClose(); }}>Use this</button>
            </div>
          ))}
          <p className="muted small-note">Check every suggestion: only keep facts that are true. Placeholders like [X%] need your real number.</p>
        </div>
        <div className="modal-foot">
          <button className="btn small" onClick={() => setNonce(nonce + 1)} disabled={state.loading}>↻ Regenerate</button>
          <button className="btn small" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export function AiProvider({ jd, children }) {
  const cfg = getAiConfig();
  const [req, setReq] = useState(null);
  const improve = useCallback((text, apply, context) => {
    if (!cfg.enabled) { window.alert('Gemini is not configured. Add VITE_GEMINI_API_KEY to the .env file and restart the dev server.'); return; }
    if (!ensureConsent()) return;
    setReq({ text, apply, context });
  }, [cfg.enabled]);
  const value = useMemo(() => ({ enabled: cfg.enabled, improve, ensureConsent }), [cfg.enabled, improve]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {req && <ImproveModal req={req} jd={jd} onClose={() => setReq(null)} />}
    </Ctx.Provider>
  );
}
