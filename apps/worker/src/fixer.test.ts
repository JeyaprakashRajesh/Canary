import type { ScannerViolation } from "@canary/types";
import { describe, expect, it } from "vitest";
import { suggestFixForViolation } from "./fixer";

function baseViolation(overrides: Partial<ScannerViolation>): ScannerViolation {
  return {
    id: "v1",
    ruleId: "aria-label",
    description: "desc",
    impact: "serious",
    selector: "button.cta",
    htmlSnippet: "<button class=\"cta\">Buy now</button>",
    wcag: {
      criterion: "4.1.2 Name, Role, Value",
      level: "A"
    },
    helpUrl: "https://example.com/help",
    ...overrides
  };
}

describe("suggestFixForViolation", () => {
  it("maps aria-label violations", () => {
    const fix = suggestFixForViolation(baseViolation({ ruleId: "aria-label" }));
    expect(fix?.codeAfter).toContain("aria-label=");
  });

  it("maps label violations", () => {
    const fix = suggestFixForViolation(
      baseViolation({
        ruleId: "label",
        htmlSnippet: "<input type=\"text\" />"
      })
    );

    expect(fix?.codeAfter).toContain("<label for=");
    expect(fix?.description).toContain("for/id");
  });

  it("maps image-alt violations", () => {
    const fix = suggestFixForViolation(
      baseViolation({
        ruleId: "image-alt",
        htmlSnippet: "<img src=\"/hero.jpg\">"
      })
    );

    expect(fix?.codeAfter).toContain("alt=\"\"");
  });

  it("maps aria-labelledby violations", () => {
    const fix = suggestFixForViolation(
      baseViolation({
        ruleId: "aria-labelledby",
        htmlSnippet: "<button>Checkout</button>"
      })
    );

    expect(fix?.codeAfter).toContain("aria-labelledby");
    expect(fix?.codeAfter).toContain("canary-generated-label");
  });

  it("maps color contrast violations with adjusted color", () => {
    const fix = suggestFixForViolation(
      baseViolation({
        ruleId: "color-contrast",
        htmlSnippet: "<p style=\"color: rgb(130, 130, 130);\">Sale</p>",
        contrast: {
          foreground: "rgb(130, 130, 130)",
          background: "rgb(255, 255, 255)",
          ratio: 3.2,
          required: 4.5
        }
      })
    );

    expect(fix?.codeAfter).toContain("style=");
    expect(fix?.description).toContain("contrast");
  });

  it("returns null for unsupported rules", () => {
    const fix = suggestFixForViolation(baseViolation({ ruleId: "unknown-rule" }));
    expect(fix).toBeNull();
  });
});
