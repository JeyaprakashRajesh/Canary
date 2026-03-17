export default function SampleReportPage() {
  const sampleIssues = [
    {
      id: "1",
      type: "image-alt",
      level: "A",
      selector: "img.hero",
      impact: "moderate",
      before: "<img src=\"hero.jpg\">",
      after: "<img src=\"hero.jpg\" alt=\"\">",
      fix: "Add decorative alt text for non-informative imagery."
    },
    {
      id: "2",
      type: "color-contrast",
      level: "AA",
      selector: ".cta",
      impact: "serious",
      before: "<button class=\"cta\" style=\"color:#8a8a8a\">Buy</button>",
      after: "<button class=\"cta\" style=\"color:#3a3a3a\">Buy</button>",
      fix: "Increase text contrast to meet 4.5:1 minimum ratio."
    }
  ];

  return (
    <main className="page-wrap">
      <section className="panel">
        <p className="eyebrow">Public Demo</p>
        <h1 className="hero-title">Sample Accessibility Report</h1>
        <p className="muted">This page is a shareable demo artifact for launch previews and stakeholder walkthroughs.</p>
      </section>

      <section className="stack-lg">
        {sampleIssues.map((issue) => (
          <article key={issue.id} className="panel">
            <div className="issue-head">
              <h2>{issue.type}</h2>
              <div className="status-row">
                <span className="pill">{issue.level}</span>
                <span className="pill">{issue.impact}</span>
              </div>
            </div>
            <p className="muted">Selector: {issue.selector}</p>
            <p className="muted">Fix: {issue.fix}</p>
            <div className="diff-grid">
              <div>
                <h3>Before</h3>
                <pre>{issue.before}</pre>
              </div>
              <div>
                <h3>After</h3>
                <pre>{issue.after}</pre>
              </div>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
