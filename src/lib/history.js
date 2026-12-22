// Pure undo/redo helpers + a React hook.
import { useCallback, useEffect, useRef, useState } from 'react';

export const initHistory = (present) => ({ past: [], present, future: [], t: 0 });

/**
 * Record a new value. Changes made within `burst` ms of the previous one are merged
 * into a single undo step (typing, dragging a slider).
 */
export function commit(h, value, now, { limit = 100, burst = 700 } = {}) {
  if (Object.is(value, h.present)) return h;
  const merge = h.past.length > 0 && now - h.t < burst;
  return {
    past: merge ? h.past : [...h.past, h.present].slice(-limit),
    present: value,
    future: [],
    t: now,
  };
}
export const undo = (h) => (h.past.length
  ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future], t: 0 } : h);
export const redo = (h) => (h.future.length
  ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1), t: 0 } : h);

export function useHistory(initial) {
  const ref = useRef(null);
  if (ref.current === null) ref.current = initHistory(typeof initial === 'function' ? initial() : initial);
  const [h, setH] = useState(ref.current);
  const apply = useCallback((next) => { ref.current = next; setH(next); }, []);

  const set = useCallback((value) => apply(commit(ref.current, typeof value === 'function' ? value(ref.current.present) : value, Date.now())), [apply]);
  const doUndo = useCallback(() => apply(undo(ref.current)), [apply]);
  const doRedo = useCallback(() => apply(redo(ref.current)), [apply]);

  // Ctrl/Cmd+Z, Ctrl+Y, Ctrl/Cmd+Shift+Z. Text being edited inline keeps the browser's own undo.
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); doRedo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doUndo, doRedo]);

  return { data: h.present, set, undo: doUndo, redo: doRedo, canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}
