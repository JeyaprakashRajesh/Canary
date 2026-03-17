import { PrismaClient } from "@canary/db";
import { stringify } from "csv-stringify/sync";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import puppeteer from "puppeteer";
import { getAuthenticatedUser } from "../../../../../lib/auth";

const prisma = new PrismaClient();

type RouteParams = {
  params: {
    id: string;
  };
};

type CsvExportRow = {
  wcag_level: string;
  violation_type: string;
  selector: string;
  impact: string;
  contrast_ratio: string;
  required_ratio: string;
  code_before: string;
  code_after: string;
  fix_description: string;
};

function formatRatio(value: number | null | undefined): string {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "";
  }
  return value.toFixed(2);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function getScanForUser(scanId: string, userId: string) {
  return prisma.scan.findFirst({
    where: {
      id: scanId,
      project: {
        user: {
          id: userId
        }
      }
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
}

function buildCsv(scan: NonNullable<Awaited<ReturnType<typeof getScanForUser>>>): Buffer {
  const rows: CsvExportRow[] = scan.violations.map((violation) => ({
    wcag_level: violation.wcagLevel,
    violation_type: violation.type,
    selector: violation.selector,
    impact: violation.impact,
    contrast_ratio: formatRatio(violation.contrastResult?.ratio),
    required_ratio: formatRatio(violation.contrastResult?.required),
    code_before: violation.fix?.codeBefore ?? "",
    code_after: violation.fix?.codeAfter ?? "",
    fix_description: violation.fix?.description ?? ""
  }));

  const csv = stringify(rows, {
    header: true,
    columns: [
      "wcag_level",
      "violation_type",
      "selector",
      "impact",
      "contrast_ratio",
      "required_ratio",
      "code_before",
      "code_after",
      "fix_description"
    ]
  });

  return Buffer.from(csv, "utf-8");
}

function buildPdfTemplate(scan: NonNullable<Awaited<ReturnType<typeof getScanForUser>>>): string {
  const cards = scan.violations
    .map((violation) => {
      const contrast = violation.contrastResult
        ? `<p>Contrast: ${violation.contrastResult.ratio.toFixed(2)} / ${violation.contrastResult.required.toFixed(2)} | FG ${escapeHtml(violation.contrastResult.fg)} | BG ${escapeHtml(violation.contrastResult.bg)}</p>`
        : "";

      const diff = violation.fix
        ? `<div class="diff"><div><h4>Before</h4><pre>${escapeHtml(violation.fix.codeBefore)}</pre></div><div><h4>After</h4><pre>${escapeHtml(violation.fix.codeAfter)}</pre></div></div><p>${escapeHtml(violation.fix.description)}</p>`
        : "<p>No automated fix generated yet.</p>";

      return `<article class="card"><h3>${escapeHtml(violation.type)} (${escapeHtml(violation.wcagLevel)})</h3><p>Selector: ${escapeHtml(violation.selector)}</p><p>Impact: ${escapeHtml(violation.impact)}</p>${contrast}${diff}</article>`;
    })
    .join("\n");

  return `<!doctype html><html><head><meta charset="utf-8"/><style>body{font-family:Segoe UI,Arial,sans-serif;padding:20px;color:#0f172a}.card{border:1px solid #dbe4ee;border-radius:8px;padding:12px;margin-bottom:10px}.diff{display:grid;grid-template-columns:1fr 1fr;gap:10px}pre{border:1px solid #dbe4ee;background:#f8fafc;padding:8px;white-space:pre-wrap;font-size:11px}</style></head><body><h1>Canary Report</h1><p>URL: ${escapeHtml(scan.url)}</p><p>Status: ${escapeHtml(scan.status)}</p><p>Total violations: ${scan.violations.length}</p>${cards || "<p>No violations found.</p>"}</body></html>`;
}

async function buildPdf(scan: NonNullable<Awaited<ReturnType<typeof getScanForUser>>>): Promise<Buffer> {
  const browser = await puppeteer.launch({ headless: true });

  try {
    const page = await browser.newPage();
    await page.setContent(buildPdfTemplate(scan), { waitUntil: "networkidle0" });
    const data = await page.pdf({
      format: "A4",
      printBackground: true
    });

    return Buffer.from(data);
  } finally {
    await browser.close();
  }
}

export async function GET(request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const format = request.nextUrl.searchParams.get("format")?.toLowerCase();
  if (format !== "csv" && format !== "pdf") {
    return NextResponse.json({ error: "Invalid format. Use csv or pdf." }, { status: 400 });
  }

  const scan = await getScanForUser(params.id, user.id);
  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  if (format === "csv") {
    const body = buildCsv(scan);
    return new NextResponse(new Uint8Array(body), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename=scan-${params.id}.csv`
      }
    });
  }

  const body = await buildPdf(scan);
  return new NextResponse(new Uint8Array(body), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename=scan-${params.id}.pdf`
    }
  });
}
