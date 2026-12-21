import { useEffect, useState } from 'react';
import ResumeEditor from './ResumeEditor.jsx';
import { api } from '../lib/api.js';
import { sanitizeResume } from '../lib/sanitize.js';

function readCache(userId, resumeId) {
  try {
    const cached = JSON.parse(localStorage.getItem(`resume-builder:v5:${userId}:${resumeId}`));
    return cached?.pending === true ? sanitizeResume(cached.content) : null;
  } catch {
    return null;
  }
}

export default function ResumeWorkspace({ user, resume, onExit }) {
  const [content, setContent] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api(`/api/resume/${encodeURIComponent(resume.id)}`)
      .then(({ resume: saved }) => {
        if (active) setContent(readCache(user.id, resume.id) || sanitizeResume(saved.content));
      })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [resume.id, user.id]);

  if (error) {
    return (
      <main className="account-shell">
        <section className="auth-card">
          <h1>Could not open this resume</h1>
          <p className="err" role="alert">{error}</p>
          <button className="btn" onClick={onExit}>Back to workspace</button>
        </section>
      </main>
    );
  }
  if (!content) return <main className="account-shell"><p className="muted">Opening your resume…</p></main>;
  return <ResumeEditor key={`${user.id}:${resume.id}`} account={user} resumeId={resume.id} initialTitle={resume.title}
    initialContent={content} onExit={onExit} />;
}
