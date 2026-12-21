import { useState } from 'react';
import { api } from '../lib/api.js';

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const register = mode === 'register';

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { user } = await api(`/api/auth/${register ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(register ? { name, email, password } : { email, password }),
      });
      onAuthenticated(user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="account-shell">
      <section className="auth-card">
        <div className="auth-brand"><span className="logo">R</span><span>Resume Builder</span></div>
        <p className="auth-eyebrow">{register ? 'YOUR NEXT CHAPTER STARTS HERE' : 'WELCOME BACK'}</p>
        <h1>{register ? 'Create your account' : 'Sign in to your workspace'}</h1>
        <p className="auth-subtitle">Build, save, and manage your resumes in one place.</p>
        <form className="auth-form" onSubmit={submit}>
          {register && (
            <label className="field">
              <span>Full name</span>
              <input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} />
            </label>
          )}
          <label className="field">
            <span>Email address</span>
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password}
              onChange={(event) => setPassword(event.target.value)} required minLength={register ? 12 : 1} maxLength={72} />
            {register && <small className="password-note">Use at least 12 characters.</small>}
          </label>
          {error && <p className="err" role="alert">{error}</p>}
          <button className="btn primary auth-submit" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          {register ? 'Already have an account?' : 'New to Resume Builder?'}
          {' '}
          <button type="button" onClick={() => { setError(''); setMode(register ? 'login' : 'register'); }}>
            {register ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </section>
    </main>
  );
}
