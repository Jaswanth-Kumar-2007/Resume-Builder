import { useState } from 'react';
import { api } from '../lib/api.js';

export default function AuthScreen({ initialMode = 'login', onBack, onAuthenticated }) {
  const [mode, setMode] = useState(initialMode === 'register' ? 'register' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const register = mode === 'register';

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (register && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const { user } = await api(`/api/auth/${register ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(register ? { name, email, password, confirmPassword } : { email, password }),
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
        <button className="auth-home-link" type="button" onClick={onBack}>← Home</button>
        <div className="auth-brand"><span className="logo logo-image"><img src="/hiring.png" alt="" /></span><span>Resume Builder</span></div>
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
          {register && (
            <label className="field">
              <span>Confirm password</span>
              <input type="password" autoComplete="new-password" value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)} required minLength={12} maxLength={72} />
            </label>
          )}
          {error && <p className="err" role="alert">{error}</p>}
          <button className="btn primary auth-submit" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          {register ? 'Already have an account?' : 'New to Resume Builder?'}
          {' '}
          <button type="button" onClick={() => { setError(''); setPassword(''); setConfirmPassword(''); setMode(register ? 'login' : 'register'); }}>
            {register ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </section>
    </main>
  );
}
