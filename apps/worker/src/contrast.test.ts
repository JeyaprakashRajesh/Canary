import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";

describe("contrastRatio", () => {
  it("returns 21.00 for black on white", () => {
    expect(contrastRatio("rgb(0, 0, 0)", "rgb(255, 255, 255)")).toBe(21);
  });

  it("returns 1.00 for equal colors", () => {
    expect(contrastRatio("rgb(120, 120, 120)", "rgb(120, 120, 120)")).toBe(1);
  });

  it("returns null for non-rgb input", () => {
    expect(contrastRatio("#000000", "rgb(255, 255, 255)")).toBeNull();
  });
});
