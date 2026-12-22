import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cmu-serif/latin.css';
import '@fontsource/cmu-serif/latin-italic.css';
import '@fontsource/cmu-serif/latin-700.css';
import '@fontsource/cmu-serif/latin-700-italic.css';
import './app.css';
import './resume.css';
import './theme.css';
import { initTheme } from './lib/theme.js';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

initTheme();
createRoot(document.getElementById('root')).render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>);
