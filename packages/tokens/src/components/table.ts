/** Table component tokens (--psi-table-*) — D62. Pure indirection, same
 * posture as menu.ts (D53) and panel.ts: the container aliases the shared
 * surface family, row states reuse Menu's item recipe, and per-size geometry
 * aliases the D54/D55 control ramp so a 32px row and a 32px Button are the
 * same 32px from one source. A brand retuning --psi-surface-* or the control
 * ramp gets Table for free.
 *
 * row-bg-selected is --psi-fill-tint-accent, the same wash Button and Tag use
 * for accent-subtle. Note --psi-fill-accent2 does NOT exist; do not write it.
 * Geometry keys carry no bg/fg/border segment, so keyGroup() returns undefined
 * and they stay out of scope-map.json and both D46 gates. */
export const tableVars: Record<string, string> = {
  bg: "var(--psi-surface-bg)",
  border: "var(--psi-surface-border)",
  radius: "var(--psi-surface-radius)",
  fg: "var(--psi-fg-primary)",
  "header-fg": "var(--psi-fg-secondary)",
  "cell-border": "var(--psi-border-faint)",
  "row-bg": "var(--psi-transparent)",
  "row-bg-hover": "var(--psi-fill-neutral3)",
  "row-bg-selected": "var(--psi-fill-tint-accent)",
  // D221: a group's row. The fill of a row under the pointer, on which every colour a
  // cell can have is already held to its contrast.
  "group-bg": "var(--psi-fill-neutral3)",
  "sort-indicator-fg": "var(--psi-fg-accent)",
  // D222: the line of a column's width handle, and the same line under the pointer, with
  // the focus and in a drag. Split's handle takes the same two.
  "resize-line": "var(--psi-border-control)",
  "resize-line-active": "var(--psi-fill-accent)",
  // D222: of a header cell that is dragged to another place.
  "drag-shadow": "var(--psi-shadow-overlay)",
  "focus-ring": "var(--psi-border-focus)",
  "24-row-height": "var(--psi-control-24-height)",
  "24-cell-padding-x": "var(--psi-control-24-padding-inline)",
  // D174: cell text per size. 24 drops to 12/16; 32-48 keep today's 14/20.
  "24-font": "var(--psi-text-12-16-regular)",
  "32-font": "var(--psi-text-14-20-regular)",
  "40-font": "var(--psi-text-14-20-regular)",
  "48-font": "var(--psi-text-14-20-regular)",
  // D195: the caption and the column headers are titles, so they are in the
  // heading face. A row header takes the header's size and weight and keeps the
  // table's face (table.module.css): it is a name among the row's values.
  "caption-font": "var(--psi-text-heading-14-20-medium)",
  "24-header-font": "var(--psi-text-heading-12-16-medium)",
  "32-header-font": "var(--psi-text-heading-14-20-medium)",
  "40-header-font": "var(--psi-text-heading-14-20-medium)",
  "48-header-font": "var(--psi-text-heading-14-20-medium)",
  // D174: how far the selection checkbox's label reaches past its 18px box
  // (16px plus its line on each side) on every side, given back as a negative
  // margin so the box does not move. At 24 the label is then exactly the row's
  // height, a 24 × 24 target; the taller rows leave it at the box.
  "24-select-hit-inset": "calc((var(--psi-table-24-row-height) - var(--psi-space-16)) / 2 - var(--psi-border-width))",
  "32-select-hit-inset": "0px",
  "40-select-hit-inset": "0px",
  "48-select-hit-inset": "0px",
  // D174: the label's vertical-align. On the baseline, a checked or mixed box
  // sits up to 3px off an empty one (its mark gives it a baseline), which at
  // 24 would push the row-high label into the next row. Middle puts every box
  // in the same place; the taller rows keep the baseline they have today.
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
  // D194: the space text that wraps keeps from the row's lines, the line's own
  // pixel counted. A row with one line has more than this from its height, and
  // so has one holding a control or a mark 8px under it, so neither grows.
  "24-cell-padding-y": "calc(var(--psi-space-2) - var(--psi-border-width))",
  "32-cell-padding-y": "calc(var(--psi-space-4) - var(--psi-border-width))",
  "40-cell-padding-y": "calc(var(--psi-space-4) - var(--psi-border-width))",
  "48-cell-padding-y": "calc(var(--psi-space-4) - var(--psi-border-width))",
  // D194: a market's cells. The inks and tints are gated on every row surface
  // and on each other in src/direction.ts.
  "up-fg": "var(--psi-fg-up)",
  "down-fg": "var(--psi-fg-down)",
  "buy-fg": "var(--psi-fg-buy)",
  "sell-fg": "var(--psi-fg-sell)",
  "flash-up-bg": "var(--psi-fill-tint-up)",
  "flash-down-bg": "var(--psi-fill-tint-down)",
  // D200: the button that opens a row, on every row surface. Its hover is a step
  // over the row's own.
  "expand-fg": "var(--psi-fg-secondary)",
  "expand-bg-hover": "var(--psi-fill-neutral4)",
  // Less above than below: the row's own room is above.
  "detail-padding-block-start": "var(--psi-space-4)",
  "detail-padding-block-end": "var(--psi-space-16)",
  // How long a flash takes to fade once it has been held.
  "flash-duration": "var(--psi-motion-emphasis-duration)",
  "flash-ease": "var(--psi-motion-emphasis-ease)",
  "bar-bg": "var(--psi-fill-neutral6)",
  "bar-up-bg": "var(--psi-fill-tint-up)",
  "bar-down-bg": "var(--psi-fill-tint-down)",
  "bar-buy-bg": "var(--psi-fill-tint-buy)",
  "bar-sell-bg": "var(--psi-fill-tint-sell)",
};
