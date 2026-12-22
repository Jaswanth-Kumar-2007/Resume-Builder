const CACHE_MS = 5 * 60 * 1000;
const cache = new Map();

function plainText(value, maxLength = 500) {
  return String(value || '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:hellip|mdash|ndash);/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function secureUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

function isoDate(value) {
  const parsed = typeof value === 'number' ? new Date(value * 1000) : new Date(value || '');
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function asArray(value) {
  return Array.isArray(value) ? value : value ? [value] : [];
}

export function normalizeJobicy(raw) {
  const url = secureUrl(raw?.url);
  if (!raw || !url || !raw.jobTitle) return null;
  const min = Number(raw.salaryMin);
  const max = Number(raw.salaryMax);
  const currency = plainText(raw.salaryCurrency, 12);
  const salary = raw.salaryMin != null && raw.salaryMax != null && Number.isFinite(min) && Number.isFinite(max)
    ? `${min.toLocaleString()}–${max.toLocaleString()}${currency ? ` ${currency}` : ''}`
    : '';
  return {
    id: `jobicy:${String(raw.id)}`,
    title: plainText(raw.jobTitle, 160),
    company: plainText(raw.companyName, 100),
    location: plainText(raw.jobGeo, 100) || 'Remote',
    remote: true,
    type: asArray(raw.jobType).map((value) => plainText(value, 40)).filter(Boolean).join(', '),
    salary,
    summary: plainText(raw.jobExcerpt || raw.jobDescription, 420),
    url,
    source: 'Jobicy',
    postedAt: isoDate(raw.pubDate),
    tags: [...asArray(raw.jobIndustry), raw.jobLevel].map((value) => plainText(value, 40)).filter(Boolean).slice(0, 8),
  };
}

export function normalizeArbeitnow(raw) {
  const url = secureUrl(raw?.url);
  if (!raw || !url || !raw.title) return null;
  return {
    id: `arbeitnow:${plainText(raw.slug, 180) || url}`,
    title: plainText(raw.title, 160),
    company: plainText(raw.company_name, 100),
    location: plainText(raw.location, 100) || (raw.remote ? 'Remote' : 'Location not listed'),
    remote: raw.remote === true,
    type: asArray(raw.job_types).map((value) => plainText(value, 40)).filter(Boolean).join(', '),
    salary: '',
    summary: plainText(raw.description, 420),
    url,
    source: 'Arbeitnow',
    postedAt: isoDate(raw.created_at),
    tags: asArray(raw.tags).map((value) => plainText(value, 40)).filter(Boolean).slice(0, 8),
  };
}

function matches(job, query, location) {
  const searchable = [job.title, job.company, job.location, job.summary, ...job.tags].join(' ').toLowerCase();
  const terms = query.toLowerCase().split(/\s+/).filter((term) => term.length > 1);
  if (terms.some((term) => !searchable.includes(term))) return false;
  if (!location) return true;
  if (location.toLowerCase() === 'remote') return job.remote;
  return job.location.toLowerCase().includes(location.toLowerCase());
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error(`Job provider returned ${response.status}.`);
  return response.json();
}

export async function searchJobs({ query = '', location = '' } = {}) {
  const cleanQuery = plainText(query, 100);
  const cleanLocation = plainText(location, 80);
  const cacheKey = `${cleanQuery.toLowerCase()}|${cleanLocation.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const jobicyUrl = new URL('https://jobicy.com/api/jobs');
  jobicyUrl.searchParams.set('count', '50');
  const firstTerm = cleanQuery.split(/\s+/)[0];
  if (firstTerm.length >= 2) jobicyUrl.searchParams.set('tag', firstTerm);

  const results = await Promise.allSettled([
    fetchJson(jobicyUrl),
    fetchJson('https://www.arbeitnow.com/api/job-board-api?page=1'),
  ]);
  const jobs = [];
  const warnings = [];

  if (results[0].status === 'fulfilled') {
    jobs.push(...(Array.isArray(results[0].value?.jobs) ? results[0].value.jobs : [])
      .map(normalizeJobicy).filter(Boolean));
  } else {
    warnings.push('Jobicy is temporarily unavailable.');
  }
  if (results[1].status === 'fulfilled') {
    jobs.push(...(Array.isArray(results[1].value?.data) ? results[1].value.data : [])
      .map(normalizeArbeitnow).filter(Boolean));
  } else {
    warnings.push('Arbeitnow is temporarily unavailable.');
  }
  if (warnings.length === 2) throw new Error('Both job providers are temporarily unavailable. Please try again later.');

  const unique = new Map();
  jobs.filter((job) => matches(job, cleanQuery, cleanLocation))
    .forEach((job) => {
      const key = `${job.title.toLowerCase()}|${job.company.toLowerCase()}`;
      if (!unique.has(key)) unique.set(key, job);
    });
  const filtered = [...unique.values()]
    .sort((a, b) => (Date.parse(b.postedAt || '') || 0) - (Date.parse(a.postedAt || '') || 0))
    .slice(0, 24);
  const value = { jobs: filtered, warnings };
  if (cache.size > 100) cache.delete(cache.keys().next().value);
  cache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_MS });
  return value;
}
