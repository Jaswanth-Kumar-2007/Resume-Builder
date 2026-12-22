import { useState } from 'react';
import AccountSettings from './AccountSettings.jsx';
import JobAssistant from './JobAssistant.jsx';
import JobSearchPanel from './JobSearchPanel.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import Tour, { DASHBOARD_TOUR, tourSeen } from './Tour.jsx';

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function Dashboard({
  user, resumes, loading, error, onCreate, onOpen, onDelete, onLogout, onUpdateAccount, onDeleteAccount,
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tour, setTour] = useState(() => !tourSeen('resume-builder:tour-dashboard'));

  function openSettings(event) {
    event.currentTarget.closest('details')?.removeAttribute('open');
    setSettingsOpen(true);
  }

  return (
    <main className="dashboard">
      <header className="dashboard-nav">
        <div className="auth-brand"><span className="logo logo-image"><img src="/hiring.png" alt="" /></span><span>Resume Builder</span></div>
        <div className="nav-right">
        <ThemeToggle />
        <details className="profile-menu">
          <summary className="profile-avatar" aria-label="Open account menu" title={user.name}>
            {(user.name?.trim()?.[0] || user.email?.[0] || '?').toUpperCase()}
          </summary>
          <div className="profile-popover">
            <div className="profile-popover-user">
              <b>{user.name}</b>
              <span>{user.email}</span>
            </div>
            <button onClick={openSettings}>Account settings</button>
            <button onClick={(e) => { e.currentTarget.closest('details')?.removeAttribute('open'); setTour(true); }}>Take the tour</button>
            <button onClick={onLogout}>Sign out</button>
          </div>
        </details>
        </div>
      </header>
      <section className="dashboard-content">
        <div className="dashboard-heading">
          <div>
            <p className="auth-eyebrow">YOUR WORKSPACE</p>
            <h1>{new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'}, {user.name.split(/\s+/)[0]}</h1>
            <p className="auth-subtitle">Pick up where you left off or start a fresh resume.</p>
          </div>
          <button className="btn primary" onClick={onCreate} disabled={loading}>＋ New resume</button>
        </div>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="resume-grid">
          {loading && [0, 1, 2].map((i) => <div key={i} className="resume-card skeleton" aria-hidden="true" />)}
          {loading && <p className="sr-only" role="status">Loading your resumes…</p>}
          {!loading && !error && !resumes.length && (
            <div className="empty-resumes">
              <div className="empty-icon" aria-hidden="true">▤</div>
              <h2>Your workspace is ready</h2>
              <p>Create your first resume and your changes will be saved to your account.</p>
              <button className="btn primary" onClick={onCreate}>Create your first resume</button>
            </div>
          )}
          {!loading && resumes.map((resume) => (
            <article className="resume-card" key={resume.id}>
              <button className="resume-card-open" onClick={() => onOpen(resume)} aria-label={`Open ${resume.title}`}>
                <span className="resume-card-icon" aria-hidden="true">R</span>
                <span className="resume-card-title">{resume.title}</span>
                <span className="resume-card-date">Updated {formatDate(resume.updatedAt)}</span>
              </button>
              <button className="icon-btn resume-delete" onClick={() => onDelete(resume)} aria-label={`Delete ${resume.title}`} title="Delete resume">×</button>
            </article>
          ))}
        </div>
        <JobSearchPanel />
        <p className="dashboard-footnote">Drafts are cached in this browser and synced to your account when connected.</p>
      </section>
      <JobAssistant />
      {tour && !loading && <Tour steps={DASHBOARD_TOUR} storageKey="resume-builder:tour-dashboard" onClose={() => setTour(false)} />}
      {settingsOpen && (
        <AccountSettings user={user} onClose={() => setSettingsOpen(false)}
          onUpdate={onUpdateAccount} onDelete={onDeleteAccount} />
      )}
    </main>
  );
}
