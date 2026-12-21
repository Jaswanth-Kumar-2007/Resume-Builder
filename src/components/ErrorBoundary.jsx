import { Component } from 'react';

const CACHE_PREFIX = 'resume-builder:v5:';
const LEGACY_KEY = 'resume-builder:v5';

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('App crashed:', error, info); }

  backup = () => {
    const keys = Object.keys(localStorage).filter((key) => key.startsWith(CACHE_PREFIX));
    const raw = keys.length
      ? JSON.stringify({ resumes: keys.map((key) => JSON.parse(localStorage.getItem(key))?.content).filter(Boolean) }, null, 2)
      : localStorage.getItem(LEGACY_KEY) || '{}';
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'resume-data-backup.json' }).click();
    URL.revokeObjectURL(url);
  };
  reset = () => {
    if (window.confirm('This deletes the saved resume in this browser and reloads the app. Download a backup first if you need it. Continue?')) {
      Object.keys(localStorage).filter((k) => k.startsWith('resume-builder:') && !k.includes('consent')).forEach((k) => localStorage.removeItem(k));
      window.location.reload();
    }
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash" role="alert">
        <h1>Something went wrong</h1>
        <p>The app hit an unexpected error. Your resume is still saved in this browser.</p>
        <pre>{String(this.state.error?.message || this.state.error)}</pre>
        <div className="btn-row">
          <button className="btn primary" onClick={() => window.location.reload()}>Reload</button>
          <button className="btn" onClick={this.backup}>Download backup</button>
          <button className="btn" onClick={this.reset}>Reset saved data</button>
        </div>
      </div>
    );
  }
}
