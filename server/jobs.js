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

/** Job Radar (https://job-radar-lilac.vercel.app): official career-page jobs from ~2,000 companies, with real deadlines and salaries when published. */
const jobRadarBase = () => (process.env.JOB_RADAR_URL || 'https://job-radar-lilac.vercel.app').replace(/\/+$/, '');

export function normalizeJobRadar(raw) {
  const url = secureUrl(raw?.url);
  if (!raw || !url || !raw.title || !raw.id) return null;
  const pay = raw.salary && raw.salary.disclosed
    ? `${Number(raw.salary.min).toLocaleString()}–${Number(raw.salary.max).toLocaleString()}${raw.salary.currency ? ` ${plainText(raw.salary.currency, 8)}` : ''}${raw.salary.period && raw.salary.period !== 'year' ? ` / ${plainText(raw.salary.period, 8)}` : ''}`
    : '';
  const deadline = isoDate(raw.deadline);
  const type = [raw.employmentType, raw.workMode].filter(Boolean).map((value) => plainText(value, 30).replace(/_/g, ' ')).join(', ');
  const skills = asArray(raw.skills).map((value) => plainText(value, 40)).filter(Boolean);
  return {
    id: `jobradar:${plainText(raw.id, 200)}`,
    title: plainText(raw.title, 160),
    company: plainText(raw.company?.name, 100),
    location: plainText(raw.location, 100) || (raw.remote ? 'Remote' : 'Location not listed'),
    remote: raw.remote === true || raw.workMode === 'remote',
    type,
    salary: pay,
    summary: [raw.level ? `${plainText(raw.level, 20)} level` : '', skills.length ? `Skills: ${skills.slice(0, 8).join(', ')}` : '', deadline ? `Apply by ${deadline.slice(0, 10)}` : '']
      .filter(Boolean).join(' · '),
    url,
    source: 'Job Radar',
    postedAt: isoDate(raw.postedAt || raw.discoveredAt),
    deadline,
    tags: [...skills, ...asArray(raw.company?.categories).map((value) => plainText(value, 20))].filter(Boolean).slice(0, 8),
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

  const radarUrl = new URL(`${jobRadarBase()}/api/v1/jobs`);
  radarUrl.searchParams.set('limit', '40');
  radarUrl.searchParams.set('sort', 'newest');
  if (cleanQuery) radarUrl.searchParams.set('q', cleanQuery);
  if (cleanLocation.toLowerCase() === 'remote') radarUrl.searchParams.set('remote', '1');
  else if (cleanLocation) radarUrl.searchParams.set('location', cleanLocation);

  const results = await Promise.allSettled([
    fetchJson(jobicyUrl),
    fetchJson('https://www.arbeitnow.com/api/job-board-api?page=1'),
    fetchJson(radarUrl),
  ]);
  const jobs = [];
  const warnings = [];

  // Job Radar goes first so that, when the same opening is on several sources, the company's own listing wins.
  if (results[2].status === 'fulfilled') {
    jobs.push(...(Array.isArray(results[2].value?.data) ? results[2].value.data : []).map(normalizeJobRadar).filter(Boolean));
  } else {
    warnings.push('Job Radar is temporarily unavailable.');
  }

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
  if (warnings.length === 3) throw new Error('The job providers are temporarily unavailable. Please try again later.');

  const unique = new Map();
  jobs.filter((job) => job.source === 'Job Radar' || matches(job, cleanQuery, cleanLocation))
    .forEach((job) => {
      const key = `${job.title.toLowerCase()}|${job.company.toLowerCase()}`;
      if (!unique.has(key)) unique.set(key, job);
    });
  // Job Radar results first (newest first), then the other providers (newest first).
  const rank = (job) => (job.source === 'Job Radar' ? 0 : 1);
  const filtered = [...unique.values()]
    .sort((a, b) => rank(a) - rank(b) || (Date.parse(b.postedAt || '') || 0) - (Date.parse(a.postedAt || '') || 0))
    .slice(0, 30);
  const value = { jobs: filtered, warnings };
  if (cache.size > 100) cache.delete(cache.keys().next().value);
  cache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_MS });
  return value;
}
