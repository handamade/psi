import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { exploreCss, forceStates, scopeRoot } from "../src/explore-css";
import { reactRoot, tokensRoot } from "../src/node";

// A forced focus skips `:disabled` elements, which can never have focus; `:where()` adds no specificity.
const FORCED = (s: string) =>
  s === "focus-visible"
    ? `:is(:${s}, [data-psi-force~="${s}"] :where(:not(:disabled)))`
    : `:is(:${s}, [data-psi-force~="${s}"] *)`;

describe("forceStates", () => {
  it("rewrites each dynamic pseudo-class, inside :not() and lists too", () => {
    expect(forceStates(".a:hover:not(:focus-visible), .b:active {}")).toBe(
      `.a${FORCED("hover")}:not(${FORCED("focus-visible")}), .b${FORCED("active")} {}`,
    );
  });

  it("leaves forced-colors, other pseudo-classes and layers alone", () => {
    const css = "@layer psi.components{@media (forced-colors:active){.a:disabled{color:red}}.b:focus-within{color:red}}";
    expect(forceStates(css)).toBe(css);
  });

  it("leaves no bare dynamic pseudo-class in Psi's own sheet, and drops no rule", () => {
    const css = readFileSync(join(reactRoot, "dist", "styles.css"), "utf8");
    const out = forceStates(css);
    for (const s of ["hover", "focus-visible", "active"]) {
      expect(out.replaceAll(FORCED(s), ""), s).not.toMatch(new RegExp(`:${s}(?![\\w-]|\\))`));
    }
    expect(out.match(/\{/g)?.length).toBe(css.match(/\{/g)?.length);
  });
});

describe("scopeRoot", () => {
  it("keeps :root's tokens in their layer and media, minus fonts and other rules", () => {
    const out = scopeRoot(
      "@layer a, b;\n@layer b{:root{color:red;--psi-x:1;--psi-font-sans:x}.c{--psi-y:2}" +
        "@media (prefers-reduced-motion:reduce){:root{--psi-d:0}}:where(:root,[data-psi-theme]){--psi-z:1}}",
    );
    expect(out.replace(/\s+/g, "")).toBe(
      "@layera,b;@layerb{:where([data-explore-scope]){--psi-x:1}" +
        "@media(prefers-reduced-motion:reduce){:where([data-explore-scope]){--psi-d:0}}}",
    );
  });

  it("carries every page-level token of base.css and components.css but the font roles", () => {
    const base = scopeRoot(readFileSync(join(tokensRoot, "dist", "base.css"), "utf8"));
    expect(base).toContain("--psi-text-14-20-regular:");
    expect(base).not.toContain("--psi-font-sans:");
    // D195: follows the scope's own sans, so a frame's titles match its text.
    expect(base).toContain("--psi-font-heading: var(--psi-font-sans)");
    expect(base).toContain("--psi-font-variant-numeric:");
    for (const role of ["sans", "serif", "mono", "display"]) expect(base).not.toContain(`--psi-font-${role}:`);
    expect(scopeRoot(readFileSync(join(tokensRoot, "dist", "components.css"), "utf8"))).toContain("--psi-button-radius:");
    expect(scopeRoot(readFileSync(join(tokensRoot, "dist", "utilities.css"), "utf8"))).toContain("--psi-duration-150: 0.01ms");
  });
});

describe("exploreCss", () => {
  it("forces the charts' states too, after react's (D166)", () => {
    const out = exploreCss({ base: "", components: "", utilities: "", react: ".r:hover{a:1}", charts: ".c:focus-visible{b:1}" });
    expect(out).toContain('[data-psi-force~="focus-visible"]');
    expect(out.indexOf(".c:is(")).toBeGreaterThan(out.indexOf(".r:is("));
  });
});
