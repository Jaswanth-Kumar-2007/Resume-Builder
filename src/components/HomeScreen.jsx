export default function HomeScreen({ onLogin, onSignup }) {
  return (
    <main className="landing">
      <header className="landing-nav">
        <div className="auth-brand"><span className="logo">R</span><span>Resume Builder</span></div>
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

        <div className="landing-visual" aria-hidden="true">
          <div className="landing-glow" />
          <div className="resume-preview">
            <div className="resume-preview-heading">
              <span className="resume-preview-monogram">PH</span>
              <div className="resume-preview-intro">
                <span className="preview-line preview-name" />
                <span className="preview-line preview-contact" />
              </div>
            </div>
            <div className="resume-preview-section preview-education">
              <b>EDUCATION</b>
              <span className="preview-line preview-wide" />
              <span className="preview-line preview-medium" />
            </div>
            <div className="resume-preview-section preview-experience">
              <b>EXPERIENCE</b>
              <span className="preview-line preview-wide" />
              <span className="preview-line preview-medium" />
              <span className="preview-bullet"><i /><span className="preview-line preview-wide" /></span>
              <span className="preview-bullet"><i /><span className="preview-line preview-short" /></span>
            </div>
            <div className="resume-preview-section preview-skills">
              <b>SKILLS</b>
              <span className="preview-line preview-wide" />
              <span className="preview-line preview-medium" />
            </div>
          </div>
          <div className="resume-float-chip ats-chip"><span>✓</span> ATS ready</div>
          <div className="resume-float-chip saved-chip"><span className="saved-dot" /> Changes saved</div>
        </div>
      </section>
      <footer className="landing-footer">A clearer way to tell your career story.</footer>
    </main>
  );
}
