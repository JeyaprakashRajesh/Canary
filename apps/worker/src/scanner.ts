import { chromium } from "playwright";
import type {
  ContrastComputation,
  ScannerReport,
  ScannerViolation,
  ViolationResult
} from "@canary/types";
import { contrastRatio } from "./contrast";
import { mapAxeRuleToWcag } from "./wcag-map";

type AxeNode = {
  target: Array<string | string[]>;
};

type AxeViolation = {
  id: string;
  description: string;
  impact?: ViolationResult["impact"];
  helpUrl: string;
  nodes: AxeNode[];
};

type AxeResults = {
  violations: AxeViolation[];
};

type ScanOptions = {
  runOnly?: unknown;
  timeoutMs?: number;
};

function getSelector(target: AxeNode["target"]): string {
  const primary = target[0];

  if (typeof primary === "string") {
    return primary;
  }

  if (Array.isArray(primary) && typeof primary[0] === "string") {
    return primary[0];
  }

  return "unknown";
}

function sanitizeSelector(selector: string): string | null {
  if (!selector || selector.includes(":-axe-") || selector.includes(":has(")) {
    return null;
  }
  return selector;
}

async function getHtmlSnippet(page: import("playwright").Page, selector: string): Promise<string> {
  const safe = sanitizeSelector(selector);
  if (!safe) {
    return "";
  }

  try {
    const locator = page.locator(safe).first();
    const count = await locator.count();
    if (count === 0) {
      return "";
    }
    const html = await locator.evaluate((el) => el.outerHTML);
    return typeof html === "string" ? html : "";
  } catch {
    return "";
  }
}

async function getContrast(
  page: import("playwright").Page,
  selector: string,
  wcagLevel: "A" | "AA" | "AAA"
): Promise<ContrastComputation | undefined> {
  const safe = sanitizeSelector(selector);
  if (!safe) {
    return undefined;
  }

  try {
    const colors = await page.locator(safe).first().evaluate((el) => {
      const style = window.getComputedStyle(el);
      return {
        foreground: style.color,
        background: style.backgroundColor
      };
    });

    const ratio = contrastRatio(colors.foreground, colors.background);
    if (ratio === null) {
      return undefined;
    }

    return {
      foreground: colors.foreground,
      background: colors.background,
      ratio,
      required: wcagLevel === "AAA" ? 7 : 4.5
    };
  } catch {
    return undefined;
  }
}

async function mapNodeToViolation(
  page: import("playwright").Page,
  violation: AxeViolation,
  node: AxeNode
): Promise<ScannerViolation> {
  const selector = getSelector(node.target);
  const wcag = mapAxeRuleToWcag(violation.id);
  const htmlSnippet = await getHtmlSnippet(page, selector);
  const contrast = await getContrast(page, selector, wcag.level);

  return {
    id: `${violation.id}:${selector}`,
    ruleId: violation.id,
    description: violation.description,
    impact: (violation.impact ?? "minor") as ViolationResult["impact"],
    selector,
    htmlSnippet,
    wcag,
    helpUrl: violation.helpUrl,
    contrast
  };
}

export async function runScan(url: string, options: ScanOptions = {}): Promise<ScannerReport> {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ bypassCSP: true });
  const page = await context.newPage();

  try {
    await page.goto(url, {
      waitUntil: "networkidle",
      timeout: options.timeoutMs ?? 45000
    });

    await page.addScriptTag({
      url: "https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.3/axe.min.js"
    });

    const axeResults = await page.evaluate(async ({ runOnly }) => {
      const runtime = window as unknown as {
        axe?: {
          run: (node: Document, options: { runOnly?: unknown }) => Promise<AxeResults>;
        };
      };

      if (!runtime.axe) {
        throw new Error("Failed to load axe-core in page context");
      }

      return await runtime.axe.run(document, { runOnly });
    }, {
      runOnly:
        options.runOnly ?? {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag2aaa", "wcag21a", "wcag21aa", "wcag21aaa"]
        }
    });

    const violations = (
      await Promise.all(
        axeResults.violations.flatMap((violation: AxeViolation) =>
          violation.nodes.map((node: AxeNode) => mapNodeToViolation(page, violation, node))
        )
      )
    ).filter((v: ScannerViolation) => v.selector !== "unknown");

    return {
      url,
      scannedAt: new Date().toISOString(),
      violations
    };
  } finally {
    await page.close();
    await context.close();
    await browser.close();
  }
}
