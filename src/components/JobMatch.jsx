import { useMemo, useState } from 'react';
import { analyze, extractTerms, resumeToPlainText } from '../lib/match.js';
import { analyzeJob, getAiConfig, reviewResume } from '../lib/gemini.js';
import { ensureConsent } from './AiContext.jsx';

const STATUS_LABEL = { missing: 'Missing', 'skills-only': 'Only in Skills', strong: 'Covered' };

function Gauge({ score }) {
  const tone = score >= 75 ? 'ok' : score >= 50 ? 'warn' : 'bad';
  return (
    <div className={`gauge ${tone}`} role="img" aria-label={`Match score ${score} percent`}>
      <div className="gauge-num">{score}<small>%</small></div>
      <div className="gauge-bar"><i style={{ width: `${score}%` }} /></div>
    </div>
  );
}

export default function JobMatch({ data, jd, setJd, addSkill }) {
  const cfg = getAiConfig();
  const [ai, setAi] = useState(null);          // { jd, result }
  const [review, setReview] = useState(null);  // { jd, result }
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const aiResult = ai && ai.jd === jd ? ai.result : null;
  const terms = useMemo(() => (aiResult ? aiResult.keywords : extractTerms(jd)), [aiResult, jd]);
  const result = useMemo(() => analyze(data, terms), [data, terms]);
  const missing = result.rows.filter((r) => r.status === 'missing');
  const weak = result.rows.filter((r) => r.status === 'skills-only');
  const ok = result.rows.filter((r) => r.status === 'strong');

  const run = async (kind) => {
    if (!cfg.enabled || !ensureConsent()) return;
    setBusy(kind); setError('');
    try {
      const resume = resumeToPlainText(data);
      if (kind === 'analyze') setAi({ jd, result: await analyzeJob({ resume, jd }) });
      else setReview({ jd, result: await reviewResume({ resume, jd }) });
    } catch (e) { setError(e.message || 'Something went wrong.'); }
    setBusy('');
  };

  const rev = review?.result;
  return (
    <div className="card pad">
      <h3>Job description match</h3>
      <label className="field">
        <span>Paste the job description</span>
        <textarea rows={8} value={jd} maxLength={20000} placeholder="Paste the full job posting here…" onChange={(e) => setJd(e.target.value)} />
      </label>

      <div className="btn-row">
        <button className="btn small primary" disabled={!cfg.enabled || !jd.trim() || !!busy} onClick={() => run('analyze')}>
          {busy === 'analyze' ? 'Analysing…' : '✨ Analyse with Gemini'}
        </button>
        <button className="btn small" disabled={!cfg.enabled || !!busy} onClick={() => run('review')}>
          {busy === 'review' ? 'Reviewing…' : '✨ AI resume review'}
        </button>
      </div>
      {!cfg.enabled && (
        <p className="muted small-note">AI is off. Add <code>VITE_GEMINI_API_KEY=your_key</code> to the <code>.env</code> file and restart <code>npm run dev</code>. The keyword match below works without it.</p>
      )}
      {error && <p className="err">{error}</p>}

      {jd.trim() && !terms.length && <p className="muted">No known skills were found in this text. {cfg.enabled ? 'Try “Analyse with Gemini”.' : ''}</p>}

      {terms.length > 0 && (
        <>
          <Gauge score={result.score} />
          <p className="muted small-note">
            {aiResult ? `Keywords extracted by Gemini${aiResult.role ? ` for “${aiResult.role}”` : ''}; matching is checked locally.` : 'Keywords found with the built-in skills dictionary.'}
          </p>
          {aiResult?.summary && <p className="summary">{aiResult.summary}</p>}

          {missing.length > 0 && (
            <div>
              <h4>Missing ({missing.length})</h4>
              <div className="chips">
                {missing.map((r) => (
                  <span key={r.name} className={`chip miss ${r.importance}`} title={r.importance === 'required' ? 'Important for this job' : 'Nice to have'}>
                    {r.name}
                    <button onClick={() => addSkill(r.name)} title="Add to Skills (only if you really have this skill)" aria-label={`Add ${r.name} to Skills`}>+</button>
                  </span>
                ))}
              </div>
            </div>
          )}
          {weak.length > 0 && (
            <div>
              <h4>Only listed in Skills ({weak.length})</h4>
              <p className="muted small-note">Back these up with a bullet in Experience or Projects.</p>
              <div className="chips">{weak.map((r) => <span key={r.name} className="chip weak">{r.name}</span>)}</div>
            </div>
          )}
          {ok.length > 0 && (
            <div>
              <h4>Covered ({ok.length})</h4>
              <div className="chips">{ok.map((r) => <span key={r.name} className="chip good" title={STATUS_LABEL.strong}>{r.name}</span>)}</div>
            </div>
          )}
        </>
      )}

      {aiResult?.suggestions?.length > 0 && (
        <div>
          <h4>Tailoring suggestions</h4>
          <ul className="sugg">{aiResult.suggestions.map((s, i) => <li key={i}>{s.section && <b>{s.section}: </b>}{s.advice}</li>)}</ul>
        </div>
      )}

      {rev && (
        <div>
          <h4>AI review</h4>
          {rev.verdict && <p className="summary">{rev.verdict}</p>}
          <ul className="sugg">
            {rev.suggestions.map((s, i) => (
              <li key={i} className={`p-${s.priority}`}>
                <span className="prio">{s.priority}</span>
                {s.section && <b>{s.section}: </b>}{s.issue} {s.fix && <em>→ {s.fix}</em>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {(aiResult || rev) && <p className="muted small-note">AI suggestions can be wrong. Never add skills or numbers you cannot back up in an interview.</p>}
    </div>
  );
}
