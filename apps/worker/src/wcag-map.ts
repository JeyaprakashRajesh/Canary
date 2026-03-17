import type { WcagMapping } from "@canary/types";

const DEFAULT_MAPPING: WcagMapping = {
  criterion: "Unknown",
  level: "A"
};

const AXE_TO_WCAG: Record<string, WcagMapping> = {
  "aria-label": { criterion: "4.1.2 Name, Role, Value", level: "A" },
  "aria-labelledby": { criterion: "4.1.2 Name, Role, Value", level: "A" },
  label: { criterion: "3.3.2 Labels or Instructions", level: "A" },
  "image-alt": { criterion: "1.1.1 Non-text Content", level: "A" },
  "color-contrast": { criterion: "1.4.3 Contrast (Minimum)", level: "AA" },
  "color-contrast-enhanced": { criterion: "1.4.6 Contrast (Enhanced)", level: "AAA" }
};

export function mapAxeRuleToWcag(ruleId: string): WcagMapping {
  return AXE_TO_WCAG[ruleId] ?? DEFAULT_MAPPING;
}
