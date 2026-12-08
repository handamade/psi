import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// import.meta.dirname, not fileURLToPath(import.meta.url): under vitest's jsdom
// environment import.meta.url is not a file: URL and fileURLToPath throws.
const root = join(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  exports: Record<string, unknown>;
};

/** Guards the published `exports` map (D68, as psi-react's own suite does). */
describe("published exports", () => {
  it("gives ./styles a types condition, so the documented import typechecks", () => {
    expect(pkg.exports["./styles"]).toEqual({
      types: "./dist/styles.d.ts",
      default: "./dist/styles.css",
    });
  });

  it("gives the ./styles.css spelling the same treatment", () => {
    expect(pkg.exports["./styles.css"]).toEqual({
      types: "./dist/styles.d.ts",
      default: "./dist/styles.css",
    });
  });

  it("emits the declaration the types condition points at", () => {
    expect(existsSync(join(root, "dist", "styles.d.ts"))).toBe(true);
  });

  it("builds a stylesheet in @layer psi.components that carries the sentinel (D94) — run `pnpm build` first", () => {
    const css = join(root, "dist", "styles.css");
    expect(existsSync(css)).toBe(true);
    const text = readFileSync(css, "utf8");
    expect(text).toContain("@layer psi.components");
    expect(text).toContain("--psi-chart-styles");
  });
});
