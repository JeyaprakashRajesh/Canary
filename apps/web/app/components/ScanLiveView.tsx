"use client";

import { useEffect, useMemo, useState } from "react";

type ScanStatus = "queued" | "running" | "complete" | "failed";

type ScanPayload = {
  id: string;
  url: string;
  status: ScanStatus;
  violations: Array<{
    id: string;
    type: string;
    wcagLevel: "A" | "AA" | "AAA";
    selector: string;
    impact: string;
    fix: {
      codeBefore: string;
      codeAfter: string;
      description: string;
    } | null;
    contrastResult: {
      ratio: number;
      required: number;
      fg: string;
      bg: string;
    } | null;
  }>;
};

type ScanLiveViewProps = {
  scanId: string;
};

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

function getImpactKey(impact: string | null | undefined): string {
  return (impact ?? "unknown").toLowerCase();
}

function shortLabel(input: string, length = 40): string {
  if (input.length <= length) {
    return input;
  }

  return `${input.slice(0, length - 1)}...`;
}

export default function ScanLiveView({ scanId }: ScanLiveViewProps) {
  const [scan, setScan] = useState<ScanPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedContrastViolationId, setSelectedContrastViolationId] = useState<string | null>(null);
  const [selectedViolationId, setSelectedViolationId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function poll() {
      try {
        const response = await fetch(`/api/scans/${scanId}`, {
          cache: "no-store"
        });

        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error ?? "Failed to load scan");
        }

        const payload = (await response.json()) as { scan: ScanPayload };
        if (!active) {
          return;
        }

        setScan(payload.scan);
        setError(null);

        if (payload.scan.status !== "complete" && payload.scan.status !== "failed") {
          timer = setTimeout(poll, 2000);
        }
      } catch (pollError) {
        if (!active) {
          return;
        }
        setError(pollError instanceof Error ? pollError.message : "Failed to load scan");
        timer = setTimeout(poll, 2000);
      }
    }

    void poll();

    return () => {
      active = false;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [scanId]);

  const summary = useMemo(() => {
    const empty = { A: 0, AA: 0, AAA: 0 };
    if (!scan) {
      return empty;
    }

    return scan.violations.reduce(
      (acc, violation) => {
        acc[violation.wcagLevel] += 1;
        return acc;
      },
      { ...empty }
    );
  }, [scan]);

  const contrastItems = useMemo(() => {
    if (!scan) {
      return [] as ScanPayload["violations"];
    }

    return scan.violations.filter((violation) => violation.contrastResult);
  }, [scan]);

  const impactSummary = useMemo(() => {
    const empty: Record<string, number> = {
      critical: 0,
      serious: 0,
      moderate: 0,
      minor: 0,
      unknown: 0
    };

    if (!scan) {
      return empty;
    }

    return scan.violations.reduce((acc, violation) => {
      const key = getImpactKey(violation.impact);
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, empty);
  }, [scan]);

  const sortedContrastItems = useMemo(() => {
    return [...contrastItems].sort((a, b) => {
      const ratioA = a.contrastResult?.ratio ?? Number.POSITIVE_INFINITY;
      const requiredA = a.contrastResult?.required ?? 1;
      const ratioB = b.contrastResult?.ratio ?? Number.POSITIVE_INFINITY;
      const requiredB = b.contrastResult?.required ?? 1;
      return ratioA / requiredA - ratioB / requiredB;
    });
  }, [contrastItems]);

  const topRules = useMemo(() => {
    if (!scan) {
      return [] as Array<{ rule: string; count: number }>;
    }

    const counts = new Map<string, number>();
    scan.violations.forEach((violation) => {
      counts.set(violation.type, (counts.get(violation.type) ?? 0) + 1);
    });

    return Array.from(counts.entries())
      .map(([rule, count]) => ({ rule, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [scan]);

  const totalViolations = scan?.violations.length ?? 0;
  const fixReadyCount = scan?.violations.filter((violation) => violation.fix).length ?? 0;
  const contrastFailCount =
    contrastItems.filter((violation) => {
      const ratio = violation.contrastResult?.ratio ?? 0;
      const required = violation.contrastResult?.required ?? 0;
      return ratio < required;
    }).length ?? 0;
  const avgContrastRatio =
    contrastItems.length === 0
      ? 0
      : contrastItems.reduce((sum, violation) => sum + (violation.contrastResult?.ratio ?? 0), 0) /
        contrastItems.length;

  const selectedContrastViolation = useMemo(() => {
    if (!selectedContrastViolationId) {
      return null;
    }

    return sortedContrastItems.find((violation) => violation.id === selectedContrastViolationId) ?? null;
  }, [selectedContrastViolationId, sortedContrastItems]);

  const selectedViolation = useMemo(() => {
    if (!selectedViolationId || !scan) {
      return null;
    }

    return scan.violations.find((violation) => violation.id === selectedViolationId) ?? null;
  }, [selectedViolationId, scan]);

  useEffect(() => {
    if (sortedContrastItems.length === 0) {
      setSelectedContrastViolationId(null);
      return;
    }

    setSelectedContrastViolationId((current) =>
      current && sortedContrastItems.some((violation) => violation.id === current) ? current : sortedContrastItems[0].id
    );
  }, [sortedContrastItems]);

  useEffect(() => {
    if (!scan || scan.violations.length === 0) {
      setSelectedViolationId(null);
      return;
    }

    setSelectedViolationId((current) =>
      current && scan.violations.some((violation) => violation.id === current) ? current : scan.violations[0].id
    );
  }, [scan]);

  if (!scan && !error) {
    return <p className="muted">Loading scan details...</p>;
  }

  if (error && !scan) {
    return <p className="error-text">{error}</p>;
  }

  return (
    <div className="stack-lg">
      <section className="panel live-hero">
        <div className="live-hero-head">
          <div>
            <a className="btn btn-soft live-back-btn" href="/dashboard">
              <span className="back-icon" aria-hidden>
                &lt;
              </span>
              Back to Dashboard
            </a>
            <p className="eyebrow">Scan Monitor</p>
            <h1 className="panel-title">Live Scan Results</h1>
            <p className="muted">{scan?.url}</p>
          </div>
          <div className="status-row">
            <span className={`pill pill-${scan?.status}`}>Status: {scan?.status}</span>
            <span className="pill">Violations: {totalViolations}</span>
          </div>
        </div>

        <div className="export-row">
          <a className="btn btn-soft" href={`/api/scans/${scanId}/export?format=csv`}>
            Export CSV
          </a>
          <a className="btn btn-soft" href={`/api/scans/${scanId}/export?format=pdf`}>
            Export PDF
          </a>
        </div>
      </section>

      <section className="live-kpi-grid">
        <article className="panel kpi-card">
          <p className="muted">Total Violations</p>
          <p className="stat-value">{totalViolations}</p>
          <p className="stat-foot">Detected in this run</p>
        </article>
        <article className="panel kpi-card">
          <p className="muted">Fixes Generated</p>
          <p className="stat-value">{fixReadyCount}</p>
          <p className="stat-foot">Auto-fix suggestions ready</p>
        </article>
        <article className="panel kpi-card">
          <p className="muted">Contrast Fails</p>
          <p className="stat-value">{contrastFailCount}</p>
          <p className="stat-foot">Ratio lower than requirement</p>
        </article>
        <article className="panel kpi-card">
          <p className="muted">Avg Contrast Ratio</p>
          <p className="stat-value">{contrastItems.length === 0 ? "-" : avgContrastRatio.toFixed(2)}</p>
          <p className="stat-foot">Across measured contrast checks</p>
        </article>
      </section>

      <section className="live-chart-grid">
        <article className="panel">
          <div className="chart-head">
            <h2 className="panel-title">WCAG Level Distribution</h2>
            <span className="muted">A, AA, AAA</span>
          </div>
          <div className="status-chart">
            {(Object.entries(summary) as Array<["A" | "AA" | "AAA", number]>).map(([level, count]) => {
              const width = totalViolations === 0 ? 0 : Math.round((count / totalViolations) * 100);
              return (
                <div key={level} className="status-bar-row">
                  <div className="status-bar-label">
                    <span className="pill">{level}</span>
                    <span className="muted">{count}</span>
                  </div>
                  <div className="status-bar-track" role="img" aria-label={`${level} ${width} percent`}>
                    <div className="status-bar-fill status-fill-complete" style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="panel">
          <div className="chart-head">
            <h2 className="panel-title">Impact Breakdown</h2>
            <span className="muted">By severity</span>
          </div>
          <div className="status-chart">
            {(Object.entries(impactSummary) as Array<[string, number]>).map(([impact, count]) => {
              const width = totalViolations === 0 ? 0 : Math.round((count / totalViolations) * 100);
              const impactClass = `impact-fill-${impact}`;
              return (
                <div key={impact} className="status-bar-row">
                  <div className="status-bar-label">
                    <span className="pill">{impact}</span>
                    <span className="muted">{count}</span>
                  </div>
                  <div className="status-bar-track" role="img" aria-label={`${impact} ${width} percent`}>
                    <div className={`status-bar-fill ${impactClass}`} style={{ width: `${width}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="chart-head">
          <h2 className="panel-title">Top Rule Triggers</h2>
          <span className="muted">Most frequent issues</span>
        </div>
        {topRules.length === 0 ? (
          <p className="muted">No rule triggers available yet.</p>
        ) : (
          <ul className="plain-list">
            {topRules.map((item) => (
              <li key={item.rule} className="list-card top-rule-row">
                <strong>{item.rule}</strong>
                <span className="pill">{item.count}</span>
                <span className="muted">{getWcagCriterion(item.rule)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <div className="chart-head">
          <h2 className="panel-title">Color Contrast Checker</h2>
          <span className="muted">Worst readability first</span>
        </div>
        {sortedContrastItems.length === 0 ? (
          <p className="muted">No contrast measurements available for this scan yet.</p>
        ) : (
          <div className="contrast-table-wrap">
            <table className="live-data-table contrast-table">
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Text</th>
                  <th>Background</th>
                  <th>Ratio</th>
                  <th>Required</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sortedContrastItems.map((violation) => {
                  const ratio = violation.contrastResult?.ratio ?? 0;
                  const required = violation.contrastResult?.required ?? 0;
                  const passes = ratio >= required;
                  const isSelected = violation.id === selectedContrastViolationId;

                  return (
                    <tr
                      key={`${violation.id}-contrast`}
                      className={isSelected ? "table-row-selected" : ""}
                      onClick={() => setSelectedContrastViolationId(violation.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedContrastViolationId(violation.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={`Open contrast details for ${violation.type}`}
                    >
                      <td>
                        <div className="table-main-cell">
                          <strong>{violation.type}</strong>
                          <span className="muted">{getWcagCriterion(violation.type)}</span>
                        </div>
                      </td>
                      <td>
                        <span className="swatch-item">
                          <span className="swatch" style={{ backgroundColor: violation.contrastResult?.fg }} />
                          <span>{violation.contrastResult?.fg}</span>
                        </span>
                      </td>
                      <td>
                        <span className="swatch-item">
                          <span className="swatch" style={{ backgroundColor: violation.contrastResult?.bg }} />
                          <span>{violation.contrastResult?.bg}</span>
                        </span>
                      </td>
                      <td>{ratio.toFixed(2)}</td>
                      <td>{required.toFixed(2)}</td>
                      <td>
                        <span className={`pill ${passes ? "pill-complete" : "pill-failed"}`}>
                          {passes ? "pass" : "fail"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {selectedContrastViolation?.contrastResult ? (
          <article className="detail-card">
            <div className="detail-card-head">
              <h3>{selectedContrastViolation.type}</h3>
              <span
                className={`pill ${
                  selectedContrastViolation.contrastResult.ratio >= selectedContrastViolation.contrastResult.required
                    ? "pill-complete"
                    : "pill-failed"
                }`}
              >
                {selectedContrastViolation.contrastResult.ratio >= selectedContrastViolation.contrastResult.required
                  ? "Pass"
                  : "Fail"}
              </span>
            </div>
            <p className="muted">WCAG: {getWcagCriterion(selectedContrastViolation.type)}</p>
            <div className="detail-grid">
              <div className="detail-item">
                <span className="muted">Text Color</span>
                <span className="swatch-item">
                  <span className="swatch" style={{ backgroundColor: selectedContrastViolation.contrastResult.fg }} />
                  <strong>{selectedContrastViolation.contrastResult.fg}</strong>
                </span>
              </div>
              <div className="detail-item">
                <span className="muted">Background Color</span>
                <span className="swatch-item">
                  <span className="swatch" style={{ backgroundColor: selectedContrastViolation.contrastResult.bg }} />
                  <strong>{selectedContrastViolation.contrastResult.bg}</strong>
                </span>
              </div>
              <div className="detail-item">
                <span className="muted">Measured Ratio</span>
                <strong>{selectedContrastViolation.contrastResult.ratio.toFixed(2)}</strong>
              </div>
              <div className="detail-item">
                <span className="muted">Required Ratio</span>
                <strong>{selectedContrastViolation.contrastResult.required.toFixed(2)}</strong>
              </div>
            </div>
          </article>
        ) : null}
      </section>

      <section className="panel">
        <div className="chart-head">
          <h2 className="panel-title">Violation Details</h2>
          <span className="muted">Compact table view</span>
        </div>
        {scan && scan.violations.length > 0 ? (
          <div className="live-table-wrap">
            <table className="live-data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Rule</th>
                  <th>WCAG</th>
                  <th>Impact</th>
                  <th>Selector</th>
                  <th>Contrast</th>
                  <th>Fix</th>
                </tr>
              </thead>
              <tbody>
                {scan.violations.map((violation, index) => {
                  const impactKey = getImpactKey(violation.impact);
                  const hasContrast = Boolean(violation.contrastResult);
                  const hasFix = Boolean(violation.fix);
                  const isSelected = violation.id === selectedViolationId;

                  return (
                    <tr
                      key={violation.id}
                      className={isSelected ? "table-row-selected" : ""}
                      onClick={() => setSelectedViolationId(violation.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedViolationId(violation.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={`Open details for violation ${violation.type}`}
                    >
                      <td>{index + 1}</td>
                      <td>
                        <div className="table-main-cell">
                          <strong>{violation.type}</strong>
                          <span className="muted">{getWcagCriterion(violation.type)}</span>
                        </div>
                      </td>
                      <td>{violation.wcagLevel}</td>
                      <td>
                        <span className={`pill pill-impact-${impactKey}`}>{impactKey}</span>
                      </td>
                      <td title={violation.selector}>{shortLabel(violation.selector, 44)}</td>
                      <td>
                        {hasContrast ? (
                          <span className="pill">
                            {violation.contrastResult?.ratio.toFixed(2)} / {violation.contrastResult?.required.toFixed(2)}
                          </span>
                        ) : (
                          <span className="muted">-</span>
                        )}
                      </td>
                      <td>
                        <span className={`pill ${hasFix ? "pill-complete" : "pill-queued"}`}>
                          {hasFix ? "available" : "pending"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No violations found.</p>
        )}

        {selectedViolation ? (
          <article className="detail-card">
            <div className="detail-card-head">
              <h3>{selectedViolation.type}</h3>
              <div className="status-row">
                <span className="pill">{selectedViolation.wcagLevel}</span>
                <span className={`pill pill-impact-${getImpactKey(selectedViolation.impact)}`}>
                  {getImpactKey(selectedViolation.impact)}
                </span>
              </div>
            </div>
            <div className="detail-grid">
              <div className="detail-item detail-span-2">
                <span className="muted">Selector</span>
                <strong>{selectedViolation.selector}</strong>
              </div>
              <div className="detail-item detail-span-2">
                <span className="muted">WCAG Criterion</span>
                <strong>{getWcagCriterion(selectedViolation.type)}</strong>
              </div>
              <div className="detail-item">
                <span className="muted">Fix Status</span>
                <strong>{selectedViolation.fix ? "Available" : "Pending"}</strong>
              </div>
              <div className="detail-item">
                <span className="muted">Contrast Data</span>
                <strong>
                  {selectedViolation.contrastResult
                    ? `${selectedViolation.contrastResult.ratio.toFixed(2)} / ${selectedViolation.contrastResult.required.toFixed(2)}`
                    : "Not available"}
                </strong>
              </div>
            </div>

            {selectedViolation.fix ? (
              <div className="detail-fix-grid">
                <div>
                  <h4>Before</h4>
                  <pre>{selectedViolation.fix.codeBefore}</pre>
                </div>
                <div>
                  <h4>After</h4>
                  <pre>{selectedViolation.fix.codeAfter}</pre>
                </div>
                <p className="muted detail-span-2">{selectedViolation.fix.description}</p>
              </div>
            ) : (
              <p className="muted">No generated fix yet for this violation.</p>
            )}
          </article>
        ) : null}
      </section>

      {scan && scan.violations.length === 0 ? <p className="muted">No violations found.</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
    </div>
  );
}
