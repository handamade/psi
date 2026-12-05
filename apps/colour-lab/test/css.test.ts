import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("lab.css", () => {
  it("uses no literal colours, only var(--psi-*)", () => {
    const css = readFileSync(new URL("../src/lab.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\(/i);
  });
});
