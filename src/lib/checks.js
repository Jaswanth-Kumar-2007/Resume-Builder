// Submission-readiness checks. Each result: { level: 'error' | 'warn' | 'info' | 'ok', text }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export function parseDate(s) {
  const m = s.match(/(?:([A-Za-z]{3,9})\.?\s*['’]?\s*)?(\d{4}|\d{2})\b/);
  if (!m) return null;
  let y = +m[2];
  if (m[2].length === 2) y += y >= 70 ? 1900 : 2000;
  const mi = m[1] ? MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) : -1;
  return y * 12 + Math.max(mi, 0);
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9+#]/g, '');
const plain = (s) => (s || '').replace(/\*\*/g, '').trim();
const words = (s) => plain(s).split(/\s+/).filter(Boolean);
const PLACEHOLDER = /your-handle|example\.com|your\s?name|you@example|city, country|company name|university name|project name|club name|\+00 0000000000/i;
const BARE_HOST = /^(https?:\/\/)?(www\.)?(github|linkedin|leetcode|gitlab)\.com\/?$/i;
const WEAK_START = /^(responsible for|worked on|worked with|helped|assisted with|involved in|tasked with|duties included|participated in)\b/i;
const EMOJI = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const SKIP_WORDS = new Set(['the', 'a', 'an', 'and', 'with', 'for', 'to', 'in', 'of']);

const validUrl = (u) => {
  try { const x = new URL(/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : 'https://' + u); return /\./.test(x.hostname); } catch { return false; }
};

export function runChecks(data, pages, now = new Date()) {
  const out = [];
  const add = (level, text) => out.push({ level, text });
  const { profile, sections, settings } = data;
  const nowIdx = now.getFullYear() * 12 + now.getMonth();

  // ---- contact
  if (!profile.name.trim()) add('error', 'Add your full name.');
  if (!profile.email.trim()) add('error', 'Add an email address — recruiters and ATS need it.');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) add('error', `“${profile.email}” does not look like a valid email address.`);
  if (!profile.phone.trim()) add('warn', 'Add a phone number.');
  else if (!/^\+?[\d\s().-]{7,20}$/.test(profile.phone.trim()) || profile.phone.replace(/\D/g, '').length < 7) add('warn', `“${profile.phone}” does not look like a valid phone number.`);
  if (!profile.location.trim()) add('info', 'Optional: add your city/country — many ATS filter by location.');

  // ---- placeholders
  const bulletsAll = [];
  const texts = [profile.name, profile.phone, profile.email, profile.location, ...profile.links.flatMap((l) => [l.label, l.url])];
  sections.forEach((s) => {
    texts.push(s.title);
    s.items.forEach((i) => {
      Object.entries(i).forEach(([k, v]) => { if (typeof v === 'string' && k !== 'id') texts.push(v); });
      (i.links || []).forEach((l) => texts.push(l.label, l.url));
      (i.bullets || []).forEach((b) => { texts.push(b.text); if (b.text.trim()) bulletsAll.push({ text: b.text, owner: i, section: s }); });
      if (s.type === 'list' && i.text.trim()) bulletsAll.push({ text: i.text, owner: i, section: s });
    });
  });
  const ph = texts.filter((t) => PLACEHOLDER.test(t || ''));
  if (ph.length) add('error', `${ph.length} placeholder value(s) still present (e.g. “${ph[0]}”). Replace them with your real details.`);

  // ---- links
  const allLinks = [...profile.links, ...sections.flatMap((s) => s.items.flatMap((i) => i.links || []))];
  const bare = allLinks.filter((l) => l.url && BARE_HOST.test(l.url.trim()));
  if (bare.length) add('warn', `Link “${bare[0].label || bare[0].url}” points to a bare site (no profile/repo path).`);
  const badUrl = allLinks.filter((l) => l.url && !BARE_HOST.test(l.url.trim()) && !PLACEHOLDER.test(l.url) && !validUrl(l.url));
  if (badUrl.length) add('error', `Link “${badUrl[0].label || badUrl[0].url}” is not a valid URL.`);
  const noUrl = allLinks.filter((l) => l.label && !l.url);
  if (noUrl.length) add('warn', `Link “${noUrl[0].label}” has no URL.`);
  if (settings.linkText === 'label' && profile.links.length) {
    add('info', 'Header links print as labels only. Switch “Header link text” to Full URL (Layout tab) so ATS can read them.');
  }
  add('info', 'Links are checked for format only. Open each one yourself to make sure it is reachable.');

  // ---- dates
  sections.forEach((s) => s.items.forEach((i) => {
    if (!i.date) return;
    const parts = i.date.split(/\s*[–—-]\s*/);
    const name = i.org || i.school || i.name || plain(i.text).slice(0, 30);
    const a = parseDate(parts[0]);
    if (parts.length === 2 && !/present|current|now/i.test(parts[1])) {
      const b = parseDate(parts[1]);
      if (a != null && b != null && b < a) add('error', `Date range ends before it starts: “${i.date}” (${name}).`);
    }
    if (a != null && a > nowIdx + 1 && s.type !== 'education') add('warn', `“${name}” starts in the future (${parts[0]}). Recruiters will question it — label it “Incoming” or remove it.`);
  }));

  // ---- content
  const wordCount = bulletsAll.reduce((n, b) => n + words(b.text).length, 0);
  sections.filter((s) => s.visible).forEach((s) => {
    if (!s.items.length) add('warn', `Section “${s.title}” is empty — delete or hide it.`);
    if (s.type === 'experience' || s.type === 'projects') {
      s.items.forEach((i) => {
        const n = (i.bullets || []).filter((b) => b.text.trim()).length;
        const name = i.org || i.name || 'entry';
        if (n === 0) add('warn', `“${name}” has no bullet points.`);
        else if (n > 5) add('info', `“${name}” has ${n} bullets — 3–4 strong ones read better.`);
      });
      const bl = s.items.flatMap((i) => i.bullets || []).filter((b) => b.text.trim());
      if (bl.length >= 4 && bl.filter((b) => /\d/.test(b.text)).length / bl.length < 0.3) {
        add('info', `“${s.title}”: few bullets contain numbers. Quantify impact (%, users, time saved).`);
      }
    }
  });

  const seen = new Map();
  const starts = new Map();
  let long = 0, short = 0, weak = 0, pron = 0, gerundEnded = 0, endDot = 0;
  bulletsAll.forEach(({ text, owner, section }) => {
    const k = norm(plain(text));
    seen.set(k, (seen.get(k) || 0) + 1);
    const w = words(text);
    if (w.length > 32) long++;
    if (w.length < 5) short++;
    if (WEAK_START.test(plain(text))) weak++;
    if (/(^|[\s(])(I|my|me|myself)\b/.test(plain(text))) pron++;
    if (/[.!]$/.test(plain(text))) endDot++;
    const first = (w[0] || '').toLowerCase().replace(/[^a-z]/g, '');
    if (first && !SKIP_WORDS.has(first) && section.type !== 'list') starts.set(first, (starts.get(first) || 0) + 1);
    const ended = owner.date && !/present|current|now/i.test(owner.date);
    if (ended && /^[A-Za-z]+ing$/.test(w[0] || '')) gerundEnded++;
  });
  if ([...seen.values()].some((n) => n > 1)) add('warn', 'Some bullet points are duplicated. Remove or reword the repeats.');
  const rep = [...starts.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1])[0];
  if (rep) add('info', `${rep[1]} bullets start with “${rep[0]}”. Vary your opening verbs.`);
  if (weak) add('warn', `${weak} bullet(s) start with weak phrases like “Responsible for” or “Worked on”. Lead with a strong action verb.`);
  if (pron) add('warn', `${pron} bullet(s) use first-person words (I / my). Resumes are written without pronouns.`);
  if (long) add('info', `${long} bullet(s) are over 32 words. Aim for one or two lines each.`);
  if (short) add('info', `${short} bullet(s) are under 5 words — add detail or merge them.`);
  if (gerundEnded) add('info', `${gerundEnded} bullet(s) in finished roles start with an “-ing” verb. Use past tense for past roles.`);
  if (endDot && endDot < bulletsAll.length) add('info', 'Some bullets end with a full stop and others do not. Pick one style.');
  if (wordCount && wordCount < 120) add('warn', 'The resume has very little content. Add more detail to your bullets.');
  if (wordCount > 700) add('warn', 'The resume is very text-heavy. Trim to the most relevant points.');
  if (EMOJI.test(texts.join(' '))) add('warn', 'Emoji or symbol characters found — many ATS cannot read them. Remove them.');

  // ---- skills coverage
  const skillItems = sections.filter((s) => s.type === 'skills').flatMap((s) => s.items);
  const skillsText = norm(skillItems.map((i) => `${i.label} ${i.value}`).join(' '));
  if (!skillsText) add('warn', 'No Skills section — ATS keyword matching relies on it.');
  else {
    const techs = new Set();
    sections.filter((s) => s.type === 'experience' || s.type === 'projects').forEach((s) =>
      s.items.forEach((i) => (i.tech || '').split(',').map((t) => t.trim()).filter(Boolean).forEach((t) => techs.add(t))));
    const missing = [...techs].filter((t) => !/\bapi$/i.test(t) && norm(t).length > 1 && !skillsText.includes(norm(t)));
    if (missing.length) add('warn', `Used in Experience/Projects but missing from Skills: ${missing.join(', ')}.`);
    const n = skillItems.flatMap((i) => i.value.split(',')).filter((x) => x.trim()).length;
    if (n > 40) add('info', `${n} skills listed. Keep the strongest, most relevant ones.`);
  }

  // ---- layout
  if (pages > 1) add('warn', `Resume runs to ${pages} pages. Freshers/early-career resumes should fit on 1 page (reduce font, margin or spacing in Layout).`);
  if (settings.fontSize < 9.5) add('warn', 'Font size is below 9.5pt — may be hard to read.');

  const problems = out.filter((o) => o.level === 'error' || o.level === 'warn').length;
  if (!problems) add('ok', 'No blocking issues found — ready to submit.');
  add('ok', 'Single column, real selectable text, no tables/images/text boxes, standard section names.');
  return out;
}
