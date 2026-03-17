export default function HomePage() {
  return (
    <main className="page-wrap">
      <section className="panel hero-panel">
        <p className="eyebrow">Automated WCAG Auditing</p>
        <h1 className="hero-title">Paste a URL. Get a full accessibility report in minutes.</h1>
        <p className="hero-subtitle">
          Canary scans your page, maps issues to WCAG criteria, and gives fixes with before/after diffs,
          contrast checks, and export-ready reports.
        </p>
        <div className="hero-actions">
          <a className="btn btn-strong" href="/scan">
            Start a Scan
          </a>
          <a className="btn btn-soft" href="/dashboard">
            Open Dashboard
          </a>
          <a className="btn btn-soft" href="/sample-report">
            View Sample Report
          </a>
        </div>
      </section>

      <section className="split-grid">
        <article className="panel info-panel">
          <h2 className="panel-title">Readable Reports</h2>
          <p className="muted">
            Grouped issue cards, WCAG mapping, and suggested fixes are organized for faster triage by design,
            engineering, and QA teams.
          </p>
        </article>
        <article className="panel info-panel">
          <h2 className="panel-title">Live Scan Pipeline</h2>
          <p className="muted">
            Queue scans instantly and track queued, running, complete, and failed states in one structured
            dashboard layout.
          </p>
        </article>
      </section>
    </main>
  );
}
