import { useState } from 'react';

export default function AccountSettings({ user, onClose, onUpdate, onDelete }) {
  const [email, setEmail] = useState(user.email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteMode, setDeleteMode] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function updateAccount(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (password && password !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }

    const updatedEmail = email.trim().toLowerCase();
    const emailChanged = updatedEmail !== user.email.toLowerCase();
    if (!emailChanged && !password) {
      setError('Enter a new email address or password to save changes.');
      return;
    }

    setBusy(true);
    try {
      const updatedUser = await onUpdate({
        currentPassword,
        ...(emailChanged ? { email: updatedEmail } : {}),
        ...(password ? { password, confirmPassword } : {}),
      });
      setEmail(updatedUser.email);
      setCurrentPassword('');
      setPassword('');
      setConfirmPassword('');
      setNotice('Account details updated.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount(event) {
    event.preventDefault();
    setError('');
    if (deleteConfirmation !== 'DELETE') {
      setError('Type DELETE to confirm account removal.');
      return;
    }

    setBusy(true);
    try {
      await onDelete(deletePassword);
    } catch (requestError) {
      setError(requestError.message);
      setBusy(false);
    }
  }

  return (
    <div className="modal-back account-back" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="modal account-modal" role="dialog" aria-modal="true" aria-labelledby="account-settings-title">
        {deleteMode ? (
          <>
            <header className="modal-head">
              <h3 id="account-settings-title">Delete your account?</h3>
              <button className="icon-btn" type="button" onClick={() => setDeleteMode(false)} disabled={busy} aria-label="Back to account settings">×</button>
            </header>
            <form onSubmit={deleteAccount}>
              <div className="modal-body">
                <p className="small-note">This permanently deletes your account and all saved resumes. This cannot be undone.</p>
                <label className="field">
                  <span>Current password</span>
                  <input type="password" autoComplete="current-password" value={deletePassword}
                    onChange={(event) => setDeletePassword(event.target.value)} required maxLength={72} />
                </label>
                <label className="field">
                  <span>Type DELETE to confirm</span>
                  <input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)}
                    required autoComplete="off" />
                </label>
                {error && <p className="err" role="alert">{error}</p>}
              </div>
              <footer className="modal-foot">
                <button className="btn" type="button" onClick={() => setDeleteMode(false)} disabled={busy}>Keep account</button>
                <button className="btn danger" type="submit" disabled={busy || deleteConfirmation !== 'DELETE'}>
                  {busy ? 'Deleting…' : 'Delete account and resumes'}
                </button>
              </footer>
            </form>
          </>
        ) : (
          <>
            <header className="modal-head">
              <h3 id="account-settings-title">Account settings</h3>
              <button className="icon-btn" type="button" onClick={onClose} disabled={busy} aria-label="Close account settings">×</button>
            </header>
            <form onSubmit={updateAccount}>
              <div className="modal-body">
                <p className="small-note">Change your email or password. Enter your current password to confirm any update.</p>
                <label className="field">
                  <span>Email address</span>
                  <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)}
                    required maxLength={254} />
                </label>
                <label className="field">
                  <span>Current password</span>
                  <input type="password" autoComplete="current-password" value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)} required maxLength={72} />
                </label>
                <label className="field">
                  <span>New password <small>(leave blank to keep current)</small></span>
                  <input type="password" autoComplete="new-password" value={password}
                    onChange={(event) => setPassword(event.target.value)} minLength={password ? 12 : undefined} maxLength={72} />
                </label>
                {password && (
                  <label className="field">
                    <span>Confirm new password</span>
                    <input type="password" autoComplete="new-password" value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)} required minLength={12} maxLength={72} />
                  </label>
                )}
                {error && <p className="err" role="alert">{error}</p>}
                {notice && <p className="success-note" role="status">{notice}</p>}
              </div>
              <footer className="modal-foot">
                <button className="btn" type="button" onClick={onClose} disabled={busy}>Cancel</button>
                <button className="btn primary" type="submit" disabled={busy}>
                  {busy ? 'Saving…' : 'Save changes'}
                </button>
              </footer>
            </form>
            <div className="account-danger-zone">
              <div>
                <b>Delete account</b>
                <p>Delete your account and all saved resumes permanently.</p>
              </div>
              <button className="btn danger" type="button" onClick={() => { setError(''); setDeleteMode(true); }}>
                Delete…
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
