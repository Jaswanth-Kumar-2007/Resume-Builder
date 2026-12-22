import { useState } from 'react';
import { applyTheme, currentTheme } from '../lib/theme.js';

export default function ThemeToggle() {
  const [theme, setTheme] = useState(currentTheme);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" className="btn icon theme-toggle" title={`Switch to ${next} mode`} aria-label={`Switch to ${next} mode`}
      onClick={() => { applyTheme(next); setTheme(next); }}>
      <span aria-hidden="true">{theme === 'dark' ? '☀️' : '🌙'}</span>
    </button>
  );
}
