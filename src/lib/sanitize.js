// Validation / sanitising for anything that enters the app from outside (localStorage, imported JSON).
import { SECTION_TYPES, defaultSettings, uid } from './model.js';

const str = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v, min, max, d) => { const n = +v; return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };

/** Remove dangerous schemes. Returns '' when the URL is not acceptable. */
export function safeUrl(u) {
  const s = str(u, 500).trim();
  if (/^(javascript|data|vbscript|file|blob):/i.test(s)) return '';
  return s;
}

/** URL usable in an href / PDF link, or undefined. */
export function safeHref(u) {
  const s = safeUrl(u);
  if (!s) return undefined;
  if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return undefined; // unknown scheme
  return 'https://' + s;
}

const bullets = (a) => (Array.isArray(a) ? a : []).slice(0, 40)
  .map((b) => ({ id: uid(), text: str(typeof b === 'string' ? b : b?.text) }));
const links = (a) => (Array.isArray(a) ? a : []).slice(0, 12)
  .map((l) => ({ id: uid(), label: str(l?.label, 100), url: safeUrl(l?.url) }));

function item(type, raw) {
  const def = SECTION_TYPES[type];
  const out = { id: uid() };
  def.fields.forEach((f) => { out[f.key] = str(raw?.[f.key], f.multiline ? 1500 : 400); });
  if (def.hasBullets) out.bullets = bullets(raw?.bullets);
  if (def.hasLinks) out.links = links(raw?.links);
  return out;
}

/** Returns a clean resume object, or null when the input is not a resume. */
export function sanitizeResume(raw) {
  if (!raw || typeof raw !== 'object' || !raw.profile || typeof raw.profile !== 'object' || !Array.isArray(raw.sections)) return null;
  const d = defaultSettings();
  const s = raw.settings || {};
  return {
    profile: {
      name: str(raw.profile.name, 120),
      phone: str(raw.profile.phone, 40),
      email: str(raw.profile.email, 120),
      location: str(raw.profile.location, 120),
      links: links(raw.profile.links),
    },
    sections: raw.sections.slice(0, 30)
      .filter((sec) => sec && SECTION_TYPES[sec.type])
      .map((sec) => ({
        id: uid(),
        type: sec.type,
        title: str(sec.title, 120),
        visible: sec.visible !== false,
        items: (Array.isArray(sec.items) ? sec.items : []).slice(0, 60).map((i) => item(sec.type, i)),
      })),
    settings: {
      pageSize: s.pageSize === 'a4' ? 'a4' : 'letter',
      fontSize: num(s.fontSize, 8, 13, d.fontSize),
      margin: num(s.margin, 0.25, 1, d.margin),
      lineSpacing: num(s.lineSpacing, 0.85, 1.4, d.lineSpacing),
      sectionGap: num(s.sectionGap, 0.3, 2.5, d.sectionGap),
      linkText: s.linkText === 'label' ? 'label' : 'url',
    },
  };
}
