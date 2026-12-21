import { sanitizeResume } from '../src/lib/sanitize.js';

export function cleanResume(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return sanitizeResume(value);
}

export function resumeTitle(content, requestedTitle) {
  const title = typeof requestedTitle === 'string' ? requestedTitle.trim() : '';
  return (title || content.profile.name || 'Untitled resume').slice(0, 120);
}
