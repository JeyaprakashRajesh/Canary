import { describe, expect, it } from "vitest";
import { buildCsvFromRows, buildCsvRows } from "./csv";
import { buildPdfTemplate } from "./pdf";

describe("CSV exporter helpers", () => {
  it("flattens violation data into required CSV columns", () => {
    const rows = buildCsvRows([
      {
        wcagLevel: "AA",
        type: "color-contrast",
        selector: "#hero-title",
        impact: "serious",
        contrastResult: {
          ratio: 2.739,
          required: 4.5
        },
        fix: {
          codeBefore: "<h1 style=\"color:#777\">Title</h1>",
          codeAfter: "<h1 style=\"color:#333\">Title</h1>",
          description: "Use a darker foreground color"
        }
      }
    ]);

    expect(rows).toEqual([
      {
        wcag_level: "AA",
        violation_type: "color-contrast",
        selector: "#hero-title",
        impact: "serious",
        contrast_ratio: "2.74",
        required_ratio: "4.50",
        code_before: "<h1 style=\"color:#777\">Title</h1>",
        code_after: "<h1 style=\"color:#333\">Title</h1>",
        fix_description: "Use a darker foreground color"
      }
    ]);
  });

  it("outputs csv header with all expected columns", () => {
    const csv = buildCsvFromRows([
      {
        wcag_level: "A",
        violation_type: "image-alt",
        selector: "img.logo",
        impact: "moderate",
        contrast_ratio: "",
        required_ratio: "",
        code_before: "",
        code_after: "",
        fix_description: ""
      }
    ]).toString("utf-8");

    expect(csv).toContain("wcag_level,violation_type,selector,impact,contrast_ratio,required_ratio,code_before,code_after,fix_description");
    expect(csv).toContain("A,image-alt,img.logo,moderate");
  });
});

describe("PDF exporter template", () => {
  it("renders summary, contrast details, and diff blocks", () => {
    const html = buildPdfTemplate({
      url: "https://example.com",
      status: "complete",
      violations: [
        {
          wcagLevel: "AA",
          type: "color-contrast",
          impact: "serious",
          selector: "#cta",
          contrastResult: {
            ratio: 3.12,
            required: 4.5,
            fg: "rgb(120, 120, 120)",
            bg: "rgb(255, 255, 255)"
          },
          fix: {
            codeBefore: "<button style=\"color:#777\">Buy</button>",
            codeAfter: "<button style=\"color:#333\">Buy</button>",
            description: "Increase contrast of button text"
          }
        }
      ]
    });

    expect(html).toContain("Canary Accessibility Report");
    expect(html).toContain("https://example.com");
    expect(html).toContain("3.12 / 4.50");
    expect(html).toContain("Before");
    expect(html).toContain("After");
    expect(html).toContain("Increase contrast of button text");
  });
});
