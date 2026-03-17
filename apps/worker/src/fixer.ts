import type { ScannerViolation } from "@canary/types";
import { contrastRatio } from "./contrast";

type SuggestedFix = {
  codeBefore: string;
  codeAfter: string;
  description: string;
};

function codeBeforeFromViolation(violation: ScannerViolation): string {
  const snippet = violation.htmlSnippet.trim();
  return snippet || `<!-- selector: ${violation.selector} -->`;
}

function getOpeningTag(snippet: string): string | null {
  const match = snippet.match(/^<[^>]+>/);
  return match ? match[0] : null;
}

function hasAttribute(openingTag: string, attribute: string): boolean {
  const attrRegex = new RegExp(`\\s${attribute}\\s*=`, "i");
  return attrRegex.test(openingTag);
}

function addAttributeToOpeningTag(snippet: string, attribute: string, value: string): string {
  const openingTag = getOpeningTag(snippet);
  if (!openingTag || hasAttribute(openingTag, attribute)) {
    return snippet;
  }

  const escapedValue = value.replace(/"/g, "&quot;");
  const updatedOpeningTag = openingTag.replace(/>$/, ` ${attribute}="${escapedValue}">`);
  return snippet.replace(openingTag, updatedOpeningTag);
}

function ensureElementId(snippet: string, fallback = "canary-input"): { snippet: string; id: string } {
  const openingTag = getOpeningTag(snippet);
  if (!openingTag) {
    return { snippet, id: fallback };
  }

  const idMatch = openingTag.match(/\sid\s*=\s*"([^"]+)"/i);
  if (idMatch?.[1]) {
    return { snippet, id: idMatch[1] };
  }

  const id = `${fallback}-${Math.random().toString(36).slice(2, 7)}`;
  const updated = addAttributeToOpeningTag(snippet, "id", id);
  return { snippet: updated, id };
}

function parseRgb(input: string): [number, number, number] | null {
  const match = input
    .trim()
    .match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[0-9.]+\s*)?\)$/i);

  if (!match) {
    return null;
  }

  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const toHex = (channel: number): string => channel.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const lightness = (max + min) / 2;

  if (max === min) {
    return [0, 0, lightness];
  }

  const diff = max - min;
  const saturation = lightness > 0.5 ? diff / (2 - max - min) : diff / (max + min);
  let hue = 0;

  switch (max) {
    case rn:
      hue = (gn - bn) / diff + (gn < bn ? 6 : 0);
      break;
    case gn:
      hue = (bn - rn) / diff + 2;
      break;
    default:
      hue = (rn - gn) / diff + 4;
      break;
  }

  hue /= 6;
  return [hue, saturation, lightness];
}

function hslToRgb([h, s, l]: [number, number, number]): [number, number, number] {
  if (s === 0) {
    const gray = Math.round(l * 255);
    return [gray, gray, gray];
  }

  const hue2rgb = (p: number, q: number, t: number): number => {
    let time = t;
    if (time < 0) {
      time += 1;
    }
    if (time > 1) {
      time -= 1;
    }
    if (time < 1 / 6) {
      return p + (q - p) * 6 * time;
    }
    if (time < 1 / 2) {
      return q;
    }
    if (time < 2 / 3) {
      return p + (q - p) * (2 / 3 - time) * 6;
    }
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;

  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  ];
}

function findNearestCompliantHex(
  foreground: string,
  background: string,
  requiredRatio: number
): string | null {
  const fg = parseRgb(foreground);
  if (!fg) {
    return null;
  }

  const bg = parseRgb(background);
  if (!bg) {
    return null;
  }

  const [h, s, baseL] = rgbToHsl(fg);
  const directions = [1, -1] as const;
  let bestRgb: [number, number, number] | null = null;

  for (const direction of directions) {
    for (let step = 1; step <= 100; step += 1) {
      const candidateL = Math.min(1, Math.max(0, baseL + (direction * step) / 100));
      const candidateRgb = hslToRgb([h, s, candidateL]);
      const candidateCss = `rgb(${candidateRgb[0]}, ${candidateRgb[1]}, ${candidateRgb[2]})`;
      const ratio = contrastRatio(candidateCss, background);

      if (ratio !== null && ratio >= requiredRatio) {
        if (!bestRgb) {
          bestRgb = candidateRgb;
          break;
        }

        const currentDistance = Math.abs(candidateL - baseL);
        const bestL = rgbToHsl(bestRgb)[2];
        const bestDistance = Math.abs(bestL - baseL);
        if (currentDistance < bestDistance) {
          bestRgb = candidateRgb;
        }
        break;
      }
    }
  }

  if (!bestRgb) {
    return null;
  }

  return rgbToHex(bestRgb);
}

function buildAriaLabelFix(violation: ScannerViolation): SuggestedFix {
  const codeBefore = codeBeforeFromViolation(violation);
  const codeAfter = addAttributeToOpeningTag(codeBefore, "aria-label", "Describe element");

  return {
    codeBefore,
    codeAfter,
    description: "Add an aria-label so assistive technologies can announce this control."
  };
}

function buildFrameTitleFix(violation: ScannerViolation): SuggestedFix {
  const codeBefore = codeBeforeFromViolation(violation);
  const codeAfter = addAttributeToOpeningTag(codeBefore, "title", "Embedded content title");

  return {
    codeBefore,
    codeAfter,
    description: "Add a descriptive title so screen readers can identify iframe purpose."
  };
}

function buildListStructureFix(violation: ScannerViolation): SuggestedFix {
  const codeBefore = codeBeforeFromViolation(violation);
  const codeAfter = codeBefore
    ? codeBefore.replace(/<div([^>]*)>([\s\S]*?)<\/div>/gi, "<li$1>$2</li>")
    : codeBefore;

  return {
    codeBefore,
    codeAfter,
    description: "Ensure <ul>/<ol> children are <li> elements and avoid non-list wrappers directly inside lists."
  };
}

function buildHeadingOrderFix(violation: ScannerViolation): SuggestedFix {
  const codeBefore = codeBeforeFromViolation(violation);
  const codeAfter = codeBefore.replace(/<h([1-6])(\b[^>]*)>/i, (_match, level: string, attrs: string) => {
    const nextLevel = Math.min(Number(level), 2);
    return `<h${nextLevel}${attrs}>`;
  }).replace(/<\/h([1-6])>/i, (_match, level: string) => {
    const nextLevel = Math.min(Number(level), 2);
    return `</h${nextLevel}>`;
  });

  return {
    codeBefore,
    codeAfter,
    description: "Use heading levels in order (for example h1 -> h2 -> h3) without skipping intermediate levels."
  };
}

function buildEmptyHeadingFix(violation: ScannerViolation): SuggestedFix {
  const codeBefore = codeBeforeFromViolation(violation);
  const codeAfter = codeBefore.replace(/<h([1-6])(\b[^>]*)>\s*<\/h\1>/i, "<h$1$2>Section heading</h$1>");

  return {
    codeBefore,
    codeAfter,
    description: "Headings should include meaningful text so assistive technology can announce structure."
  };
}

function buildAriaRelationFix(violation: ScannerViolation): SuggestedFix {
  const codeBefore = codeBeforeFromViolation(violation);

  return {
    codeBefore,
    codeAfter: codeBefore,
    description:
      "Review ARIA parent/child requirements for this role and ensure required owned elements are present and correctly nested."
  };
}

function buildLabelFix(violation: ScannerViolation): SuggestedFix {
  const codeBefore = codeBeforeFromViolation(violation);
  const withId = ensureElementId(codeBefore, "canary-field");
  const codeAfter = `<label for="${withId.id}">Label</label>\n${withId.snippet}`;

  return {
    codeBefore,
    codeAfter,
    description: "Associate the form control with a visible label using the for/id pattern."
  };
}

function buildImageAltFix(violation: ScannerViolation): SuggestedFix {
  const codeBefore = codeBeforeFromViolation(violation);
  const codeAfter = addAttributeToOpeningTag(codeBefore, "alt", "");

  return {
    codeBefore,
    codeAfter,
    description: "Add alt text. Use empty alt for decorative images or descriptive alt for informative images."
  };
}

function buildAriaLabelledByFix(violation: ScannerViolation): SuggestedFix {
  const codeBefore = codeBeforeFromViolation(violation);
  const referenceId = "canary-generated-label";
  const withAttribute = addAttributeToOpeningTag(codeBefore, "aria-labelledby", referenceId);
  const codeAfter = `<span id="${referenceId}">Accessible name</span>\n${withAttribute}`;

  return {
    codeBefore,
    codeAfter,
    description: "Point aria-labelledby to existing visible text that names this element."
  };
}

function buildContrastFix(violation: ScannerViolation): SuggestedFix | null {
  if (!violation.contrast) {
    return null;
  }

  const codeBefore = codeBeforeFromViolation(violation);
  const nearestHex = findNearestCompliantHex(
    violation.contrast.foreground,
    violation.contrast.background,
    violation.contrast.required
  );

  if (!nearestHex) {
    return {
      codeBefore,
      codeAfter: codeBefore,
      description: "Increase contrast by darkening or lightening the foreground color until it meets WCAG."
    };
  }

  const openingTag = getOpeningTag(codeBefore);
  if (!openingTag) {
    return {
      codeBefore,
      codeAfter: codeBefore,
      description: `Set a compliant text color near ${nearestHex} to reach the required ratio.`
    };
  }

  const styleMatch = openingTag.match(/\sstyle\s*=\s*"([^"]*)"/i);
  let updatedOpeningTag = openingTag;

  if (styleMatch?.[1] !== undefined) {
    const styleValue = styleMatch[1];
    const hasColor = /(^|;)\s*color\s*:/i.test(styleValue);
    const updatedStyle = hasColor
      ? styleValue.replace(/(^|;)\s*color\s*:[^;]*/i, `$1 color: ${nearestHex}`)
      : `${styleValue.trim().replace(/;?$/, ";")} color: ${nearestHex};`;

    updatedOpeningTag = openingTag.replace(styleMatch[0], ` style="${updatedStyle.trim()}"`);
  } else {
    updatedOpeningTag = openingTag.replace(/>$/, ` style="color: ${nearestHex};">`);
  }

  return {
    codeBefore,
    codeAfter: codeBefore.replace(openingTag, updatedOpeningTag),
    description: `Adjust foreground color to ${nearestHex} to satisfy contrast requirements.`
  };
}

export function suggestFixForViolation(violation: ScannerViolation): SuggestedFix | null {
  switch (violation.ruleId) {
    case "aria-label":
    case "button-name":
    case "link-name":
      return buildAriaLabelFix(violation);
    case "label":
      return buildLabelFix(violation);
    case "image-alt":
      return buildImageAltFix(violation);
    case "aria-labelledby":
      return buildAriaLabelledByFix(violation);
    case "color-contrast":
    case "color-contrast-enhanced":
      return buildContrastFix(violation);
    case "frame-title":
      return buildFrameTitleFix(violation);
    case "list":
      return buildListStructureFix(violation);
    case "heading-order":
      return buildHeadingOrderFix(violation);
    case "empty-heading":
      return buildEmptyHeadingFix(violation);
    case "aria-required-parent":
    case "aria-required-children":
      return buildAriaRelationFix(violation);
    default:
      return null;
  }
}
