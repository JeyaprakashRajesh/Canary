import { PrismaClient } from "@canary/db";
import { stringify } from "csv-stringify/sync";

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

const prisma = new PrismaClient();

export type CsvViolationInput = {
  wcagLevel: string;
  type: string;
  selector: string;
  impact: string;
  contrastResult?: {
    ratio: number;
    required: number;
  } | null;
  fix?: {
    codeBefore: string;
    codeAfter: string;
    description: string;
  } | null;
};

function formatRatio(value: number | null | undefined): string {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return "";
  }

  return value.toFixed(2);
}

export function buildCsvRows(violations: CsvViolationInput[]): CsvExportRow[] {
  return violations.map((violation) => ({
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
}

export function buildCsvFromRows(rows: CsvExportRow[]): Buffer {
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

export async function exportScanCsv(scanId: string): Promise<Buffer> {
  const scan = await prisma.scan.findUnique({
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

  if (!scan) {
    throw new Error(`Scan ${scanId} was not found`);
  }

  const rows = buildCsvRows(scan.violations);
  return buildCsvFromRows(rows);
}
