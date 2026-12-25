import { describe, expect, it } from "vitest";
import { boundFamilies, themingSection, variantGuidance } from "./docs-sections.js";

const states = { hover: "L - 0.04", active: "L - 0.08" };

describe("themingSection (HAN-41)", () => {
  it("claims override + derived states only when the family has hover tokens", () => {
    const css = "--psi-button-accent-bg: x;\n--psi-button-accent-bg-hover: oklch(from var(--psi-button-accent-bg) calc(l - 0.04) c h);";
    const s = themingSection("--psi-button-*", css, states);
    expect(s).toContain("Override `--psi-button-*`");
    expect(s).toContain("interactive states derive automatically");
  });

  it("drops the interactive-states claim for a static token family", () => {
    const css = "--psi-panel-bg: x;\n--psi-panel-radius: y;";
    const s = themingSection("--psi-panel-*", css, states);
    expect(s).toContain("Override `--psi-panel-*`");
    expect(s).not.toContain("interactive states");
    expect(s).not.toContain("hover");
  });

  it("claims no derived state for a hover token that is a colour of its own (D181)", () => {
    const css = "--psi-table-row-bg: transparent;\n--psi-table-row-bg-hover: var(--psi-fill-neutral3);";
    expect(themingSection("--psi-table-*", css, states)).toBe("Override `--psi-table-*` custom properties at any scope.");
  });

  it("does not read a hover-shadow token as a derived hover state (D161)", () => {
    const css = "--psi-card-bg: x;\n--psi-card-hover-shadow: var(--psi-shadow-raised);";
    const s = themingSection("--psi-card-*", css, states);
    expect(s).toBe("Override `--psi-card-*` custom properties at any scope.");
  });

  it("states there is nothing to override for a token-less component", () => {
    const s = themingSection("--psi-toolbar-*", null, states);
    expect(s).not.toContain("Override");
    expect(s).not.toContain("interactive states");
    expect(s).toContain("no `--psi-toolbar-*` tokens");
    expect(s).toContain("scale tokens");
  });
});

describe("themingSection for a family member (D128)", () => {
  it("names the families a token-less member binds instead of claiming scale tokens only", () => {
    const s = themingSection("--psi-table-cell-*", null, states, ["table"]);
    expect(s).toContain("no `--psi-table-cell-*` tokens of its own");
    expect(s).toContain("binds the `--psi-table-*` tokens");
    expect(s).toContain("override those at any scope");
    expect(s).not.toContain("scale tokens only");
  });

  it("does not deny tokens the family keeps under the member's name (D185)", () => {
    const s = themingSection("--psi-app-shell-banner-*", null, states, ["app-shell"], ["--psi-app-shell-banner-gap", "--psi-app-shell-banner-padding-block"]);
    expect(s).not.toContain("no `");
    expect(s).toContain("binds the `--psi-app-shell-*` tokens");
  });

  it("names the member's own tokens, and only the pattern when they are many (D208)", () => {
    const own = (...names: string[]) => themingSection("--psi-tabs-bar-*", null, states, ["tabs"], names);
    expect(own("--psi-tabs-bar-gap")).toMatch(/^Its own token, `--psi-tabs-bar-gap`, belongs to its family\./);
    expect(own("--psi-tabs-bar-a", "--psi-tabs-bar-b")).toMatch(/^Its own tokens, `--psi-tabs-bar-a` and `--psi-tabs-bar-b`, belong to its family\./);
    expect(own("a", "b", "c", "d", "e")).toMatch(/^Its own tokens, `--psi-tabs-bar-\*`, belong/);
  });

  it("lists several families", () => {
    const s = themingSection("--psi-pager-*", null, states, ["button", "link"]);
    expect(s).toContain("binds the `--psi-button-*` and `--psi-link-*` tokens");
  });

  it("keeps the scale-tokens line when the member binds no family", () => {
    expect(themingSection("--psi-toolbar-*", null, states, [])).toContain("scale tokens only");
  });
});

describe("boundFamilies (D128)", () => {
  const families = {
    table: ":where(:root) {\n  --psi-table-bg: x;\n  --psi-table-cell-border: y;\n}",
    button: ":where(:root) {\n  --psi-button-accent-bg: x;\n}",
  };

  it("finds the families whose generated tokens a stylesheet binds, in name order", () => {
    const css = ".cell { border-bottom: 1px solid var(--psi-table-cell-border); padding: var(--psi-space-8); }";
    expect(boundFamilies(css, families)).toEqual(["table"]);
  });

  it("ignores scale and semantic tokens and private properties", () => {
    const css = ".x { gap: var(--psi-space-8); color: var(--psi-fg-primary); --_psi-table-corner: 0px; }";
    expect(boundFamilies(css, families)).toEqual([]);
  });

  it("matches declared names exactly, not by prefix", () => {
    expect(boundFamilies(".x { color: var(--psi-table-bg-hover); }", families)).toEqual([]);
  });
});


describe("variantGuidance (D145, D173)", () => {
  const guidance = {
    variants: [
      { variant: "accent", intent: "Primary action", typicalUse: "Submit" },
      { variant: "ghost", intent: "No container", typicalUse: "Icons" },
      { variant: "danger", intent: "Destructive action", typicalUse: "Delete" },
    ],
    statusVariants: [
      { variant: "neutral", intent: "No state", typicalUse: "Not checked" },
      { variant: "accent", intent: "Highlighted", typicalUse: "New" },
      { variant: "success", intent: "Passed", typicalUse: "Paid" },
      { variant: "danger", intent: "Failed", typicalUse: "Refused" },
    ],
  };
  const prop = (name: string, type: string) => ({ name, type });
  const names = (props: { name: string; type: string }[]) => variantGuidance(props, guidance).map((v) => `${v.variant}: ${v.intent}`);

  it("gives an action component the action meanings of its own variants", () => {
    expect(names([prop("variant", '"accent" | "danger"')])).toEqual(["accent: Primary action", "danger: Destructive action"]);
  });

  it("gives a component that takes success the status meanings", () => {
    expect(names([prop("variant", '"neutral" | "success" | "danger"')])).toEqual(["neutral: No state", "success: Passed", "danger: Failed"]);
  });

  it("reads a status prop as it reads variant", () => {
    expect(names([prop("status", '"neutral" | "success" | "danger"')])).toEqual(["neutral: No state", "success: Passed", "danger: Failed"]);
  });

  it("is empty for no variant, and for variants of another kind", () => {
    expect(names([prop("size", "24 | 32")])).toEqual([]);
    expect(names([prop("variant", '"stacked" | "featured"')])).toEqual([]);
    expect(names([prop("status", '"idle" | "busy"')])).toEqual([]);
  });
});
