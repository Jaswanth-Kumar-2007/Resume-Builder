import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';

export default function JobAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messages, loading, open]);

  async function submit(event) {
    event.preventDefault();
    const content = question.trim();
    if (!content || loading) return;

    const userMessage = { role: 'user', content };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setQuestion('');
    setError('');
    setLoading(true);
    try {
      const result = await api('/api/jobs/chat', {
        method: 'POST',
        body: JSON.stringify({ messages: nextMessages.slice(-7) }),
      });
      setMessages((current) => [...current, {
        role: 'assistant',
        content: result.reply,
        jobs: result.jobs,
      }]);
      if (result.warnings?.length) setError(result.warnings.join(' '));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside className={`job-assistant${open ? ' is-open' : ''}`} aria-label="Job search assistant">
      {open && (
        <section className="job-chat-panel" aria-labelledby="job-chat-title">
          <header className="job-chat-header">
            <span className="job-chat-mark" aria-hidden="true">✦</span>
            <div><h2 id="job-chat-title">Job assistant</h2><p>Search and explore opportunities</p></div>
            <button type="button" className="job-chat-close" onClick={() => setOpen(false)} aria-label="Close job assistant">×</button>
          </header>
          <div className="job-chat-messages" aria-live="polite">
            {!messages.length && (
              <p className="job-chat-welcome">Hi! Tell me what kind of role you’re looking for, and I’ll help you explore current listings.</p>
            )}
            {messages.map((message, index) => (
              <div className={`job-chat-message ${message.role}`} key={`${message.role}-${index}`}>
                <p>{message.content}</p>
                {message.jobs?.length > 0 && (
                  <div className="job-chat-matches">
                    <b>Matching listings</b>
                    {message.jobs.map((job) => (
                      <a href={job.url} target="_blank" rel="noopener noreferrer" key={job.id}>
                        <span>{job.title}</span><small>{job.company} · {job.source}</small>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && <p className="job-chat-thinking">Finding relevant listings…</p>}
            <div ref={endRef} />
          </div>
          {error && <p className="job-chat-error" role="alert">{error}</p>}
          <form className="job-chat-form" onSubmit={submit}>
            <textarea value={question} onChange={(event) => setQuestion(event.target.value)}
              maxLength={1000} rows={2} placeholder="Ask about roles, skills, or locations…" aria-label="Message the job assistant" />
            <button type="submit" className="btn primary" disabled={loading || !question.trim()} aria-label="Send message">Send</button>
          </form>
          <p className="job-chat-note">Messages are sent to Gemini. Avoid sharing sensitive details; verify each original listing.</p>
        </section>
      )}
      <button type="button" className="job-assistant-toggle" onClick={() => setOpen((value) => !value)}
        aria-expanded={open} aria-label={open ? 'Close job assistant' : 'Open job assistant'}>
        <span aria-hidden="true">{open ? '×' : '✦'}</span>{open ? 'Close' : 'Ask about jobs'}
      </button>
    </aside>
  );
}
