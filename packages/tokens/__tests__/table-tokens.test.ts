import { describe, it, expect } from "vitest";
import { tableVars } from "../src/components/table.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";

describe("table tokens", () => {
  it("declares the D62 tokens bound to gated semantics", () => {
    expect(tableVars).toEqual({
      bg: "var(--psi-surface-bg)",
      border: "var(--psi-surface-border)",
      radius: "var(--psi-surface-radius)",
      fg: "var(--psi-fg-primary)",
      "header-fg": "var(--psi-fg-secondary)",
      "cell-border": "var(--psi-border-faint)",
      "row-bg": "var(--psi-transparent)",
      "row-bg-hover": "var(--psi-fill-neutral3)",
      "row-bg-selected": "var(--psi-fill-tint-accent)",
      "group-bg": "var(--psi-fill-neutral3)", // D221
      "sort-indicator-fg": "var(--psi-fg-accent)",
      "resize-line": "var(--psi-border-control)", // D222
      "resize-line-active": "var(--psi-fill-accent)",
      "drag-shadow": "var(--psi-shadow-overlay)",
      "focus-ring": "var(--psi-border-focus)",
      "24-row-height": "var(--psi-control-24-height)",
      "24-cell-padding-x": "var(--psi-control-24-padding-inline)",
      "24-font": "var(--psi-text-12-16-regular)",
      "32-font": "var(--psi-text-14-20-regular)",
      "40-font": "var(--psi-text-14-20-regular)",
      "48-font": "var(--psi-text-14-20-regular)",
      "caption-font": "var(--psi-text-heading-14-20-medium)", // D195
      "24-header-font": "var(--psi-text-heading-12-16-medium)",
      "32-header-font": "var(--psi-text-heading-14-20-medium)",
      "40-header-font": "var(--psi-text-heading-14-20-medium)",
      "48-header-font": "var(--psi-text-heading-14-20-medium)",
      "24-select-hit-inset": "calc((var(--psi-table-24-row-height) - var(--psi-space-16)) / 2 - var(--psi-border-width))",
      "32-select-hit-inset": "0px",
      "40-select-hit-inset": "0px",
      "48-select-hit-inset": "0px",
      "24-select-align": "middle",
      "32-select-align": "baseline",
      "40-select-align": "baseline",
      "48-select-align": "baseline",
      "32-row-height": "var(--psi-control-32-height)",
      "40-row-height": "var(--psi-control-40-height)",
      "48-row-height": "var(--psi-control-48-height)",
      "32-cell-padding-x": "var(--psi-control-32-padding-inline)",
      "40-cell-padding-x": "var(--psi-control-40-padding-inline)",
      "48-cell-padding-x": "var(--psi-control-48-padding-inline)",
      "24-cell-padding-y": "calc(var(--psi-space-2) - var(--psi-border-width))",
      "32-cell-padding-y": "calc(var(--psi-space-4) - var(--psi-border-width))",
      "40-cell-padding-y": "calc(var(--psi-space-4) - var(--psi-border-width))",
      "48-cell-padding-y": "calc(var(--psi-space-4) - var(--psi-border-width))",
      "up-fg": "var(--psi-fg-up)",
      "down-fg": "var(--psi-fg-down)",
      "buy-fg": "var(--psi-fg-buy)",
      "sell-fg": "var(--psi-fg-sell)",
      "flash-up-bg": "var(--psi-fill-tint-up)",
      "flash-down-bg": "var(--psi-fill-tint-down)",
      "flash-duration": "var(--psi-motion-emphasis-duration)",
      "flash-ease": "var(--psi-motion-emphasis-ease)",
      "bar-bg": "var(--psi-fill-neutral6)",
      "bar-up-bg": "var(--psi-fill-tint-up)",
      "bar-down-bg": "var(--psi-fill-tint-down)",
      "bar-buy-bg": "var(--psi-fill-tint-buy)",
      "bar-sell-bg": "var(--psi-fill-tint-sell)",
      // D200: the button that opens a row, and the row's detail.
      "expand-fg": "var(--psi-fg-secondary)",
      "expand-bg-hover": "var(--psi-fill-neutral4)",
      "detail-padding-block-start": "var(--psi-space-4)",
      "detail-padding-block-end": "var(--psi-space-16)",
    });
  });

  it("emits --psi-table-* custom properties", () => {
    const css = emitComponentVarsCSS("table", tableVars);
    expect(css).toContain("--psi-table-bg: var(--psi-surface-bg)");
    expect(css).toContain("--psi-table-row-bg-selected: var(--psi-fill-tint-accent)");
    expect(css).toContain("--psi-table-40-row-height: var(--psi-control-40-height)");
    expect(css).toContain("--psi-table-40-cell-padding-x: var(--psi-control-40-padding-inline)");
  });
});
