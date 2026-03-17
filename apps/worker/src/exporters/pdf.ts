import { PrismaClient } from "@canary/db";
import puppeteer from "puppeteer";

const prisma = new PrismaClient();
export type PdfScanInput = {
  url: string;
  status: string;
  violations: Array<{
    wcagLevel: string;
    type: string;
    impact: string;
    selector: string;
    contrastResult?: {
      ratio: number;
      required: number;
      fg: string;
      bg: string;
    } | null;
    fix?: {
      codeBefore: string;
      codeAfter: string;
      description: string;
    } | null;
  }>;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildPdfTemplate(scan: PdfScanInput): string {
  const violationCards = scan.violations
    .map((violation, index) => {
      const contrast = violation.contrastResult
        ? `<div class="contrast-row">
            <div class="swatch-group">
              <span class="swatch" style="background:${escapeHtml(violation.contrastResult.fg)}"></span>
              <span>FG ${escapeHtml(violation.contrastResult.fg)}</span>
            </div>
            <div class="swatch-group">
              <span class="swatch" style="background:${escapeHtml(violation.contrastResult.bg)}"></span>
              <span>BG ${escapeHtml(violation.contrastResult.bg)}</span>
            </div>
            <div class="ratio-badge">
              ${violation.contrastResult.ratio.toFixed(2)} / ${violation.contrastResult.required.toFixed(2)}
            </div>
          </div>`
        : "";

      const diff = violation.fix
        ? `<div class="diff-grid">
            <div>
              <h4>Before</h4>
              <pre>${escapeHtml(violation.fix.codeBefore)}</pre>
            </div>
            <div>
              <h4>After</h4>
              <pre>${escapeHtml(violation.fix.codeAfter)}</pre>
            </div>
          </div>
          <p class="fix-description">${escapeHtml(violation.fix.description)}</p>`
        : "<p class=\"fix-description\">No automated fix generated yet.</p>";

      return `<article class="card">
        <div class="card-header">
          <span class="index">#${index + 1}</span>
          <span class="badge">${escapeHtml(violation.wcagLevel)}</span>
          <span class="type">${escapeHtml(violation.type)}</span>
          <span class="impact">${escapeHtml(violation.impact)}</span>
        </div>
        <p class="selector">${escapeHtml(violation.selector)}</p>
        ${contrast}
        ${diff}
      </article>`;
    })
    .join("\n");

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body {
        font-family: "Segoe UI", Arial, sans-serif;
        background: linear-gradient(160deg, #f7fbff 0%, #f2f4f7 100%);
        color: #0f172a;
        padding: 24px;
      }
      .header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        margin-bottom: 20px;
      }
      .title {
        font-size: 28px;
        font-weight: 700;
        margin: 0;
      }
      .meta {
        font-size: 12px;
        color: #475569;
      }
      .summary {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 12px;
        margin-bottom: 20px;
      }
      .summary-card {
        background: #ffffff;
        border: 1px solid #dbe4ee;
        border-radius: 10px;
        padding: 12px;
      }
      .summary-label {
        font-size: 11px;
        color: #64748b;
        text-transform: uppercase;
      }
      .summary-value {
        margin-top: 6px;
        font-size: 20px;
        font-weight: 700;
      }
      .card {
        background: #ffffff;
        border: 1px solid #dbe4ee;
        border-radius: 12px;
        padding: 14px;
        margin-bottom: 12px;
        break-inside: avoid;
      }
      .card-header {
        display: flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
      }
      .index {
        font-weight: 700;
      }
      .badge {
        border-radius: 999px;
        background: #e2e8f0;
        padding: 2px 8px;
        font-size: 11px;
      }
      .type {
        font-weight: 600;
      }
      .impact {
        color: #b91c1c;
        font-size: 12px;
        text-transform: uppercase;
      }
      .selector {
        margin: 8px 0;
        font-family: Consolas, monospace;
        font-size: 12px;
      }
      .contrast-row {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 10px;
      }
      .swatch-group {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
      }
      .swatch {
        width: 14px;
        height: 14px;
        border-radius: 3px;
        border: 1px solid #94a3b8;
      }
      .ratio-badge {
        margin-left: auto;
        font-weight: 700;
        font-size: 12px;
        background: #e2e8f0;
        border-radius: 6px;
        padding: 3px 8px;
      }
      .diff-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }
      pre {
        margin: 0;
        font-family: Consolas, monospace;
        font-size: 11px;
        background: #f8fafc;
        border: 1px solid #dbe4ee;
        border-radius: 8px;
        padding: 10px;
        white-space: pre-wrap;
        word-break: break-word;
      }
      h4 {
        margin: 0 0 4px 0;
        font-size: 12px;
      }
      .fix-description {
        margin-top: 8px;
        font-size: 12px;
        color: #334155;
      }
    </style>
  </head>
  <body>
    <header class="header">
      <h1 class="title">Canary Accessibility Report</h1>
      <p class="meta">Generated ${new Date().toISOString()}</p>
    </header>

    <section class="summary">
      <div class="summary-card">
        <div class="summary-label">URL</div>
        <div class="summary-value" style="font-size:12px;line-height:1.4;">${escapeHtml(scan.url)}</div>
      </div>
      <div class="summary-card">
        <div class="summary-label">Status</div>
        <div class="summary-value">${escapeHtml(scan.status)}</div>
      </div>
      <div class="summary-card">
        <div class="summary-label">Violations</div>
        <div class="summary-value">${scan.violations.length}</div>
      </div>
    </section>

    <section>
      ${violationCards || "<p>No violations found.</p>"}
    </section>
  </body>
</html>`;
}

async function fetchScanForPdf(scanId: string) {
  return prisma.scan.findUnique({
    where: { id: scanId },
    include: {
      violations: {
        include: {
          fix: true,
          contrastResult: true
        }
      }
    }
  });
}

export async function exportScanPdf(scanId: string): Promise<Buffer> {
  const scan = await fetchScanForPdf(scanId);
  if (!scan) {
    throw new Error(`Scan ${scanId} was not found`);
  }

  const browser = await puppeteer.launch({
    headless: true
  });

  try {
    const page = await browser.newPage();
    const html = buildPdfTemplate(scan);

    await page.setContent(html, {
      waitUntil: "networkidle0"
    });

    const pdfBytes = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: {
        top: "14mm",
        right: "12mm",
        bottom: "14mm",
        left: "12mm"
      }
    });

    return Buffer.from(pdfBytes);
  } finally {
    await browser.close();
  }
}
