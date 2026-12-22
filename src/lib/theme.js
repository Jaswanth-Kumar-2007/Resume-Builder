const KEY = 'resume-builder:theme';

export function currentTheme() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme) {
  const root = document.documentElement;
  root.classList.add('theme-fade');
  clearTimeout(applyTheme.t);
  applyTheme.t = setTimeout(() => root.classList.remove('theme-fade'), 450);
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  try { localStorage.setItem(KEY, theme); } catch { /* ignore */ }
}

export const initTheme = () => { document.documentElement.dataset.theme = currentTheme(); document.documentElement.style.colorScheme = currentTheme(); };
