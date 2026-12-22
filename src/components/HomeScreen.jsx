import { useState } from 'react';

function SelectableLine({ id, selectedLine, onSelect, className = '', children }) {
  const selected = selectedLine === id;
  return (
    <button className={`resume-selectable ${className}${selected ? ' is-selected' : ''}`} type="button"
      aria-pressed={selected} title="Hover or tap to highlight"
      onClick={() => onSelect(selected ? '' : id)}>
      {children}
    </button>
  );
}

export default function HomeScreen({ onLogin, onSignup }) {
  const [selectedLine, setSelectedLine] = useState('');

  return (
    <main className="landing">
      <header className="landing-nav">
        <div className="auth-brand"><span className="logo logo-image"><img src="/hiring.png" alt="" /></span><span>Resume Builder</span></div>
        <nav className="landing-nav-actions" aria-label="Account">
          <button className="btn" onClick={onLogin}>Log in</button>
          <button className="btn primary" onClick={onSignup}>Sign up</button>
        </nav>
      </header>

      <section className="landing-hero">
        <div className="landing-copy">
          <p className="landing-eyebrow"><span /> YOUR NEXT CHAPTER STARTS HERE</p>
          <h1>Make your experience <em>stand out.</em></h1>
          <p className="landing-description">
            Build a polished, ATS-friendly resume with a live preview, flexible sections, and secure cloud saving.
          </p>
          <div className="landing-ctas">
            <button className="btn primary landing-primary" onClick={onSignup}>Create your resume <span aria-hidden="true">→</span></button>
            <button className="landing-login" onClick={onLogin}>I already have an account</button>
          </div>
          <ul className="landing-benefits">
            <li><span aria-hidden="true">✓</span> Edit and preview in real time</li>
            <li><span aria-hidden="true">✓</span> Download PDF or Word</li>
            <li><span aria-hidden="true">✓</span> Your work saves to your account</li>
          </ul>
        </div>

        <div className="landing-visual">
          <div className="landing-glow" aria-hidden="true" />
          <div className="resume-preview" role="group" aria-label="Interactive sample resume. Hover or tap text to highlight it.">
            <p className="resume-preview-hint">RESUME PREVIEW <span>·</span> HOVER OR TAP A LINE</p>
            <div className="resume-preview-heading">
              <span className="resume-preview-monogram">YN</span>
              <div className="resume-preview-intro">
                <SelectableLine id="name" selectedLine={selectedLine} onSelect={setSelectedLine} className="preview-name">Your Name</SelectableLine>
                <SelectableLine id="contact" selectedLine={selectedLine} onSelect={setSelectedLine} className="preview-contact">you@email.com · City, Country</SelectableLine>
              </div>
            </div>
            <div className="resume-preview-section preview-education">
              <b>EDUCATION</b>
              <SelectableLine id="education" selectedLine={selectedLine} onSelect={setSelectedLine}>B.Tech. Computer Science · University</SelectableLine>
              <SelectableLine id="education-dates" selectedLine={selectedLine} onSelect={setSelectedLine} className="preview-muted">2022 — 2026</SelectableLine>
            </div>
            <div className="resume-preview-section preview-experience">
              <b>EXPERIENCE</b>
              <SelectableLine id="role" selectedLine={selectedLine} onSelect={setSelectedLine}>Software Engineer · Company</SelectableLine>
              <SelectableLine id="experience-date" selectedLine={selectedLine} onSelect={setSelectedLine} className="preview-muted">Jun 2024 — Present</SelectableLine>
              <SelectableLine id="bullet-one" selectedLine={selectedLine} onSelect={setSelectedLine} className="preview-bullet">Improved product speed by 40% through caching.</SelectableLine>
              <SelectableLine id="bullet-two" selectedLine={selectedLine} onSelect={setSelectedLine} className="preview-bullet">Built features used by thousands of customers.</SelectableLine>
            </div>
            <div className="resume-preview-section preview-skills">
              <b>SKILLS</b>
              <SelectableLine id="skills" selectedLine={selectedLine} onSelect={setSelectedLine}>React · TypeScript · Python · PostgreSQL</SelectableLine>
            </div>
          </div>
          <div className="resume-float-chip ats-chip" aria-hidden="true"><span>✓</span> ATS ready</div>
          <div className="resume-float-chip saved-chip" aria-hidden="true"><span className="saved-dot" /> Changes saved</div>
        </div>
      </section>
      <footer className="landing-footer">A clearer way to tell your career story.</footer>
    </main>
  );
}
