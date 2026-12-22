import { useEffect, useState } from 'react';
import AuthScreen from './components/AuthScreen.jsx';
import Dashboard from './components/Dashboard.jsx';
import HomeScreen from './components/HomeScreen.jsx';
import ResumeWorkspace from './components/ResumeWorkspace.jsx';
import { api } from './lib/api.js';
import { defaultResume } from './lib/model.js';

export default function App() {
  const [user, setUser] = useState(null);
  const [activeResume, setActiveResume] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [phase, setPhase] = useState('checking');
  const [authMode, setAuthMode] = useState('home');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api('/api/auth/me').then(({ user: currentUser }) => {
      if (active) { setUser(currentUser); setPhase('ready'); }
    }).catch((requestError) => {
      if (!active) return;
      if (requestError.status === 401) setPhase('ready');
      else { setError(requestError.message); setPhase('unavailable'); }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    api('/api/resumes').then(({ resumes: savedResumes }) => {
      if (active) setResumes(savedResumes);
    }).catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  async function createResume() {
    setError('');
    setLoading(true);
    const content = defaultResume();
    try {
      const { resume } = await api('/api/resumes', {
        method: 'POST',
        body: JSON.stringify({ title: `${user.name}'s resume`, content }),
      });
      setResumes((current) => [resume, ...current]);
      setActiveResume(resume);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function deleteResume(resume) {
    if (!window.confirm(`Delete “${resume.title}”? This cannot be undone.`)) return;
    setError('');
    try {
      await api(`/api/resume/${encodeURIComponent(resume.id)}`, { method: 'DELETE' });
      setResumes((current) => current.filter((item) => item.id !== resume.id));
      try {
        localStorage.removeItem(`resume-builder:v5:${user.id}:${resume.id}`);
      } catch {
        setError('Resume deleted from your account, but its local browser cache could not be removed.');
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function signOut() {
    setError('');
    try {
      await api('/api/auth/logout', { method: 'POST' });
      setActiveResume(null);
      setResumes([]);
      setUser(null);
      setAuthMode('home');
      try {
        localStorage.removeItem('resume-builder:jd');
        Object.keys(localStorage).filter((key) => key.startsWith(`resume-builder:v5:${user.id}:`))
          .forEach((key) => localStorage.removeItem(key));
      } catch {
        setError('Signed out, but local resume caches could not be cleared from this browser.');
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function updateAccount(changes) {
    const { user: updatedUser } = await api('/api/auth/account', {
      method: 'PATCH',
      body: JSON.stringify(changes),
    });
    setUser(updatedUser);
    return updatedUser;
  }

  async function deleteAccount(password) {
    await api('/api/auth/account', {
      method: 'DELETE',
      body: JSON.stringify({ currentPassword: password }),
    });
    const accountId = user.id;
    setActiveResume(null);
    setResumes([]);
    setUser(null);
    setAuthMode('home');
    try {
      localStorage.removeItem('resume-builder:jd');
      Object.keys(localStorage).filter((key) => key.startsWith(`resume-builder:v5:${accountId}:`))
        .forEach((key) => localStorage.removeItem(key));
    } catch (storageError) {
      console.error('Could not clear local resume caches after account deletion:', storageError);
    }
  }

  async function returnToDashboard() {
    setActiveResume(null);
    try {
      const { resumes: savedResumes } = await api('/api/resumes');
      setResumes(savedResumes);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (phase === 'checking') return <main className="account-shell"><p className="muted">Checking your session…</p></main>;
  if (phase === 'unavailable') {
    return (
      <main className="account-shell">
        <section className="auth-card">
          <h1>Server unavailable</h1>
          <p className="err" role="alert">{error}</p>
          <button className="btn primary" onClick={() => window.location.reload()}>Try again</button>
        </section>
      </main>
    );
  }
  if (!user && authMode === 'home') {
    return <HomeScreen onLogin={() => setAuthMode('login')} onSignup={() => setAuthMode('register')} />;
  }
  if (!user) {
    return (
      <AuthScreen initialMode={authMode} onBack={() => setAuthMode('home')}
        onAuthenticated={(authenticatedUser) => { setUser(authenticatedUser); setPhase('ready'); setAuthMode('home'); }} />
    );
  }
  if (activeResume) return <ResumeWorkspace user={user} resume={activeResume} onExit={returnToDashboard} />;
  return (
    <Dashboard
      user={user}
      resumes={resumes}
      loading={loading}
      error={error}
      onCreate={createResume}
      onOpen={setActiveResume}
      onDelete={deleteResume}
      onLogout={signOut}
      onUpdateAccount={updateAccount}
      onDeleteAccount={deleteAccount}
    />
  );
}
