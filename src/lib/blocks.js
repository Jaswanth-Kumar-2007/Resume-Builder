// Turns resume data into a neutral structure consumed by the PDF and DOCX exporters.
import { cleanUrl, iconFor } from './icons.js';
import { safeHref } from './sanitize.js';

const t = (s) => (s || '').trim();

export function buildBlocks(data) {
  const { profile, sections, settings } = data;

  const contacts = [];
  if (t(profile.phone)) contacts.push({ icon: 'phone', text: t(profile.phone), url: 'tel:' + profile.phone.replace(/\s/g, '') });
  if (t(profile.email)) contacts.push({ icon: 'mail', text: t(profile.email), url: 'mailto:' + t(profile.email) });
  if (t(profile.location)) contacts.push({ icon: 'pin', text: t(profile.location) });
  profile.links.filter((l) => t(l.label) || t(l.url)).forEach((l) => contacts.push({
    icon: iconFor(l),
    text: settings.linkText === 'url' && t(l.url) ? cleanUrl(l.url) : (t(l.label) || cleanUrl(l.url)),
    url: safeHref(l.url),
  }));

  const out = sections.filter((s) => s.visible).map((s) => {
    const rows = [];
    s.items.forEach((i) => {
      const bl = (i.bullets || []).map((b) => t(b.text)).filter(Boolean);
      if (s.type === 'education') {
        if (!(t(i.school) || t(i.degree))) return;
        rows.push({ kind: 'entry', head: { left: t(i.school), right: t(i.date) },
          sub: { left: t(i.degree), right: [t(i.score), t(i.location)].filter(Boolean).join(' · ') }, bullets: [] });
      } else if (s.type === 'experience') {
        if (!(t(i.org) || t(i.role))) return;
        rows.push({ kind: 'entry', head: { left: t(i.org), right: t(i.date) },
          sub: { left: t(i.role), tech: t(i.tech), right: t(i.location) }, bullets: bl });
      } else if (s.type === 'projects') {
        if (!t(i.name)) return;
        rows.push({ kind: 'entry', head: { left: t(i.name), big: true, tech: t(i.tech), right: t(i.date),
          links: (i.links || []).filter((l) => t(l.label) || t(l.url)).map((l) => ({ label: t(l.label) || cleanUrl(l.url), url: safeHref(l.url) })) },
        sub: null, bullets: bl });
      } else if (s.type === 'skills') {
        if (t(i.label) || t(i.value)) rows.push({ kind: 'skill', label: t(i.label), value: t(i.value) });
      } else if (t(i.text) || t(i.date)) {
        rows.push({ kind: 'bullet', text: t(i.text), date: t(i.date) });
      }
    });
    return { title: t(s.title), rows };
  });

  return { name: t(profile.name), contacts, sections: out };
}
