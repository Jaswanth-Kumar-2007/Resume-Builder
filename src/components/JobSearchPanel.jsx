import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

function postedLabel(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : `Posted ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

export default function JobSearchPanel() {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [jobs, setJobs] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function search(searchQuery = query, searchLocation = location) {
    if (loading) return;
    setLoading(true);
    setError('');
    setWarnings([]);
    try {
      const params = new URLSearchParams({ query: searchQuery.trim(), location: searchLocation.trim() });
      const result = await api(`/api/jobs?${params}`);
      setJobs(result.jobs);
      setWarnings(result.warnings);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    search('', '');
  }, []);

  function submit(event) {
    event.preventDefault();
    search();
  }

  return (
    <section className="jobs-panel" aria-labelledby="job-search-title">
      <div className="jobs-panel-head">
        <div>
          <p className="jobs-eyebrow">YOUR NEXT OPPORTUNITY</p>
          <h2 id="job-search-title">Find a role that fits</h2>
          <p>Explore fresh remote and location-based openings alongside your resume workspace.</p>
        </div>
        <span className="jobs-head-decoration" aria-hidden="true">✦</span>
      </div>
      <form className="job-search-form" onSubmit={submit}>
        <label className="job-search-input">
          <span>Role or skill</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100}
            placeholder="e.g. frontend developer, Python" />
        </label>
        <label className="job-search-input">
          <span>Location</span>
          <input value={location} onChange={(event) => setLocation(event.target.value)} maxLength={80}
            placeholder="City, country, or Remote" />
        </label>
        <button className="btn primary" type="submit" disabled={loading}>
          {loading ? 'Searching…' : 'Search jobs'}
        </button>
      </form>

      <div className="jobs-results-heading">
        <h3>{loading ? 'Looking for opportunities…' : `${jobs.length} ${jobs.length === 1 ? 'opening' : 'openings'}`}</h3>
        <span>Updated from public job feeds</span>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      {warnings.map((warning) => <p className="jobs-warning" role="status" key={warning}>{warning}</p>)}
      {!loading && !error && !jobs.length && (
        <p className="jobs-empty">No matching roles yet. Try a broader title or location.</p>
      )}
      <div className="job-cards">
        {jobs.map((job) => (
          <article className="job-card" key={job.id}>
            <div className="job-card-top">
              <span className={`job-source ${job.source === 'Jobicy' ? 'job-source-jobicy' : job.source === 'Job Radar' ? 'job-source-radar' : ''}`}>{job.source}</span>
              {job.remote && <span className="job-remote">Remote</span>}
            </div>
            <h4>{job.title}</h4>
            <p className="job-company">{job.company || 'Company not listed'} <span>·</span> {job.location}</p>
            {job.summary && <p className="job-summary">{job.summary}</p>}
            <div className="job-meta">
              {job.type && <span>{job.type}</span>}
              {job.salary && <span>{job.salary}</span>}
              {job.deadline && <span>Closes {new Date(job.deadline).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>}
              {postedLabel(job.postedAt) && <span>{postedLabel(job.postedAt)}</span>}
            </div>
            {job.tags.length > 0 && (
              <div className="job-tags">{job.tags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</div>
            )}
            <a className="job-open-link" href={job.url} target="_blank" rel="noopener noreferrer">
              View {job.source} listing <span aria-hidden="true">↗</span>
            </a>
          </article>
        ))}
      </div>
      <p className="jobs-attribution">
        Job listings are provided by <a href="https://job-radar-lilac.vercel.app/" target="_blank" rel="noopener noreferrer">Job Radar</a> (official company career pages), <a href="https://jobicy.com/" target="_blank" rel="noopener noreferrer">Jobicy</a> and{' '}
        <a href="https://www.arbeitnow.com/" target="_blank" rel="noopener noreferrer">Arbeitnow</a>. Always confirm details on the original listing.
      </p>
    </section>
  );
}
