import { describe, expect, it, vi } from 'vitest';
import { commit, initHistory, redo, undo } from './history.js';
import { safeHref, safeUrl, sanitizeResume } from './sanitize.js';
import { analyze, extractTerms } from './match.js';
import { runChecks } from './checks.js';
import { AiError, generateJson, improveBullet } from './gemini.js';
import { buildBlocks } from './blocks.js';
import { defaultResume, starterResume } from './model.js';
import { cleanResume } from '../../server/resume.js';
import { authError } from '../../server/authError.js';
import { assertSessionConfig } from '../../server/session.js';
import { normalizeArbeitnow, normalizeJobicy, normalizeJobRadar } from '../../server/jobs.js';
import { exportFileName } from './exporters.jsx';
import registerHandler from '../../api/auth/register.js';
import jobsHandler from '../../api/jobs.js';

const NOW = new Date('2026-06-15');
const checks = (d, pages = 1) => runChecks(d, pages, NOW);
const has = (list, level, re) => list.some((c) => c.level === level && re.test(c.text));

describe('history', () => {
  it('undoes and redoes', () => {
    let h = initHistory('a');
    h = commit(h, 'b', 1000);
    h = commit(h, 'c', 5000);
    expect(h.present).toBe('c');
    h = undo(h); expect(h.present).toBe('b');
    h = undo(h); expect(h.present).toBe('a');
    expect(undo(h)).toBe(h);
    h = redo(h); expect(h.present).toBe('b');
    h = commit(h, 'x', 9000); // new edit clears redo
    expect(h.future).toEqual([]);
  });
  it('merges rapid edits into one undo step', () => {
    let h = initHistory(0);
    h = commit(h, 1, 1000);
    h = commit(h, 2, 1100);
    h = commit(h, 3, 1200);
    expect(h.past).toEqual([0]);
    expect(undo(h).present).toBe(0);
  });
  it('caps the stack', () => {
    let h = initHistory(0);
    for (let i = 1; i <= 150; i++) h = commit(h, i, i * 10000);
    expect(h.past.length).toBe(100);
  });

});

describe('sanitize', () => {
  it('blocks dangerous URL schemes', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('');
    expect(safeUrl('  DATA:text/html,x')).toBe('');
    expect(safeHref('github.com/a')).toBe('https://github.com/a');
    expect(safeHref('mailto:a@b.co')).toBe('mailto:a@b.co');
    expect(safeHref('ftp://x')).toBeUndefined();
  });
  it('rejects non-resumes and cleans bad input', () => {
    expect(sanitizeResume(null)).toBeNull();
    expect(sanitizeResume({ profile: {}, sections: 'x' })).toBeNull();
    const dirty = { profile: { name: 5, links: [{ label: 'x', url: 'javascript:1' }] }, settings: { fontSize: 999, pageSize: 'weird' },
      sections: [{ type: 'bogus' }, { type: 'skills', title: 'S', items: [{ label: 'L', value: 'V', evil: 1 }] }] };
    const c = sanitizeResume(dirty);
    expect(c.profile.name).toBe('');
    expect(c.profile.links[0].url).toBe('');
    expect(c.settings.fontSize).toBe(13);
    expect(c.settings.pageSize).toBe('letter');
    expect(c.sections).toHaveLength(1);
    expect(c.sections[0].items[0].evil).toBeUndefined();
  });
  it('round-trips the default resume', () => {
    const d = defaultResume();
    const c = sanitizeResume(JSON.parse(JSON.stringify(d)));
    expect(c.sections.length).toBe(d.sections.length);
    expect(c.profile.name).toBe(d.profile.name);
  });
});

describe('resume persistence', () => {
  it('uses Puneti Hemanth Kumar Reddy as the starter and reset resume', () => {
    const resume = starterResume();
    expect(resume.profile.name).toBe('Puneti Hemanth Kumar Reddy');
    expect(resume.profile.email).toBe('punetihemanth@iitbhilai.ac.in');
    expect(resume.sections.find((section) => section.type === 'education').items[0].school)
      .toBe('Indian Institute of Technology Bhilai');
  });

  it('preserves variable experience bullet lists in JSON resume content', () => {
    const resume = defaultResume();
    const experience = resume.sections.find((section) => section.type === 'experience').items[0];
    experience.bullets = [{ text: 'Built the first feature' }, { text: 'Improved response time' }, { text: 'Mentored two teammates' }];

    const saved = cleanResume(resume);
    const savedExperience = saved.sections.find((section) => section.type === 'experience').items[0];
    expect(savedExperience.bullets.map((bullet) => bullet.text)).toEqual([
      'Built the first feature',
      'Improved response time',
      'Mentored two teammates',
    ]);
  });
});

describe('authentication configuration errors', () => {
  const response = () => ({
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = body; },
  });

  it('rejects short session secrets before auth writes', () => {
    const previous = process.env.SESSION_SECRET;
    process.env.SESSION_SECRET = 'short';
    try {
      expect(assertSessionConfig).toThrow(/at least 32 characters/);
    } finally {
      if (previous === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = previous;
    }
  });

  it('returns safe actionable messages for missing database configuration', () => {
    const res = response();
    authError(res, new Error('DATABASE_URL must be configured.'), 'fallback');
    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body).error).toMatch(/DATABASE_URL/);
  });

  it('rejects registration when password confirmation does not match', async () => {
    const res = response();
    await registerHandler({
      method: 'POST',
      headers: { origin: 'https://app.example', host: 'app.example' },
      body: { name: 'Test User', email: 'test@example.com', password: 'a-long-password', confirmPassword: 'a-different-password' },
    }, res);

    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body).error).toMatch(/passwords do not match/i);
  });
});

describe('job feed integration', () => {
  it('normalizes Jobicy listings and removes markup', () => {
    const job = normalizeJobicy({
      id: 123,
      url: 'https://jobicy.com/jobs/123',
      jobTitle: 'Frontend Engineer',
      companyName: 'Example Co',
      jobGeo: 'Worldwide',
      jobType: ['Full-Time'],
      jobExcerpt: '<p>Build <b>accessible</b> interfaces.</p>',
      jobIndustry: ['Technology'],
      salaryMin: null,
      salaryMax: null,
    });

    expect(job.summary).toBe('Build accessible interfaces.');
    expect(job.salary).toBe('');
    expect(job.source).toBe('Jobicy');
    expect(normalizeJobicy({ id: 1, url: 'http://jobicy.com/job', jobTitle: 'Unsafe URL' })).toBeNull();
  });

  it('normalizes escaped Arbeitnow descriptions and timestamps', () => {
    const job = normalizeArbeitnow({
      slug: 'engineer-role',
      url: 'https://www.arbeitnow.com/view/engineer-role',
      title: 'Software Engineer',
      company_name: 'Example GmbH',
      description: '&lt;p&gt;Build reliable&nbsp;systems&lt;/p&gt;',
      remote: true,
      tags: ['Engineering'],
      created_at: 1710000000,
    });

    expect(job.summary).toBe('Build reliable systems');
    expect(job.remote).toBe(true);
    expect(job.postedAt).toBe(new Date(1710000000 * 1000).toISOString());
  });

  it('requires an authenticated session for job search', async () => {
    const res = {
      headers: {},
      setHeader(name, value) { this.headers[name] = value; },
      end(body) { this.body = body; },
    };
    await jobsHandler({ method: 'GET', headers: {}, query: {} }, res);

    expect(res.statusCode).toBe(401);
    expect(JSON.parse(res.body).error).toMatch(/sign in/i);
  });
});

describe('job match', () => {
  const jd = 'We need a React and TypeScript engineer. Experience with Docker, Kubernetes, CI/CD and Python. React is essential. Go to market. C++ a plus.';
  it('extracts known terms with aliases and no false "Go"', () => {
    const names = extractTerms(jd).map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(['React', 'TypeScript', 'Docker', 'Kubernetes', 'CI/CD', 'Python', 'C++']));
    expect(names).not.toContain('Go');
    expect(names).not.toContain('Java'); // not matched inside JavaScript-like words
  });
  it('does not match Java inside JavaScript', () => {
    expect(extractTerms('We use JavaScript daily').map((t) => t.name)).toEqual(['JavaScript']);
  });
  it('scores coverage', () => {
    const r = analyze(defaultResume(), extractTerms(jd));
    const by = Object.fromEntries(r.rows.map((x) => [x.name, x.status]));
    expect(by.React).toBe('strong');
    expect(by.TypeScript).toBe('missing');
    expect(r.score).toBeGreaterThan(0);
    expect(r.score).toBeLessThan(100);
  });
  it('custom (AI) terms are matched too', () => {
    const r = analyze(defaultResume(), [{ name: 'Retrieval-Augmented Generation' }, { name: 'Quantum Basket Weaving' }]);
    expect(r.rows.map((x) => x.status)).toEqual(['skills-only', 'missing']);
  });
});

describe('ATS checks', () => {
  it('flags placeholders on the starter template', () => {
    expect(has(checks(starterResume()), 'error', /placeholder/i)).toBe(true);
  });
  it('flags bad email, phone, urls and dates', () => {
    const d = defaultResume();
    d.profile.email = 'nope'; d.profile.phone = '12';
    d.profile.links[0].url = 'not a url';
    d.sections[4].items[0].text = 'x'; // keep structure valid
    d.sections.find((s) => s.type === 'list').items[0].date = 'Sep 2024 - May 2024';
    const c = checks(d);
    expect(has(c, 'error', /valid email/)).toBe(true);
    expect(has(c, 'warn', /valid phone/)).toBe(true);
    expect(has(c, 'error', /not a valid URL/)).toBe(true);
    expect(has(c, 'error', /ends before it starts/)).toBe(true);
  });
  it('flags weak writing', () => {
    const d = defaultResume();
    const exp = d.sections.find((s) => s.type === 'experience').items[0];
    exp.bullets = [{ id: 'a', text: 'Responsible for the backend' }, { id: 'b', text: 'I improved my team speed a lot' },
      { id: 'c', text: 'Built a thing that does stuff for users every day and more' }, { id: 'd', text: 'Built a thing that does stuff for users every day and more' }];
    const c = checks(d);
    expect(has(c, 'warn', /weak phrases/)).toBe(true);
    expect(has(c, 'warn', /first-person/)).toBe(true);
    expect(has(c, 'warn', /duplicated/)).toBe(true);
  });
  it('flags future start dates and multi-page', () => {
    const d = defaultResume();
    d.sections.find((s) => s.type === 'experience').items[0].date = "Jun'28 – Present";
    expect(has(checks(d), 'warn', /starts in the future/)).toBe(true);
    expect(has(checks(d, 2), 'warn', /2 pages/)).toBe(true);
  });
});

describe('blocks (export model)', () => {
  it('skips empty rows and keeps order', () => {
    const d = defaultResume();
    const b = buildBlocks(d);
    expect(b.name).toBe(d.profile.name);
    expect(b.sections.map((s) => s.title)).toEqual(d.sections.map((s) => s.title));
    expect(b.contacts.length).toBeGreaterThanOrEqual(3);
  });
});

describe('PDF export filename', () => {
  it('uses the saved resume title and falls back safely when it is blank', () => {
    const data = { profile: { name: 'Puneti Hemanth Kumar Reddy' } };
    expect(exportFileName(data, 'pdf', 'Frontend Resume')).toBe('Frontend_Resume.pdf');
    expect(exportFileName(data, 'pdf', '  ')).toBe('Puneti_Hemanth_Kumar_Reddy_Resume.pdf');
  });
});

describe('gemini client', () => {
  const cfg = { key: 'test-key', model: 'm' };
  const okResp = (obj) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] } }] }) });
  it('sends the key in a header, not the URL', async () => {
    const f = vi.fn().mockResolvedValue(okResp({ a: 1 }));
    await generateJson({ system: 's', prompt: 'p', config: cfg, fetchImpl: f });
    const [url, init] = f.mock.calls[0];
    expect(url).not.toContain('test-key');
    expect(init.headers['x-goog-api-key']).toBe('test-key');
  });
  it('parses JSON wrapped in code fences', async () => {
    const f = vi.fn().mockResolvedValue(okResp('```json\n{"x": 2}\n```'));
    expect(await generateJson({ system: 's', prompt: 'p', config: cfg, fetchImpl: f })).toEqual({ x: 2 });
  });
  it('maps errors without leaking the key', async () => {
    const f = vi.fn().mockResolvedValue({ ok: false, status: 429, json: async () => ({}) });
    await expect(generateJson({ system: 's', prompt: 'p', config: cfg, fetchImpl: f })).rejects.toThrow(/Rate limit/);
    await expect(generateJson({ system: 's', prompt: 'p', config: { key: '', model: 'm' } })).rejects.toBeInstanceOf(AiError);
  });
  it('uses the authenticated backend proxy when no key is configured', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ text: '{"ok":1}' }) });
    expect(await generateJson({ system: 's', prompt: 'p', config: { key: '', proxy: '/api/ai' }, fetchImpl: f })).toEqual({ ok: 1 });
    expect(f.mock.calls[0][0]).toBe('/api/ai');
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ system: 's', prompt: 'p' });
  });
  it('normalises bullet options', async () => {
    const f = vi.fn().mockResolvedValue(okResp({ options: [{ text: ' Built **X** ', why: 'clear' }, { text: '' }, 7] }));
    const out = await improveBullet({ text: 't' }, { config: cfg, fetchImpl: f });
    expect(out).toEqual([{ text: 'Built **X**', why: 'clear' }]);
  });
});

describe('Job Radar listings', () => {
  it('normalizes a Job Radar job with salary, deadline and skills', () => {
    const job = normalizeJobRadar({
      id: 'greenhouse:stripe:123', title: 'Backend Engineer', company: { key: 'stripe', name: 'Stripe', categories: ['fintech'] },
      skills: ['Go', 'SQL'], level: 'mid', location: 'Bengaluru', remote: false, url: 'https://boards.greenhouse.io/stripe/jobs/123',
      postedAt: '2026-12-20T00:00:00.000Z', deadline: '2027-01-15T00:00:00.000Z', employmentType: 'full_time', workMode: 'hybrid',
      salary: { min: 2000000, max: 3000000, currency: 'INR', period: 'year', disclosed: true },
    });
    expect(job).toMatchObject({ id: 'jobradar:greenhouse:stripe:123', company: 'Stripe', source: 'Job Radar', type: 'full time, hybrid', remote: false });
    expect(job.salary).toContain('INR');
    expect(job.summary).toContain('Apply by 2027-01-15');
    expect(job.tags).toEqual(['Go', 'SQL', 'fintech']);
  });
  it('drops listings without a secure url', () => {
    expect(normalizeJobRadar({ id: 'x', title: 'T', url: 'http://example.com' })).toBeNull();
  });
});
