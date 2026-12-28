import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(import.meta.dirname, "table.module.css"), "utf8");
/** The declarations of the first rule whose selector list is exactly `selector`. */
const rule = (selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, "m").exec(css)?.[1] ?? "";
};

describe("table.module.css (D126)", () => {
  it("uses the separate border model, so the border follows the radius", () => {
    const table = rule(".table");
    expect(table).toMatch(/border-collapse:\s*separate/);
    expect(table).toMatch(/border-spacing:\s*0/);
    expect(table).toMatch(/border-radius:\s*var\(--psi-table-radius\)/);
    expect(table).toMatch(/--_psi-table-corner:\s*calc\(var\(--psi-table-radius\)\s*-\s*var\(--psi-border-width\)\)/);
    expect(css).not.toMatch(/border-collapse:\s*collapse/);
  });

  it("drops the bottom border where it would double the table's own", () => {
    expect(rule(".body:last-of-type > .row:last-child > *")).toMatch(/border-bottom:\s*0/);
    expect(rule(".table:not(:has(> .body > .row)) > .head > .row:last-child > *")).toMatch(/border-bottom:\s*0/);
  });

  it("rounds the four corner cells with the inner radius", () => {
    expect(css).toMatch(/border-start-start-radius:\s*var\(--_psi-table-corner\)/);
    expect(css).toMatch(/border-start-end-radius:\s*var\(--_psi-table-corner\)/);
    expect(css).toMatch(/border-end-start-radius:\s*var\(--_psi-table-corner\)/);
    expect(css).toMatch(/border-end-end-radius:\s*var\(--_psi-table-corner\)/);
  });

  it("paints row states on the cells, not the tr, at specificity 0", () => {
    expect(rule(":where(.row) > *")).toMatch(/background:\s*var\(--psi-table-row-bg\)/);
    expect(rule(":where(.body > .row:hover) > *")).toMatch(/var\(--psi-table-row-bg-hover\)/);
    expect(rule(":where(.row[data-selected]) > *")).toMatch(/var\(--psi-table-row-bg-selected\)/);
    expect(rule(":where(.body > .row[data-selected]:hover) > *")).toMatch(/var\(--psi-table-row-bg-selected\)/);
    expect(rule(".row")).toBe("");
    for (const m of css.matchAll(/([^{}]+)\{[^}]*--psi-table-row-bg[^}]*\}/g)) {
      expect(m[1].replace(/\/\*[\s\S]*?\*\//g, "").trim()).toMatch(/^:where\(/);
    }
  });

  it("keeps the sticky header's own background over the row-state rules", () => {
    expect(rule(".sticky > :where(.head) > * > .headerCell")).toMatch(/background:\s*var\(--psi-table-bg\)/);
  });

  it("limits last-row and corner rules to the last or first body, and keeps :has() rules apart", () => {
    expect(css).not.toMatch(/\.body \.row:(last|first)-child/);
    for (const m of css.matchAll(/([^{}]+)\{/g)) {
      const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, "");
      // A comma inside the parentheses is one selector's own list.
      let flat = sel;
      while (/\([^()]*\)/.test(flat)) flat = flat.replace(/\([^()]*\)/g, "");
      if (sel.includes(":has(")) expect(flat.includes(","), sel).toBe(false);
    }
  });

  it("draws the sticky header's edge with its border, not a box-shadow", () => {
    expect(rule(".sticky > .head")).toMatch(/position:\s*sticky/);
    // The one there is lifts a header cell that is dragged (D222).
    expect(css.match(/box-shadow:[^;]*/g)).toEqual(["box-shadow: var(--psi-table-drag-shadow)"]);
  });

  it("moves the frame to the container and zeroes the table's own", () => {
    const container = rule(".container");
    expect(container).toMatch(/overflow:\s*auto/);
    expect(container).toMatch(/border:\s*var\(--psi-border-width\) solid var\(--psi-table-border\)/);
    expect(container).toMatch(/border-radius:\s*var\(--psi-table-radius\)/);
    const inner = rule(".container > .table");
    expect(inner).toMatch(/border:\s*0/);
    expect(inner).toMatch(/--_psi-table-corner:\s*0px/);
  });

  it("keeps a numeric body cell on one line", () => {
    expect(rule(".cell[data-numeric]")).toMatch(/white-space:\s*nowrap/);
  });
});

describe("table.module.css follow-ups (D128)", () => {
  const LAST = ".body:not(:has(~ .body > .row)) > .row:last-child";
  const FIRST = ".table:not(:has(> .head)) > .body:not(.body:has(> .row) ~ .body) > .row:first-child";

  it("drops the bottom border on the last body that has rows, not only the last body", () => {
    expect(rule(`${LAST} > *`)).toMatch(/border-bottom:\s*0/);
  });

  it("rounds the bottom corners of the last body that has rows", () => {
    expect(rule(`${LAST} > :first-child`)).toMatch(/border-end-start-radius:\s*var\(--_psi-table-corner\)/);
    expect(rule(`${LAST} > :last-child`)).toMatch(/border-end-end-radius:\s*var\(--_psi-table-corner\)/);
  });

  it("rounds the top corners of the first body that has rows when there is no head", () => {
    expect(rule(`${FIRST} > :first-child`)).toMatch(/border-start-start-radius:\s*var\(--_psi-table-corner\)/);
    expect(rule(`${FIRST} > :last-child`)).toMatch(/border-start-end-radius:\s*var\(--_psi-table-corner\)/);
  });

  it("keeps the D126 rules for an engine without :has()", () => {
    expect(rule(".body:last-of-type > .row:last-child > *")).toMatch(/border-bottom:\s*0/);
    expect(rule(".body:last-of-type > .row:last-child > :first-child")).toMatch(/border-end-start-radius/);
  });

  it("keeps a sticky header's measured size clear at the container's top", () => {
    expect(rule(".container")).toMatch(/scroll-padding-block-start:\s*var\(--_psi-table-head-size,\s*0px\)/);
  });

  it("does not hand that size down to the cells, or writing it lays every one of them out again (D212)", () => {
    expect(rule("@property --_psi-table-head-size")).toMatch(/inherits:\s*false/);
  });
});


describe("table.module.css size ramp (D174)", () => {
  it("gives every size its row, inset and fonts, and the default row the default tokens", () => {
    for (const n of ["24", "32", "40", "48", "default"]) {
      const row = rule(`.table[data-size="${n}"] > * > * > .cell, .table[data-size="${n}"] > * > * > .headerCell`);
      expect(row).toContain(`height: var(--psi-table-${n}-row-height)`);
      expect(row).toContain(`padding-inline: var(--psi-table-${n}-cell-padding-x)`);
      expect(rule(`.table[data-size="${n}"] > .caption`)).toContain(`padding-inline: var(--psi-table-${n}-cell-padding-x)`);
    }
    // An explicit size keeps its own text inside a compact region.
    for (const n of ["24", "32", "40", "48"]) {
      expect(rule(`.table[data-size="${n}"]`)).toContain(`font: var(--psi-table-${n}-font)`);
      expect(rule(`.table[data-size="${n}"] > * > * > :where(.headerCell, .rowHeader)`)).toContain(
        `font: var(--psi-table-${n}-header-font)`,
      );
    }
  });

  it("reads the default fonts on the base rules, and leaves the caption's alone", () => {
    expect(rule(".table")).toContain("font: var(--psi-table-default-font)");
    expect(rule(".headerCell")).toContain("font: var(--psi-table-default-header-font)");
    expect(rule(".rowHeader")).toContain("font: var(--psi-table-default-header-font)");
    expect(rule(".caption")).toContain("font: var(--psi-table-caption-font)");
    expect(rule(".captionDetail")).toContain("font: var(--psi-text-12-16-regular)");
  });

  it("keeps a row header in the table's face, after every rule that sets its font (D195)", () => {
    expect(rule(".table .rowHeader")).toMatch(/^\s*font-family:\s*inherit;\s*$/);
    const at = css.indexOf(".table .rowHeader {");
    for (const n of ["24", "32", "40", "48"]) {
      // A class and an attribute: the same specificity, so the later one wins.
      expect(css.indexOf(`.table[data-size="${n}"] > * > * > :where(.headerCell, .rowHeader)`)).toBeLessThan(at);
    }
  });

  it("keeps a numeric header's tabular figures at every size: the size's font rule ties the numeric rule, which comes after it", () => {
    const numeric = rule(".cell[data-numeric], .headerCell[data-numeric]");
    expect(numeric).toContain("font-variant-numeric: var(--psi-font-variant-numeric)");
    expect(numeric).toContain("text-align: end");
    const at = css.indexOf(".cell[data-numeric],\n.headerCell[data-numeric]");
    for (const n of ["24", "32", "40", "48"]) {
      // class + attribute, the numeric rule's own specificity: not .headerCell after it (0,3,0).
      expect(css).not.toContain(`.table[data-size="${n}"] > * > * > .headerCell,\n.table[data-size="${n}"] > * > * > .rowHeader`);
      expect(css.indexOf(`.table[data-size="${n}"] > * > * > :where(.headerCell, .rowHeader)`)).toBeLessThan(at);
    }
    // Every other rule that sets `font` on a cell is a single class, below the numeric rule.
    for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, "").trim();
      if (/(^|\s)font:/.test(m[2]) && /\.(headerCell|rowHeader|cell)\b/.test(sel) && !sel.includes(":where(")) {
        expect(sel).toMatch(/^\.(headerCell|rowHeader)$/);
      }
    }
  });

  it("keeps the checkbox column's override after every size row's cell rule", () => {
    const select = css.indexOf(".table[data-size] > * > * > .selectCell");
    for (const n of ["24", "32", "40", "48", "default"]) {
      expect(css.lastIndexOf(`.table[data-size="${n}"] > * > * > .cell`)).toBeLessThan(select);
    }
  });

  it("grows the checkbox's label by its row's inset, gives it back as a margin, and aligns it by its row's token", () => {
    for (const n of ["24", "32", "40", "48", "default"]) {
      const label = rule(`.table[data-size="${n}"] > * > * > .selectCell > label`);
      expect(label).toContain(`padding: var(--psi-table-${n}-select-hit-inset)`);
      expect(label).toContain(`margin: calc(var(--psi-table-${n}-select-hit-inset) * -1)`);
      expect(label).toContain(`vertical-align: var(--psi-table-${n}-select-align)`);
    }
    expect(css).not.toMatch(/(?:^|\})\s*\.selectCell > label\s*\{/m);
  });
});

describe("table.module.css columns and headers (D181)", () => {
  it("fixes the layout only under .fixed, and breaks a long word inside its cell there", () => {
    expect(rule(".fixed")).toMatch(/table-layout:\s*fixed/);
    expect(rule(".fixed > * > * > .cell, .fixed > * > * > .headerCell")).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rule(".table")).not.toMatch(/table-layout/);
  });

  it("gives the checkbox column the box and its inset in a fixed layout, at every size", () => {
    const base = css.indexOf(".table[data-size] > * > * > .selectCell");
    for (const n of ["24", "32", "40", "48", "default"]) {
      expect(rule(`.fixed[data-size="${n}"] > * > * > .selectCell`)).toContain(
        `width: calc(var(--psi-table-${n}-cell-padding-x) + 18px)`,
      );
      expect(css.indexOf(`.fixed[data-size="${n}"] > * > * > .selectCell`)).toBeGreaterThan(base);
    }
  });

  it("sticks the header as one piece, so a second row stays under the first", () => {
    expect(rule(".sticky > .head")).toMatch(/inset-block-start:\s*0/);
    expect(rule(".sticky > :where(.head) > * > .headerCell")).not.toMatch(/position/);
  });

  it("gives a header cell spanning two rows the bottom edge when there are no body rows", () => {
    const SPAN = '.table:not(:has(> .body > .row)) > .head > .row:first-child:nth-last-child(2) > [rowspan]:not([rowspan="1"])';
    expect(rule(SPAN)).toMatch(/border-bottom:\s*0/);
    expect(rule(`${SPAN}:first-child`)).toMatch(/border-end-start-radius:\s*var\(--_psi-table-corner\)/);
  });
});

describe("table.module.css rows that open, nesting and paper (D200)", () => {
  const selectors = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith("@"));

  it("reaches into a table by child combinators only, so a nested table keeps its own", () => {
    // The two that mean to reach a nested one: its fresh start, and a nested container's.
    const meant = [":where(.cell, .detailCell) .table", ".container .container", ".table .rowHeader"];
    // And the cursor of a drag, over that of everything the pointer passes (D222).
    for (const selector of selectors) {
      if (meant.includes(selector) || /data-psi-table-dragging="(width|order)"\]\)? \*$/.test(selector)) continue;
      let flat = selector;
      while (/\([^()]*\)/.test(flat)) flat = flat.replace(/\([^()]*\)/g, "");
      for (const one of flat.split(",")) {
        expect(one.trim().replace(/\s*[>~+]\s*/g, ">"), selector).not.toMatch(/\s/);
      }
    }
  });

  it("asks nothing of the page's root by what is in it: every page with these styles would pay for it", () => {
    // `:root:has(…) *` made a chart of 1,000 rows block the page for 0.8 s, not 0.1 (D222).
    expect(selectors.filter((s) => /(^|[\s,])(:root|html|body)[^\s>]*:has\(/.test(s))).toEqual([]);
  });

  it("starts a nested table's text afresh", () => {
    const nested = rule(":where(.cell, .detailCell) .table");
    expect(nested).toMatch(/text-align:\s*start/);
    expect(nested).toMatch(/white-space:\s*normal/);
    expect(nested).toMatch(/overflow-wrap:\s*normal/);
  });

  it("does not count a detail's width, and keeps it in view", () => {
    const detail = rule(".detail");
    expect(detail).toMatch(/contain:\s*inline-size/);
    expect(detail).toMatch(/position:\s*sticky/);
    expect(detail).toContain("--_psi-table-view-size");
  });

  it("gives the open button a 24px target that adds nothing to a 24 row", () => {
    const button = rule(".expandButton");
    expect(button).toMatch(/inline-size:\s*24px/);
    expect(button).toMatch(/block-size:\s*24px/);
    expect(button).toMatch(/margin-block:\s*-1px/);
  });

  it("holds hidden text in the cells", () => {
    expect(rule(".container")).toMatch(/position:\s*relative/);
  });

  it("prints whole", () => {
    const print = css.slice(css.indexOf("@media print"));
    expect(print).toMatch(/\.container\s*\{[^}]*max-block-size:\s*none !important[^}]*overflow:\s*visible/);
    expect(print).toMatch(/\.sticky > \.head,\s*\.captionSticky,\s*\.detail\s*\{\s*position:\s*static/);
  });
});

describe("table.module.css pinned columns and grid keys (D220)", () => {
  it("has a rule for each of the eight cells that can be held", () => {
    for (let n = 1; n <= 8; n++) {
      expect(css).toContain(`.table[data-psi-table-pinned="${n}"] > .body > .row:not(.detailRow) > :nth-child(-n + ${n})`);
      expect(rule(`.table[data-psi-table-pinned] > .body > .row > :nth-child(${n}), .table[data-psi-table-pinned] > .head > .row > [data-psi-table-pinned~="${n}"]`)).toContain(
        `inset-inline-start: var(--_psi-table-pin-${n})`,
      );
    }
  });

  it("hands neither the width nor a cell's tint down, as with the header's height (D212)", () => {
    expect(rule("@property --_psi-table-pin-size")).toMatch(/inherits:\s*false/);
    expect(rule("@property --_psi-table-tint")).toMatch(/inherits:\s*false/);
    expect(rule("@property --_psi-table-least")).toMatch(/inherits:\s*false/);
    expect(rule(".container")).toMatch(/scroll-padding-inline-start:\s*var\(--_psi-table-pin-size,\s*0px\)/);
  });

  it("counts the container's border in its height", () => {
    expect(rule(".container")).toMatch(/box-sizing:\s*border-box/);
  });
});

describe("the ground of a row (D239)", () => {
  it("is registered as a colour that its cells inherit, so a transition can fade it", () => {
    const property = rule("@property --psi-table-row-bg");
    expect(property).toMatch(/syntax:\s*"<color>"/);
    expect(property).toMatch(/inherits:\s*true/);
    expect(property).toMatch(/initial-value:\s*transparent/);
  });
});
