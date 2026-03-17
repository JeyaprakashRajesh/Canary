import { PrismaClient } from "@canary/db";

const prisma = new PrismaClient();

const WCAG_CRITERION_BY_RULE: Record<string, string> = {
  "aria-label": "4.1.2 Name, Role, Value",
  "aria-labelledby": "4.1.2 Name, Role, Value",
  label: "3.3.2 Labels or Instructions",
  "image-alt": "1.1.1 Non-text Content",
  "color-contrast": "1.4.3 Contrast (Minimum)",
  "color-contrast-enhanced": "1.4.6 Contrast (Enhanced)"
};

function getWcagCriterion(ruleId: string): string {
  return WCAG_CRITERION_BY_RULE[ruleId] ?? "Unknown criterion";
}

type ReportPageProps = {
  params: {
    id: string;
  };
};

export default async function ReportPage({ params }: ReportPageProps) {
  const scan = await prisma.scan.findUnique({
    where: {
      id: params.id
    },
    include: {
      violations: {
        include: {
          fix: true,
          contrastResult: true
        }
      }
    }
  });

  if (!scan) {
    return (
      <main className="page-wrap">
        <section className="panel">
          <h1 className="hero-title">Report not found</h1>
          <p className="muted">The scan ID does not exist.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="page-wrap">
      <section className="panel">
        <p className="eyebrow">Shareable Report</p>
        <h1 className="hero-title">Accessibility report for {scan.url}</h1>
        <div className="export-row">
          <a className="btn btn-soft" href={`/api/scans/${scan.id}/export?format=csv`}>
            Export CSV
          </a>
          <a className="btn btn-soft" href={`/api/scans/${scan.id}/export?format=pdf`}>
            Export PDF
          </a>
        </div>
      </section>

      <section className="stack-lg">
        {scan.violations.map((violation) => (
          <article key={violation.id} className="panel">
            <div className="issue-head">
              <h2>{violation.type}</h2>
              <div className="status-row">
                <span className="pill">{violation.wcagLevel}</span>
                <span className="pill">{violation.impact}</span>
              </div>
            </div>
            <p className="muted">Selector: {violation.selector}</p>
            <p className="muted">WCAG: {getWcagCriterion(violation.type)}</p>
            {violation.contrastResult ? (
              <div className="contrast-box">
                <span className="pill">
                  Ratio {violation.contrastResult.ratio.toFixed(2)} / {violation.contrastResult.required.toFixed(2)}
                </span>
                <div className="swatch-item">
                  <span className="swatch" style={{ backgroundColor: violation.contrastResult.fg }} />
                  <span>{violation.contrastResult.fg}</span>
                </div>
                <div className="swatch-item">
                  <span className="swatch" style={{ backgroundColor: violation.contrastResult.bg }} />
                  <span>{violation.contrastResult.bg}</span>
                </div>
              </div>
            ) : null}
            <details className="fix-panel" open>
              <summary>Fix details</summary>
              {violation.fix ? (
                <div className="diff-grid">
                  <div>
                    <h3>Before</h3>
                    <pre>{violation.fix.codeBefore}</pre>
                  </div>
                  <div>
                    <h3>After</h3>
                    <pre>{violation.fix.codeAfter}</pre>
                  </div>
                  <p className="muted">{violation.fix.description}</p>
                </div>
              ) : (
                <p className="muted">No generated fix yet.</p>
              )}
            </details>
          </article>
        ))}
      </section>
    </main>
  );
}
