import { PrismaClient } from "@canary/db";
import { redirect } from "next/navigation";
import QuickScanForm from "../components/QuickScanForm";
import { getAuthenticatedUser } from "../../lib/auth";

const prisma = new PrismaClient();

type ProjectRow = {
  id: string;
  name: string;
  _count: {
    scans: number;
  };
};

type ScanRow = {
  id: string;
  url: string;
  status: string;
  createdAt: Date;
  _count: {
    violations: number;
  };
};

type ImprovementRow = {
  url: string;
  hostname: string;
  first: number;
  latest: number;
  delta: number;
};

function statusKey(status: string): string {
  return status.toLowerCase();
}

function parseHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function shortLabel(input: string, length = 28): string {
  if (input.length <= length) {
    return input;
  }

  return `${input.slice(0, length - 1)}...`;
}

export default async function DashboardPage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/signin");
  }

  const [projectsRaw, scansRaw] = await Promise.all([
    prisma.project.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            scans: true
          }
        }
      }
    }),
    prisma.scan.findMany({
      where: {
        project: {
          userId: user.id
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 60,
      include: {
        _count: {
          select: {
            violations: true
          }
        }
      }
    })
  ]);

  const projects = projectsRaw as ProjectRow[];
  const scans = scansRaw as ScanRow[];
  const recentScans = scans.slice(0, 12);
  const completedScans = scans.filter((scan) => statusKey(scan.status) === "complete");
  const recentCompleted = completedScans.slice(0, 8);

  const totalProjects = projects.length;
  const totalScans = scans.length;
  const totalViolations = scans.reduce((sum, scan) => sum + scan._count.violations, 0);
  const averageViolations = totalScans === 0 ? 0 : Math.round(totalViolations / totalScans);

  const statusCounts = scans.reduce<Record<string, number>>(
    (accumulator, scan) => {
      const normalizedStatus = statusKey(scan.status);
      accumulator[normalizedStatus] = (accumulator[normalizedStatus] ?? 0) + 1;
      return accumulator;
    },
    {
      queued: 0,
      running: 0,
      complete: 0,
      failed: 0
    }
  );

  const scanTrend = scans
    .slice(0, 7)
    .reverse()
    .map((scan) => ({
      id: scan.id,
      violations: scan._count.violations,
      dateLabel: scan.createdAt.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
      })
    }));

  const maxTrendValue = scanTrend.reduce((maxValue, point) => Math.max(maxValue, point.violations), 0);

  const bestScan = completedScans.reduce<ScanRow | null>((best, current) => {
    if (!best) {
      return current;
    }

    return current._count.violations < best._count.violations ? current : best;
  }, null);

  const worstScan = completedScans.reduce<ScanRow | null>((worst, current) => {
    if (!worst) {
      return current;
    }

    return current._count.violations > worst._count.violations ? current : worst;
  }, null);

  const groupedByUrl = new Map<string, ScanRow[]>();
  [...completedScans]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .forEach((scan) => {
      const bucket = groupedByUrl.get(scan.url) ?? [];
      bucket.push(scan);
      groupedByUrl.set(scan.url, bucket);
    });

  const improvements: ImprovementRow[] = Array.from(groupedByUrl.entries())
    .map(([url, history]) => {
      if (history.length < 2) {
        return null;
      }

      const first = history[0]._count.violations;
      const latest = history[history.length - 1]._count.violations;
      return {
        url,
        hostname: parseHostname(url),
        first,
        latest,
        delta: first - latest
      };
    })
    .filter((row): row is ImprovementRow => row !== null)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const improvedSites = improvements.filter((site) => site.delta > 0).length;
  const topImprovement = improvements.find((site) => site.delta > 0) ?? null;

  return (
    <main className="page-wrap dashboard-wrap">
      <div className="app-shell">
        <aside className="panel app-sidebar">
          <div className="sidebar-brand-wrap">
            <div className="brand sidebar-brand">
              <span className="brand-mark" />
              <span>Canary Console</span>
            </div>
            <p className="muted sidebar-user">{user.email}</p>
          </div>

          <div className="sidebar-section">
            <p className="eyebrow">Navigation</p>
            <nav className="sidebar-nav" aria-label="Dashboard navigation">
              <a className="sidebar-link active" href="/dashboard">
                <span className="sidebar-link-main">
                  <span className="nav-icon nav-icon-dashboard" aria-hidden />
                  <span>Dashboard</span>
                </span>
              </a>
              <a className="sidebar-link" href="/scan">
                <span className="sidebar-link-main">
                  <span className="nav-icon nav-icon-scan" aria-hidden />
                  <span>New Scan</span>
                </span>
              </a>
            </nav>
          </div>

          <div className="sidebar-section sidebar-past">
            <p className="eyebrow">Past Data</p>
            <ul className="sidebar-history">
              {recentCompleted.length === 0 ? <li className="muted">No completed scans yet.</li> : null}
              {recentCompleted.map((scan) => {
                const hostname = parseHostname(scan.url);
                const initial = hostname.slice(0, 1).toUpperCase();
                const dateLabel = scan.createdAt.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric"
                });
                return (
                  <li key={scan.id} className="sidebar-history-item">
                    <a href={`/scan/${scan.id}`} className="sidebar-history-link">
                      <span className="history-icon" aria-hidden>
                        {initial}
                      </span>
                      <span className="history-copy">
                        <span className="history-host">{shortLabel(hostname, 18)}</span>
                        <span className="history-time">{dateLabel}</span>
                      </span>
                      <span className="history-chevron" aria-hidden>
                        &rsaquo;
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="sidebar-section sidebar-meta">
            <div className="sidebar-stat">
              <span className="muted">Historical Scans</span>
              <strong>{totalScans}</strong>
            </div>
            <div className="sidebar-stat">
              <span className="muted">Sites Improved</span>
              <strong>{improvedSites}</strong>
            </div>
            <a className="btn btn-soft sidebar-signout" href="/api/auth/signout?callbackUrl=/signin">
              Sign out
            </a>
          </div>
        </aside>

        <section className="dashboard-main">
          <section className="panel hero-panel dashboard-hero">
            <div className="hero-grid">
              <div>
                <p className="eyebrow">Dashboard</p>
                <h1 className="hero-title">Accessibility command center</h1>
                <p className="hero-subtitle">
                  Compare historical runs, identify best and worst outcomes, and monitor trend direction across
                  your latest scans.
                </p>
              </div>
              <div className="quick-scan-shell">
                <h2 className="panel-title">Quick Scan</h2>
                <p className="muted">Paste a URL to run an instant scan.</p>
                <QuickScanForm />
              </div>
            </div>
          </section>

          <section className="stats-grid">
            <article className="panel stat-card">
              <p className="muted">Projects</p>
              <p className="stat-value">{totalProjects}</p>
              <p className="stat-foot">Active workspaces tracked</p>
            </article>
            <article className="panel stat-card">
              <p className="muted">Historical Scans</p>
              <p className="stat-value">{totalScans}</p>
              <p className="stat-foot">Total scanned runs</p>
            </article>
            <article className="panel stat-card">
              <p className="muted">Sites Improved</p>
              <p className="stat-value">{improvedSites}</p>
              <p className="stat-foot">URLs with fewer current violations</p>
            </article>
            <article className="panel stat-card">
              <p className="muted">Avg Violations</p>
              <p className="stat-value">{averageViolations}</p>
              <p className="stat-foot">Mean issues per scan</p>
            </article>
          </section>

          <section className="split-grid">
            <article className="panel list-panel">
              <h2 className="panel-title">Best Website Run</h2>
              {bestScan ? (
                <>
                  <a href={`/scan/${bestScan.id}`} className="link-title">
                    {parseHostname(bestScan.url)}
                  </a>
                  <p className="stat-value">{bestScan._count.violations}</p>
                  <p className="muted">Lowest violation count</p>
                </>
              ) : (
                <p className="muted">No completed scans yet.</p>
              )}
            </article>

            <article className="panel list-panel">
              <h2 className="panel-title">Worst Website Run</h2>
              {worstScan ? (
                <>
                  <a href={`/scan/${worstScan.id}`} className="link-title">
                    {parseHostname(worstScan.url)}
                  </a>
                  <p className="stat-value">{worstScan._count.violations}</p>
                  <p className="muted">Highest violation count</p>
                </>
              ) : (
                <p className="muted">No completed scans yet.</p>
              )}
            </article>
          </section>

          <section className="chart-grid">
            <article className="panel">
              <div className="chart-head">
                <h2 className="panel-title">Status Distribution</h2>
                <span className="muted">Across all scans</span>
              </div>
              <div className="status-chart">
                {(Object.entries(statusCounts) as Array<[string, number]>).map(([status, count]) => {
                  const width = totalScans === 0 ? 0 : Math.round((count / totalScans) * 100);
                  return (
                    <div key={status} className="status-bar-row">
                      <div className="status-bar-label">
                        <span className={`pill pill-${status}`}>{status}</span>
                        <span className="muted">{count}</span>
                      </div>
                      <div className="status-bar-track" role="img" aria-label={`${status} ${width} percent`}>
                        <div className={`status-bar-fill status-fill-${status}`} style={{ width: `${width}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>

            <article className="panel">
              <div className="chart-head">
                <h2 className="panel-title">Violation Trend</h2>
                <span className="muted">Latest 7 scans</span>
              </div>
              {scanTrend.length === 0 ? (
                <p className="muted">No scan data available yet.</p>
              ) : (
                <div className="trend-chart" role="img" aria-label="Violations across recent scans">
                  {scanTrend.map((point) => {
                    const barHeight =
                      maxTrendValue === 0 ? 8 : Math.max(8, (point.violations / maxTrendValue) * 100);
                    return (
                      <div key={point.id} className="trend-col">
                        <span className="trend-value">{point.violations}</span>
                        <div className="trend-bar-shell">
                          <div className="trend-bar" style={{ height: `${barHeight}%` }} />
                        </div>
                        <span className="trend-label">{point.dateLabel}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          </section>

          <section className="split-grid">
            <article className="panel list-panel">
              <h2 className="panel-title">Improvement by Site</h2>
              {improvements.length === 0 ? <p className="muted">Not enough repeated scans per URL yet.</p> : null}
              <ul className="plain-list">
                {improvements.slice(0, 6).map((row) => (
                  <li key={row.url} className="list-card">
                    <strong>{row.hostname}</strong>
                    <span className="muted">
                      {row.first} to {row.latest} violations ({row.delta > 0 ? "improved" : "regressed"})
                    </span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="panel list-panel">
              <h2 className="panel-title">Recent Scan Activity</h2>
              {recentScans.length === 0 ? <p className="muted">No scans queued yet.</p> : null}
              <ul className="plain-list">
                {recentScans.map((scan) => (
                  <li key={scan.id} className="list-card">
                    <a href={`/scan/${scan.id}`} className="link-title">
                      {shortLabel(scan.url)}
                    </a>
                    <div className="status-row">
                      <span className={`pill pill-${statusKey(scan.status)}`}>{statusKey(scan.status)}</span>
                      <span className="muted">violations: {scan._count.violations}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          </section>

          {topImprovement ? (
            <section className="panel">
              <p className="eyebrow">Top Improvement</p>
              <h2 className="panel-title">{topImprovement.hostname}</h2>
              <p className="muted">
                Reduced from {topImprovement.first} to {topImprovement.latest} violations across repeat scans.
              </p>
            </section>
          ) : null}
        </section>
      </div>
    </main>
  );
}
