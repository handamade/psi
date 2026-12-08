# `Meter`, `PointTooltip` and `TabsBar` (D165) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three parts in `@handamade/psi-react` that a chart needs and that are not charts: `Meter` (a value against a limit or a goal), `PointTooltip` (a tooltip at an x,y point) and `TabsBar` (a row that holds a tab list beside a title).

**Architecture:** `Meter` is a new folder with its own `--psi-meter-*` tokens. `PointTooltip` lives in `Tooltip/` and shares `tooltip.module.css` and the `--psi-tooltip-*` tokens. `TabsBar` lives in `Tabs/`, shares `tabs.module.css` and gains one token, `--psi-tabs-bar-gap`. All three are registered in the manifest, the a11y metadata, the docs pages and the MCP's slot contracts.

**Tech Stack:** React 19 (ref as a prop), CSS Modules, the TypeScript token build, vitest with Testing Library and axe, Storybook, Playwright `vr` in CI.

Spec: `docs/superpowers/specs/2026-12-07-d165-meter-point-tooltip-tabs-bar-design.md`. Read it before Task 1.

## Global Constraints

- Node 24: `source ~/.nvm/nvm.sh && nvm use` in the worktree before the first `pnpm` command.
- Work in the worktree `.claude/worktrees/d165-meter-point-tooltip` on branch `d165-meter-point-tooltip`. Never `cd` to the main checkout: other sessions use it.
- Component CSS binds `var(--psi-<component>-*)` or a global scale only. No literal colours, except the forced-colours system colours. Borders take `var(--psi-border-width)`. `outline` is reserved for `:focus-visible`.
- A component-token key that ends in `-fg` binds text properties (`color`), `-bg` binds surfaces and `-border` binds borders, including `box-shadow` (D46). The stylelint plugin enforces this.
- Sizes are px numbers. There is no S/M/L, and `Meter` has no size prop.
- Nothing in the repo names the request register, an id from it, or a consumer. Decisions are cited as D-numbers only.
- The component count goes from 62 to 65: `Meter`, `PointTooltip` and `TabsBar`.
- Never run `pnpm vr` locally. Only the new stories may add `vr` baselines. If an existing baseline moves, stop and show the user.
- The five gates, all of them, before every commit that ends a task from Task 5 on:

  ```bash
  pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
  ```

- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: Tokens: `--psi-meter-*` and `--psi-tabs-bar-gap`

**Files:**
- Create: `packages/tokens/src/components/meter.ts`
- Modify: `packages/tokens/src/components/registry.ts` (import and register `meter`, alphabetical with the others)
- Modify: `packages/tokens/src/components/tabs.ts` (add `bar-gap`)
- Test: `packages/tokens/__tests__/meter-tokens.test.ts`

**Interfaces:**
- Produces: `componentVars.meter` with the keys `label-fg`, `value-fg`, `track-bg`, `track-border`, `ok-fg`, `near-fg`, `over-fg`, `filling-fg`, `reached-fg`, `height`, `radius`. In CSS they are `--psi-meter-<key>`. Also `componentVars.tabs["bar-gap"]`, which is `--psi-tabs-bar-gap` in CSS.

**Why the fills are `-fg` keys:** the fills are the `fg*` status tokens, because `fillWarning` measures 1.63 against the track. An `-fg` key may only bind `color`, so the fill sets `color` and paints `background-color: currentColor`. Then a theme cannot put a surface token on a fill.

- [ ] **Step 1: Write the failing test**

`packages/tokens/__tests__/meter-tokens.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { wcagContrast } from "culori";
import { componentVars } from "../src/components/registry.js";
import { checkOverrideScopes } from "../src/scope-gate.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { assembleCustomerTheme, customerThemes } from "../src/themes/customers/index.js";
import { compositeHex } from "../src/contrast-matrix.js";

const themes = [
  ["light", resolve(lightTheme, defaultPalette, defaultSlots)],
  ["dark", resolve(darkTheme, defaultPalette, defaultSlots)],
  ...Object.entries(customerThemes).map(
    ([name, c]) => [name, resolve(assembleCustomerTheme(c), c.palette, c.slots)] as const,
  ),
] as const;

type Resolved = (typeof themes)[number][1];
const CANVASES = ["bgPrimary", "bgSecondary"] as const;
const FILLS = ["fgSecondary", "fgAccent", "fgSuccess", "fgWarning", "fgDanger"] as const;

/** A token painted over `base`, composited when it is translucent. */
const over = (r: Resolved, token: string, base: string) => {
  const t = r[token as keyof Resolved] as { hex: string; oklch: { alpha?: number } };
  return compositeHex(t.hex, t.oklch.alpha ?? 1, base);
};

describe("meter tokens (D165)", () => {
  it("declares the meter tokens with their defaults", () => {
    expect(componentVars.meter).toEqual({
      "label-fg": "var(--psi-fg-primary)",
      "value-fg": "var(--psi-fg-secondary)",
      "track-bg": "var(--psi-fill-neutral4)",
      "track-border": "var(--psi-border-control)",
      "ok-fg": "var(--psi-fg-secondary)",
      "near-fg": "var(--psi-fg-warning)",
      "over-fg": "var(--psi-fg-danger)",
      "filling-fg": "var(--psi-fg-accent)",
      "reached-fg": "var(--psi-fg-success)",
      height: "8px",
      radius: "var(--psi-radius-full)",
    });
  });

  it("the shipped defaults pass the scope gate", () => {
    const overrides = Object.fromEntries(
      Object.entries(componentVars.meter).map(([k, v]) => [`meter-${k}`, v]),
    );
    expect(checkOverrideScopes(overrides, componentVars, lightTheme)).toEqual([]);
  });

  it("the scope gate refuses a surface token on a fill", () => {
    const violations = checkOverrideScopes({ "meter-near-fg": "var(--psi-fill-warning)" }, componentVars, lightTheme);
    expect(violations).toHaveLength(1);
    expect(violations[0].token).toBe("fillWarning");
  });

  // WCAG 1.4.11: the fill and the track's outline are what show the amount.
  describe.each(themes)("in %s", (_name, r) => {
    it.each(CANVASES)("on %s, the outline shows the track at 3:1 or better", (canvas) => {
      const base = r[canvas].hex;
      const track = over(r, "fillNeutral4", base);
      expect(wcagContrast(over(r, "borderControl", track), base)).toBeGreaterThanOrEqual(3);
    });

    it.each(CANVASES)("on %s, every fill clears 3:1 against the track and the canvas", (canvas) => {
      const base = r[canvas].hex;
      const track = over(r, "fillNeutral4", base);
      for (const fill of FILLS) {
        const painted = over(r, fill, track);
        expect(wcagContrast(painted, track), `${fill} on the track`).toBeGreaterThanOrEqual(3);
        expect(wcagContrast(painted, base), `${fill} on ${canvas}`).toBeGreaterThanOrEqual(3);
      }
    });
  });
});

describe("tabs bar token (D165)", () => {
  it("spaces the bar's items by space-12", () => {
    expect(componentVars.tabs["bar-gap"]).toBe("var(--psi-space-12)");
  });
});
```

- [ ] **Step 2: Run it and watch it fail**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/meter-tokens.test.ts`
Expected: FAIL. `componentVars.meter` is undefined and `bar-gap` is missing.

- [ ] **Step 3: Add the tokens**

`packages/tokens/src/components/meter.ts`:

```ts
/** Meter component tokens (--psi-meter-*) — D165. Pure indirection onto the
 * semantic layer.
 *
 * The fills are the fg* status tokens, never the fill* ones: fillWarning
 * measured 1.63:1 against the track in the light theme, under WCAG 1.4.11's
 * 3:1. They are -fg keys, so they bind `color`, and the fill paints
 * `background-color: currentColor`. A theme cannot put a surface on them.
 *
 * The track is fillNeutral4, 1.10:1 on the canvas, so its end cannot be seen.
 * A 1px borderControl outline, an inset box-shadow, shows its extent.
 * meter-tokens.test.ts measures every fill and the outline per theme, on
 * bgPrimary and bgSecondary. No pair joins wcagAAPairs, so the pinned pair
 * count does not move.
 *
 * The fill's width is not a token: the component sets --psi-meter-ratio
 * (0 to 1) inline, a hook like --psi-pagination-digits. */
export const meterVars: Record<string, string> = {
  "label-fg": "var(--psi-fg-primary)",
  "value-fg": "var(--psi-fg-secondary)",
  "track-bg": "var(--psi-fill-neutral4)",
  "track-border": "var(--psi-border-control)",
  // A limit below its warning share: neutral, so a list of budgets spends no
  // accent and the warning levels stand out.
  "ok-fg": "var(--psi-fg-secondary)",
  "near-fg": "var(--psi-fg-warning)",
  "over-fg": "var(--psi-fg-danger)",
  // A goal is something to reach, so it fills in the accent.
  "filling-fg": "var(--psi-fg-accent)",
  "reached-fg": "var(--psi-fg-success)",
  height: "8px",
  radius: "var(--psi-radius-full)",
};
```

In `registry.ts`, add `import { meterVars } from "./meter.js";` beside the other imports and `meter: meterVars,` in the map, in alphabetical order.

In `tabs.ts`, add this line after `"list-border"`, and add one sentence to the file's comment: `bar-gap (D165) spaces TabsBar's items; geometry, so outside both D46 gates.`

```ts
  "bar-gap": "var(--psi-space-12)",
```

- [ ] **Step 4: Run the test and the whole token suite**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/meter-tokens.test.ts`
Expected: PASS. The lowest outline is about 3.47, and the lowest fill against the track is about 4.64 (`fgSecondary`).

Run: `pnpm --filter @handamade/psi-tokens build && pnpm --filter @handamade/psi-tokens test`
Expected: PASS. If a snapshot or an emitted-CSS count names the new tokens, update it to include them, and change nothing else.

- [ ] **Step 5: Commit**

```bash
git add packages/tokens/src/components/meter.ts packages/tokens/src/components/registry.ts packages/tokens/src/components/tabs.ts packages/tokens/__tests__/meter-tokens.test.ts
git commit -m "feat(tokens): --psi-meter-* and --psi-tabs-bar-gap (D165)"
```

Add any snapshot you updated in Step 4 to the same commit.

---

### Task 2: `Meter`

**Files:**
- Create: `packages/react/src/Meter/Meter.tsx`, `meter.module.css`, `Meter.test.tsx`, `Meter.stories.tsx`
- Modify: `packages/react/src/index.ts`, `packages/react/scripts/emit-manifest.ts` (`COMPONENTS`), `packages/react/src/a11y-meta.ts`, `packages/react/src/a11y.axe.test.tsx`
- Create: `packages/docs/examples/meter/basic.tsx`, `packages/docs/specimens/meter.tsx`
- Modify: `packages/docs/src/pages.ts`

**Interfaces:**
- Consumes: the `--psi-meter-*` tokens from Task 1.
- Produces: `Meter`, `MeterProps`, `MeterKind` (`"limit" | "goal"`), exported from the package root.

**As the spec says:** `role="meter"` sits on the root, not the track. The meter role's children are presentational, so the label and `valueText` are read once, as the meter's name and value, and not again as loose text before it. The track is always `aria-hidden`. With an invalid `max`, the root has no role, and the label and `valueText` read as plain text.

- [ ] **Step 1: Write the failing tests**

`packages/react/src/Meter/Meter.test.tsx`:

```tsx
import { createRef } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { Meter } from "./Meter.js";

const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
const ratio = (c: HTMLElement) =>
  (c.querySelector("[aria-hidden='true']") as HTMLElement).style.getPropertyValue("--psi-meter-ratio");

afterEach(() => vi.restoreAllMocks());

describe("Meter (D165): levels", () => {
  it.each([
    [449, "ok"],
    [450, "near"],
    [500, "near"],
    [501, "over"],
  ])("a limit: %i of 500 is %s", (value, level) => {
    const { container } = render(<Meter label="Groceries" value={value} max={500} />);
    expect(root(container)).toHaveAttribute("data-level", level);
  });

  it.each([
    [1999, "filling"],
    [2000, "reached"],
    [2500, "reached"],
  ])("a goal: %i of 2000 is %s", (value, level) => {
    const { container } = render(<Meter kind="goal" label="Holiday fund" value={value} max={2000} />);
    expect(root(container)).toHaveAttribute("data-level", level);
  });

  it("takes a custom warnAt", () => {
    const { container, rerender } = render(<Meter label="Fuel" value={374} max={500} warnAt={0.75} />);
    expect(root(container)).toHaveAttribute("data-level", "ok");
    rerender(<Meter label="Fuel" value={375} max={500} warnAt={0.75} />);
    expect(root(container)).toHaveAttribute("data-level", "near");
  });

  it("a negative value is ok, or filling for a goal, with an empty bar", () => {
    const { container, rerender } = render(<Meter label="Groceries" value={-20} max={500} />);
    expect(root(container)).toHaveAttribute("data-level", "ok");
    expect(ratio(container)).toBe("0");
    rerender(<Meter kind="goal" label="Fund" value={-20} max={500} />);
    expect(root(container)).toHaveAttribute("data-level", "filling");
  });
});

describe("Meter (D165): the bar", () => {
  it("fills value / max of the track, capped at 1", () => {
    const { container, rerender } = render(<Meter label="Groceries" value={340} max={500} />);
    expect(ratio(container)).toBe("0.68");
    rerender(<Meter label="Groceries" value={540} max={500} />);
    expect(ratio(container)).toBe("1");
  });
});

describe("Meter (D165): accessibility", () => {
  it("is a meter named by its label, with the range and the text", () => {
    render(<Meter label="Groceries" value={340} max={500} valueText="€340 of €500" />);
    const meter = screen.getByRole("meter", { name: "Groceries" });
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "500");
    expect(meter).toHaveAttribute("aria-valuenow", "340");
    expect(meter).toHaveAttribute("aria-valuetext", "€340 of €500");
  });

  it("clamps aria-valuenow to the range, and keeps the text true", () => {
    const { rerender } = render(<Meter label="Groceries" value={540} max={500} valueText="€540 of €500" />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "500");
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "€540 of €500");
    rerender(<Meter label="Groceries" value={-20} max={500} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "0");
  });

  it("defaults valueText to `value of max`, shown and spoken", () => {
    render(<Meter label="Seats" value={3} max={8} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "3 of 8");
    expect(screen.getByText("3 of 8")).toBeInTheDocument();
  });

  it("hides the track from assistive tech", () => {
    const { container } = render(<Meter label="Seats" value={3} max={8} />);
    expect(container.querySelectorAll("[aria-hidden='true']")).toHaveLength(1);
  });

  it("forwards ref and className to the root", () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<Meter ref={ref} className="mine" label="Seats" value={3} max={8} />);
    expect(ref.current).toBe(root(container));
    expect(root(container)).toHaveClass("mine");
  });
});

describe("Meter (D165): invalid input", () => {
  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])("max of %s warns, and renders no meter and an empty bar", (max) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(<Meter label="Seats" value={3} max={max} valueText="3 seats" />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi Meter: max"));
    expect(screen.queryByRole("meter")).toBeNull();
    expect(ratio(container)).toBe("0");
    expect(screen.getByText("Seats")).toBeInTheDocument();
    expect(screen.getByText("3 seats")).toBeInTheDocument();
  });

  it.each([0, 1.2])("warnAt of %s warns and falls back to 0.9", (warnAt) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(<Meter label="Groceries" value={450} max={500} warnAt={warnAt} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi Meter: warnAt"));
    expect(root(container)).toHaveAttribute("data-level", "near");
  });

  it("warnAt of exactly 1 is valid", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(<Meter label="Groceries" value={499} max={500} warnAt={1} />);
    expect(warn).not.toHaveBeenCalled();
    expect(root(container)).toHaveAttribute("data-level", "ok");
  });
});
```

- [ ] **Step 2: Run them and watch them fail**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Meter`
Expected: FAIL, because `./Meter.js` does not exist.

- [ ] **Step 3: Write the component and its CSS**

`packages/react/src/Meter/Meter.tsx`:

```tsx
import { useEffect, useId } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import styles from "./meter.module.css";

export type MeterKind = "limit" | "goal";
type MeterLevel = "ok" | "near" | "over" | "filling" | "reached";

export interface MeterProps {
  /** Names the meter. Shown above the bar, at the start. */
  label: ReactNode;
  /** The amount. */
  value: number;
  /** The limit or the goal. Must be finite and above 0; otherwise development
   * builds warn, and the bar renders empty and is no meter. */
  max: number;
  /** `limit`: reaching `max` is bad, as in a budget. `goal`: reaching it is
   * good, as in savings. @default "limit" */
  kind?: MeterKind;
  /** `limit` only. The share of `max` where the warning starts, above 0 and at
   * most 1. @default 0.9 */
  warnAt?: number;
  /** Shown at the end of the label row, and read as the meter's value. Psi
   * does not format money: pass the words, such as "€340 of €500". Say the
   * limit, so an over-limit value reads as over without the colour
   * (WCAG 1.4.1). @default `${value} of ${max}` */
  valueText?: string;
  className?: string;
  /** Forwarded ref to the root `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

const DEFAULT_WARN_AT = 0.9;

/** Boundaries are inclusive as written: 450 of 500 is near, and 500 of 500
 * is near for a limit and reached for a goal. */
function levelOf(ratio: number, kind: MeterKind, warnAt: number): MeterLevel {
  if (kind === "goal") return ratio >= 1 ? "reached" : "filling";
  if (ratio > 1) return "over";
  return ratio >= warnAt ? "near" : "ok";
}

/** A value against a limit or a goal (D165), such as €340 of a €500 budget.
 * A limit is neutral until `warnAt`, warning from there to `max`, and danger
 * past it. A goal fills in the accent and turns success at `max`. The root is
 * `role="meter"`, named by the label, with `valueText` as its value. It is not
 * progress through a task. */
export function Meter({
  label,
  value,
  max,
  kind = "limit",
  warnAt = DEFAULT_WARN_AT,
  valueText,
  className,
  ref,
}: MeterProps) {
  const labelId = useId();
  const validMax = Number.isFinite(max) && max > 0;
  const validWarnAt = Number.isFinite(warnAt) && warnAt > 0 && warnAt <= 1;

  useEffect(() => {
    if (validMax || process.env.NODE_ENV === "production") return;
    console.warn(
      `Psi Meter: max must be a finite number above 0; got ${max}. ` +
        `The bar renders empty and is hidden from assistive tech.`,
    );
  }, [validMax, max]);

  useEffect(() => {
    if (validWarnAt || process.env.NODE_ENV === "production") return;
    console.warn(`Psi Meter: warnAt must be above 0 and at most 1; got ${warnAt}. Using ${DEFAULT_WARN_AT}.`);
  }, [validWarnAt, warnAt]);

  const ratio = validMax && Number.isFinite(value) ? value / max : 0;
  const level = levelOf(ratio, kind, validWarnAt ? warnAt : DEFAULT_WARN_AT);
  const fill = Math.min(Math.max(ratio, 0), 1);
  const text = valueText ?? `${value} of ${max}`;

  const meterAttrs: HTMLAttributes<HTMLDivElement> = validMax
    ? {
        role: "meter",
        "aria-labelledby": labelId,
        "aria-valuemin": 0,
        "aria-valuemax": max,
        "aria-valuenow": Math.min(Math.max(value, 0), max),
        "aria-valuetext": text,
      }
    : {};

  return (
    <div
      ref={ref}
      className={[styles.meter, className].filter(Boolean).join(" ")}
      data-level={level}
      {...meterAttrs}
    >
      <div className={styles.header}>
        <span id={labelId} className={styles.label}>
          {label}
        </span>
        <span className={styles.value}>{text}</span>
      </div>
      <div className={styles.track} aria-hidden="true" style={{ "--psi-meter-ratio": fill } as CSSProperties}>
        <div className={styles.fill} />
      </div>
    </div>
  );
}
```

`packages/react/src/Meter/meter.module.css`:

```css
/* packages/react/src/Meter/meter.module.css — D165. Colours alias the
   semantic layer in packages/tokens/src/components/meter.ts. --psi-meter-ratio
   is not a token: the component sets it inline, 0 to 1. */

.meter {
  display: flex;
  flex-direction: column;
  gap: var(--psi-space-6);
  min-inline-size: 0;
}

.header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  column-gap: var(--psi-space-8);
}

.label {
  color: var(--psi-meter-label-fg);
  font: var(--psi-text-14-20-medium);
}

.value {
  color: var(--psi-meter-value-fg);
  font: var(--psi-text-12-16-regular);
  font-variant-numeric: var(--psi-font-variant-numeric);
}

/* fillNeutral4 is 1.10:1 on the canvas, so an inset 1px outline shows the
   track's extent at 3:1 or better (meter-tokens.test.ts). */
.track {
  box-sizing: border-box;
  overflow: hidden;
  height: var(--psi-meter-height);
  border-radius: var(--psi-meter-radius);
  background: var(--psi-meter-track-bg);
  box-shadow: inset 0 0 0 var(--psi-border-width) var(--psi-meter-track-border);
}

/* The fill tokens are -fg keys, so they bind color (D46) and the fill paints
   currentColor. */
.fill {
  height: 100%;
  inline-size: calc(var(--psi-meter-ratio, 0) * 100%);
  border-radius: inherit;
  background-color: currentColor;
}

.meter[data-level="ok"] .fill {
  color: var(--psi-meter-ok-fg);
}

.meter[data-level="near"] .fill {
  color: var(--psi-meter-near-fg);
}

.meter[data-level="over"] .fill {
  color: var(--psi-meter-over-fg);
}

.meter[data-level="filling"] .fill {
  color: var(--psi-meter-filling-fg);
}

.meter[data-level="reached"] .fill {
  color: var(--psi-meter-reached-fg);
}

/* Forced colours drop box-shadow and repaint backgrounds. The outline becomes
   a border and the fill paints CanvasText; the level then rests on
   valueText, which WCAG 1.4.1 already asks to say the amount. */
@media (forced-colors: active) {
  .track {
    border: var(--psi-border-width) solid CanvasText;
    box-shadow: none;
  }

  .fill {
    forced-color-adjust: none;
    background-color: CanvasText;
  }
}
```

- [ ] **Step 4: Run the tests and the lint**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Meter`
Expected: PASS.

Run: `pnpm lint`
Expected: PASS. `psi/token-scopes` reads `packages/tokens/dist/scope-map.json`, so Task 1's build must have run. If the rule refuses `box-shadow` for `--psi-meter-track-border`, the token build has not run. Run `pnpm --filter @handamade/psi-tokens build`. Do not rename the key.

- [ ] **Step 5: Register it**

`packages/react/src/index.ts`, after the `Count` exports:

```ts
export { Meter } from "./Meter/Meter.js";
export type { MeterProps, MeterKind } from "./Meter/Meter.js";
```

In `packages/react/scripts/emit-manifest.ts`, add `"Meter",` to `COMPONENTS` after `"Count",`.

In `packages/react/src/a11y-meta.ts`, add this after the `Count` entry:

```ts
  Meter: {
    keyboard: [],
    notes:
      "Not focusable: it reports a value, it is not a control. The root is role=\"meter\", named by the label (aria-labelledby), with aria-valuemin 0, aria-valuemax max, aria-valuenow clamped to the range and aria-valuetext valueText, so an over-limit value still reads true (\"€540 of €500\"). The meter's children are presentational, so the label and valueText are read once. The bar is aria-hidden. With a max that is not finite and above 0 it is no meter: development builds warn, the bar is empty, and the label and valueText read as text. The level shows as colour and in the text; say the limit in valueText so it never rests on colour (WCAG 1.4.1).",
  },
```

In `packages/react/src/a11y.axe.test.tsx`, add `Meter` to the import list. Add these after the `Count` case:

```tsx
  ["Meter limit at each level (D165)", <div><Meter label="Groceries" value={340} max={500} valueText="€340 of €500" /><Meter label="Transport" value={460} max={500} /><Meter label="Dining" value={540} max={500} valueText="€540 of €500, €40 over" /></div>],
  ["Meter goal, filling and reached (D165)", <div><Meter kind="goal" label="Holiday fund" value={1200} max={2000} /><Meter kind="goal" label="Laptop" value={2000} max={2000} /></div>],
```

- [ ] **Step 6: Stories, example, specimen and page**

`packages/react/src/Meter/Meter.stories.tsx`:

```tsx
import type { Meta, StoryObj } from "storybook";
import { Meter } from "./Meter.js";

const meta: Meta<typeof Meter> = { title: "Components/Meter", component: Meter };
export default meta;
type Story = StoryObj<typeof Meter>;

/** A limit at each level: ok in the neutral tone, near from 90% (inclusive),
 * over past the limit with the bar full. */
export const Limit: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, inlineSize: 320 }}>
      <Meter label="Groceries" value={340} max={500} valueText="€340 of €500" />
      <Meter label="Transport" value={450} max={500} valueText="€450 of €500" />
      <Meter label="Rent" value={500} max={500} valueText="€500 of €500" />
      <Meter label="Dining" value={540} max={500} valueText="€540 of €500, €40 over" />
    </div>
  ),
};

/** A goal fills in the accent and turns success when reached. */
export const Goal: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, inlineSize: 320 }}>
      <Meter kind="goal" label="Holiday fund" value={1200} max={2000} valueText="€1,200 of €2,000" />
      <Meter kind="goal" label="Laptop" value={2000} max={2000} valueText="€2,000 of €2,000" />
    </div>
  ),
};

/** The default valueText, and an empty bar. */
export const Defaults: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, inlineSize: 320 }}>
      <Meter label="Seats" value={3} max={8} />
      <Meter label="Refunds" value={0} max={10} />
    </div>
  ),
};
```

`packages/docs/examples/meter/basic.tsx`:

```tsx
import { Meter } from "@handamade/psi-react";

/** Budgets against their limits, and a savings goal. */
export default function MeterBasic() {
  return (
    <div style={{ display: "grid", gap: 16, inlineSize: "20rem" }}>
      <Meter label="Groceries" value={340} max={500} valueText="€340 of €500" />
      <Meter label="Dining" value={540} max={500} valueText="€540 of €500, €40 over" />
      <Meter kind="goal" label="Holiday fund" value={1200} max={2000} valueText="€1,200 of €2,000" />
    </div>
  );
}
```

`packages/docs/specimens/meter.tsx`:

```tsx
import { Meter } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Meter, "kind">;

export default defineSpecimen<P>({
  rows: "kind",
  render: (props) => <Meter label="Groceries" value={460} max={500} valueText="€460 of €500" {...props} />,
});
```

In `packages/docs/src/pages.ts`, add this in alphabetical order by slug:

```ts
  { slug: "meter", title: "Meter", members: ["Meter"] },
```

- [ ] **Step 7: Build and run the react and docs suites**

Run: `pnpm build && pnpm --filter @handamade/psi-react test && pnpm --filter @handamade/psi-docs test`
Expected: PASS. The build regenerates `packages/react/docs/` and adds `Meter.md`. A test that pins the component count (for example `seed-patterns.test.ts`) fails and names 62; leave that until Task 5. If `pnpm --filter @handamade/psi-docs` matches no package, read the name in `packages/docs/package.json`.

- [ ] **Step 8: Commit**

```bash
git add packages/react/src/Meter packages/react/src/index.ts packages/react/scripts/emit-manifest.ts packages/react/src/a11y-meta.ts packages/react/src/a11y.axe.test.tsx packages/react/docs packages/docs/examples/meter packages/docs/specimens/meter.tsx packages/docs/src/pages.ts
git commit -m "feat(react): Meter, a value against a limit or a goal (D165)"
```

---

### Task 3: `PointTooltip`

**Files:**
- Create: `packages/react/src/Tooltip/PointTooltip.tsx`, `PointTooltip.test.tsx`
- Modify: `packages/react/src/Tooltip/tooltip.module.css`, `Tooltip.stories.tsx`
- Modify: `packages/react/src/index.ts`, `packages/react/scripts/emit-manifest.ts` (`COMPONENTS`, `COMPONENT_DIR`), `a11y-meta.ts`, `a11y.axe.test.tsx`
- Create: `packages/docs/examples/tooltip/point.tsx`
- Modify: `packages/docs/src/pages.ts`

**Interfaces:**
- Consumes: the `--psi-tooltip-*` tokens and the `.tooltip` rule in `tooltip.module.css`.
- Produces: `PointTooltip` and `PointTooltipProps`, exported from the package root. `pointTooltipCentre(x, width, containerWidth): number` is exported from `PointTooltip.tsx` for its tests, and not from the root.

The tooltip is a member of the `tooltip` docs page, as `TabList` is of `tabs`. `pages.ts` gives every component folder one page, and `PointTooltip` lives in `Tooltip/`. It still gets its own `packages/react/docs/PointTooltip.md` and its own MCP `get`.

- [ ] **Step 1: Write the failing tests**

`packages/react/src/Tooltip/PointTooltip.test.tsx`:

```tsx
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { PointTooltip, pointTooltipCentre } from "./PointTooltip.js";

const bubble = (c: HTMLElement) => c.querySelector<HTMLElement>("[data-placement]");
const region = (c: HTMLElement) => c.querySelector<HTMLElement>("[aria-live]")!;

afterEach(() => vi.restoreAllMocks());

describe("pointTooltipCentre (D165)", () => {
  it("centres on x when the bubble fits", () => {
    expect(pointTooltipCentre(150, 100, 300)).toBe(150);
  });
  it("stops at the left edge", () => {
    expect(pointTooltipCentre(10, 100, 300)).toBe(50);
  });
  it("stops at the right edge", () => {
    expect(pointTooltipCentre(290, 100, 300)).toBe(250);
  });
  it("starts at the left edge when wider than the container", () => {
    expect(pointTooltipCentre(150, 400, 300)).toBe(200);
  });
});

describe("PointTooltip (D165)", () => {
  it("closed: no bubble, and an empty live region already mounted", () => {
    const { container } = render(<PointTooltip open={false} x={10} y={20}>12 Mar</PointTooltip>);
    expect(bubble(container)).toBeNull();
    expect(region(container)).toHaveAttribute("aria-live", "polite");
    expect(region(container)).toHaveAttribute("aria-atomic", "true");
    expect(region(container)).toHaveClass("psi-sr-only");
    expect(region(container)).toBeEmptyDOMElement();
  });

  it("open: an aria-hidden bubble at the point, above it by default", () => {
    const { container } = render(<PointTooltip open x={120} y={40}>12 Mar</PointTooltip>);
    const b = bubble(container)!;
    expect(b).toHaveAttribute("aria-hidden", "true");
    expect(b).toHaveAttribute("data-placement", "top");
    expect(b.style.left).toBe("120px");
    expect(b.style.top).toBe("40px");
    expect(b).toHaveTextContent("12 Mar");
    expect(b).not.toHaveAttribute("role");
  });

  it("carries placement and className", () => {
    const { container } = render(<PointTooltip open x={0} y={0} placement="bottom" className="mine">x</PointTooltip>);
    expect(bubble(container)).toHaveAttribute("data-placement", "bottom");
    expect(bubble(container)).toHaveClass("mine");
  });

  it("announce fills the region; a new one replaces it; the same one changes nothing", () => {
    const { container, rerender } = render(<PointTooltip open x={0} y={0} announce="12 Mar, €84">x</PointTooltip>);
    expect(region(container)).toHaveTextContent(/^12 Mar, €84$/);
    rerender(<PointTooltip open x={0} y={0} announce="13 Mar, €20">x</PointTooltip>);
    expect(region(container)).toHaveTextContent(/^13 Mar, €20$/);
    const node = region(container).firstChild;
    rerender(<PointTooltip open x={5} y={0} announce="13 Mar, €20">x</PointTooltip>);
    expect(region(container).firstChild).toBe(node);
  });

  it("Escape calls onDismiss only while open", () => {
    const onDismiss = vi.fn();
    const { rerender } = render(<PointTooltip open={false} x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).not.toHaveBeenCalled();
    rerender(<PointTooltip open x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    fireEvent.keyDown(document, { key: "Enter" });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("removes the Escape listener on close and on unmount", () => {
    const remove = vi.spyOn(document, "removeEventListener");
    const keydownRemovals = () => remove.mock.calls.filter(([type]) => type === "keydown").length;
    const onDismiss = vi.fn();
    const { rerender, unmount } = render(<PointTooltip open x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    rerender(<PointTooltip open={false} x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    expect(keydownRemovals()).toBe(1);
    rerender(<PointTooltip open x={0} y={0} onDismiss={onDismiss}>x</PointTooltip>);
    unmount();
    expect(keydownRemovals()).toBe(2);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("clamps sideways inside its positioned ancestor, measured after layout", () => {
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);
    vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function (this: HTMLElement) {
      return this.parentElement;
    });
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
    const { container, rerender } = render(<div><PointTooltip open x={10} y={0}>x</PointTooltip></div>);
    expect(bubble(container)!.style.left).toBe("50px");
    rerender(<div><PointTooltip open x={290} y={0}>x</PointTooltip></div>);
    expect(bubble(container)!.style.left).toBe("250px");
    rerender(<div><PointTooltip open x={150} y={0}>x</PointTooltip></div>);
    expect(bubble(container)!.style.left).toBe("150px");
  });
});
```

- [ ] **Step 2: Run them and watch them fail**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Tooltip/PointTooltip`
Expected: FAIL, because `./PointTooltip.js` does not exist.

- [ ] **Step 3: Write the component and its CSS**

`packages/react/src/Tooltip/PointTooltip.tsx`:

```tsx
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import styles from "./tooltip.module.css";

export interface PointTooltipProps {
  /** Shows the bubble. Controlled: it never opens or closes itself. */
  open: boolean;
  /** The point, in px from the left of the nearest positioned ancestor. */
  x: number;
  /** The point, in px from the top of the nearest positioned ancestor. */
  y: number;
  /** The bubble sits 8px above or below the point. It does not flip: leave
   * room above the plot, or ask for `"bottom"`. @default "top" */
  placement?: "top" | "bottom";
  /** The bubble's content. It is hidden from assistive tech: say it with
   * `announce`, and show it in the chart's table view. */
  children: ReactNode;
  /** Spoken through the tooltip's own polite live region whenever it changes.
   * Set it when the keyboard moves to a point, not on each pointer move,
   * which would flood a screen reader. */
  announce?: string;
  /** Called when Escape is pressed while `open` (WCAG 1.4.13). A tooltip that
   * hover opens must pass it. */
  onDismiss?: () => void;
  className?: string;
}

/** Where to centre a bubble `width` wide over `x`, so that it stays inside a
 * container `containerWidth` wide. A bubble wider than the container starts
 * at its left edge, where its first line is read from. */
export function pointTooltipCentre(x: number, width: number, containerWidth: number): number {
  const half = width / 2;
  if (width >= containerWidth) return half;
  return Math.min(Math.max(x, half), containerWidth - half);
}

/** A tooltip at a point (D165): a data mark or a crosshair inside a chart.
 * Not a mode of `Tooltip`, which wraps a trigger: here the owner of focus is
 * the plot, which names itself, so the bubble is `aria-hidden` and its words
 * reach a screen reader through `announce`. Draws from Tooltip's tokens.
 * Place it inside a positioned element, such as the plot. */
export function PointTooltip({
  open,
  x,
  y,
  placement = "top",
  children,
  announce,
  onDismiss,
  className,
}: PointTooltipProps) {
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(x);

  // Measured before the browser paints, so the bubble never shows unclamped.
  // No dependency list: the content's width can change on any render, and an
  // unchanged result sets the same state, which React skips.
  useLayoutEffect(() => {
    if (!open) return;
    const bubble = bubbleRef.current;
    const container = bubble?.offsetParent as HTMLElement | null | undefined;
    if (!bubble || !container || !container.clientWidth) {
      setLeft(x);
      return;
    }
    setLeft(pointTooltipCentre(x, bubble.offsetWidth, container.clientWidth));
  });

  // Escape dismisses while open (WCAG 1.4.13), as Tooltip does.
  useEffect(() => {
    if (!open || !onDismiss) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onDismiss]);

  return (
    <>
      {open && (
        <div
          ref={bubbleRef}
          aria-hidden="true"
          data-placement={placement}
          className={[styles.tooltip, styles.point, placement === "bottom" && styles.pointBottom, className]
            .filter(Boolean)
            .join(" ")}
          style={{ left, top: y }}
        >
          {children}
        </div>
      )}
      {/* Mounted while closed too, so the first announcement is spoken. */}
      <div className="psi-sr-only" aria-live="polite" aria-atomic="true">
        {announce}
      </div>
    </>
  );
}
```

Append to `packages/react/src/Tooltip/tooltip.module.css`:

```css
/* ── PointTooltip (D165) ─────────────────────────────────────── */

/* At a point inside the nearest positioned ancestor. The component sets left
   (the clamped centre) and top (the point); translate centres the bubble and
   puts it 8px above the point, or below it. Hidden from assistive tech and
   from the pointer, so it never covers the mark it describes. */
.point {
  display: grid;
  gap: var(--psi-space-2);
  pointer-events: none;
  translate: -50% calc(-100% - var(--psi-space-8));
}

/* No hover bridge: nothing hovers the bubble. */
.point::before {
  content: none;
}

.pointBottom {
  translate: -50% var(--psi-space-8);
}
```

- [ ] **Step 4: Run the tests and the lint**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Tooltip`
Expected: PASS, including the existing `Tooltip.test.tsx`, which is unchanged.

Run: `pnpm lint`
Expected: PASS. `translate` is in the gap group, so `--psi-space-*` may bind it.

- [ ] **Step 5: Register it**

`packages/react/src/index.ts`, after the `Tooltip` exports:

```ts
export { PointTooltip } from "./Tooltip/PointTooltip.js";
export type { PointTooltipProps } from "./Tooltip/PointTooltip.js";
```

In `emit-manifest.ts`, add `"PointTooltip",` to `COMPONENTS` after `"Tooltip",`, and `PointTooltip: "Tooltip",` to `COMPONENT_DIR`.

In `a11y-meta.ts`, add this after the `Tooltip` entry:

```ts
  PointTooltip: {
    keyboard: [
      { keys: "Escape", behavior: "Calls onDismiss while open (WCAG 1.4.13). Without onDismiss, nothing happens." },
    ],
    notes:
      "Controlled by open; it never opens itself, and opens at once. The bubble is aria-hidden with pointer-events: none: the focusable plot names itself, and the bubble's words reach a screen reader through announce, spoken by the tooltip's own polite, atomic live region (psi-sr-only, mounted while closed). Set announce when the keyboard moves to a point, not on pointer moves. Show the same values in a table view for anyone who cannot use the plot. It is the region for this one widget, as Combobox keeps one; it is not the page's announcer.",
  },
```

In `a11y.axe.test.tsx`, add `PointTooltip` to the import, then this case after the `Tooltip` one:

```tsx
  ["PointTooltip open, with an announcement (D165)", <div style={{ position: "relative" }}><PointTooltip open x={40} y={40} announce="12 Mar, spending €84"><strong>12 Mar</strong><span>Spending €84</span></PointTooltip></div>],
```

- [ ] **Step 6: Stories, example and page**

Append to `packages/react/src/Tooltip/Tooltip.stories.tsx`. Keep its existing imports, add `PointTooltip` from `./PointTooltip.js`, and use the file's existing `Story` type. If the file types its stories by `Tooltip`'s props, write `StoryObj` without a type argument for this one.

```tsx
/** PointTooltip at three points of a 320px plot: centred, and clamped at
 * each edge. The dots mark the points. */
export const AtAPoint = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      {[160, 8, 312].map((x) => (
        <div key={x} style={{ position: "relative", inlineSize: 320, blockSize: 96, outline: "1px dashed currentColor" }}>
          <span style={{ position: "absolute", left: x - 3, top: 61, inlineSize: 6, blockSize: 6, borderRadius: 3, background: "currentColor" }} />
          <PointTooltip open x={x} y={64}>
            <strong>12 Mar</strong>
            <span>Spending €84</span>
          </PointTooltip>
        </div>
      ))}
    </div>
  ),
};

/** placement="bottom" for a point near the top of the plot. */
export const AtAPointBelow = {
  render: () => (
    <div style={{ position: "relative", inlineSize: 320, blockSize: 96, outline: "1px dashed currentColor" }}>
      <PointTooltip open x={160} y={16} placement="bottom">
        <strong>12 Mar</strong>
        <span>Spending €84</span>
      </PointTooltip>
    </div>
  ),
};
```

The stories' inline styles are frame drawing, not component CSS, and `currentColor` keeps them free of colour literals.

`packages/docs/examples/tooltip/point.tsx`:

```tsx
import { useState } from "react";
import { PointTooltip } from "@handamade/psi-react";

const points = [
  { day: "11 Mar", amount: 40, x: 40 },
  { day: "12 Mar", amount: 84, x: 160 },
  { day: "13 Mar", amount: 20, x: 280 },
];

/** A plot that is one tab stop: the arrow keys move between points, the
 * tooltip follows, and the live region says each point once. */
export default function TooltipPoint() {
  const [active, setActive] = useState<number | null>(null);
  const point = active === null ? null : points[active];
  return (
    <div
      role="img"
      aria-label="Spending, 11 to 13 March"
      tabIndex={0}
      style={{ position: "relative", inlineSize: 320, blockSize: 120 }}
      onFocus={() => setActive(0)}
      onBlur={() => setActive(null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") setActive((i) => Math.min((i ?? 0) + 1, points.length - 1));
        if (e.key === "ArrowLeft") setActive((i) => Math.max((i ?? 0) - 1, 0));
      }}
    >
      <PointTooltip
        open={point !== null}
        x={point?.x ?? 0}
        y={80}
        announce={point ? `${point.day}, spending €${point.amount}` : undefined}
        onDismiss={() => setActive(null)}
      >
        <strong>{point?.day}</strong>
        <span>Spending €{point?.amount}</span>
      </PointTooltip>
    </div>
  );
}
```

In `pages.ts`, change the tooltip page to `members: ["Tooltip", "PointTooltip"]`.

- [ ] **Step 7: Build and run the suites**

Run: `pnpm build && pnpm --filter @handamade/psi-react test && pnpm --filter @handamade/psi-docs test`
Expected: PASS, apart from the component-count pins left for Task 5. If `markdown.test.ts` wants the examples sorted, `tooltip/basic` before `tooltip/point` already is.

- [ ] **Step 8: Commit**

```bash
git add packages/react/src/Tooltip packages/react/src/index.ts packages/react/scripts/emit-manifest.ts packages/react/src/a11y-meta.ts packages/react/src/a11y.axe.test.tsx packages/react/docs packages/docs/examples/tooltip/point.tsx packages/docs/src/pages.ts
git commit -m "feat(react): PointTooltip, a tooltip at a point, with its own live region (D165)"
```

---

### Task 4: `TabsBar`

**Files:**
- Create: `packages/react/src/Tabs/TabsBar.tsx`, `packages/react/src/Tabs/TabsBar.slots.json`
- Modify: `packages/react/src/Tabs/tabs.module.css`, `Tabs/slots.json`, `Tabs.test.tsx`, `Tabs.stories.tsx`
- Modify: `packages/react/src/index.ts`, `emit-manifest.ts` (`COMPONENTS`, `COMPONENT_DIR`), `a11y-meta.ts`, `a11y.axe.test.tsx`
- Modify: `packages/mcp/__tests__/check.test.ts`
- Create: `packages/docs/examples/tabs/bar.tsx`
- Modify: `packages/docs/src/pages.ts`

**Interfaces:**
- Consumes: `useTabsContext` from `./Tabs.js` and `--psi-tabs-bar-gap` from Task 1.
- Produces: `TabsBar` and `TabsBarProps` (`children`, `className`, `ref`), exported from the package root.

**A layout detail the spec leaves open:** a selected tab draws its indicator on its list's bottom edge (`bottom: calc(-1 * var(--psi-border-width))`). In a bar, the rule is the bar's bottom border, so the list stretches to the bar's height and its tabs sit at the bottom. The indicator then lands on the bar's rule even when the title is taller than the tabs. Other items stay centred.

- [ ] **Step 1: Write the failing tests**

Append to `packages/react/src/Tabs/Tabs.test.tsx`. Add `TabsBar` from `./TabsBar.js`, `SegmentedControl` and `Segment` from `../SegmentedControl/…` (copy the paths the file already uses, if it uses them), and `vi` to the vitest import if they are missing.

```tsx
describe("TabsBar (D165)", () => {
  function Bar({ list }: { list: "tabs" | "segments" }) {
    const [value, setValue] = useState("chart");
    return (
      <Tabs value={value} onValueChange={setValue}>
        <TabsBar>
          <h3>Spending</h3>
          {list === "tabs" ? (
            <TabList aria-label="Spending: view">
              <Tab value="chart">Chart</Tab>
              <Tab value="table">Table</Tab>
            </TabList>
          ) : (
            <SegmentedControl aria-label="Spending: view">
              <Segment value="chart">Chart</Segment>
              <Segment value="table">Table</Segment>
            </SegmentedControl>
          )}
        </TabsBar>
        <TabPanel value="chart">The chart</TabPanel>
        <TabPanel value="table">The table</TabPanel>
      </Tabs>
    );
  }

  it.each(["tabs", "segments"] as const)("a %s list in a bar still selects its panels", async (list) => {
    render(<Bar list={list} />);
    expect(screen.getByRole("tabpanel", { name: "Chart" })).toBeVisible();
    await userEvent.click(screen.getByRole("tab", { name: "Table" }));
    expect(screen.getByRole("tabpanel", { name: "Table" })).toBeVisible();
    expect(screen.getByRole("tabpanel", { hidden: true, name: "Chart" })).not.toBeVisible();
  });

  it.each(["tabs", "segments"] as const)("a %s list in a bar keeps one tab stop (D93)", (list) => {
    render(<Bar list={list} />);
    expect(screen.getByRole("tab", { name: "Chart" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: "Table" })).toHaveAttribute("tabindex", "-1");
  });

  it("is a plain div with no role, holding its children", () => {
    const { container } = render(<Bar list="tabs" />);
    const bar = screen.getByText("Spending").parentElement!;
    expect(bar.tagName).toBe("DIV");
    expect(bar).not.toHaveAttribute("role");
    expect(bar).toContainElement(screen.getByRole("tablist"));
    expect(container.querySelectorAll("[role='tablist']")).toHaveLength(1);
  });

  it("warns in a vertical Tabs", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Tabs value="a" onValueChange={() => {}} orientation="vertical">
        <TabsBar>
          <TabList aria-label="Views"><Tab value="a">A</Tab></TabList>
        </TabsBar>
        <TabPanel value="a">A</TabPanel>
      </Tabs>,
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi TabsBar"));
    warn.mockRestore();
  });

  it("throws outside Tabs", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<TabsBar>x</TabsBar>)).toThrow(/Psi TabsBar: must be rendered inside <Tabs>/);
    vi.restoreAllMocks();
  });
});
```

If `Tabs.test.tsx` uses `fireEvent` and not `userEvent`, click with `fireEvent.click` as the file does. Read the top of the file first, and keep its conventions.

In `packages/mcp/__tests__/check.test.ts`, inside `describe("check: slots (D45 contracts)")`, add `SegmentedControl, Segment, TabsBar` to the `PSI` import line, then:

```ts
  it("passes a Tabs whose list sits in a TabsBar (D165)", () => {
    const md = run(
      PSI +
        '<Tabs value="a" onValueChange={() => {}}><TabsBar><h3>Spending</h3><SegmentedControl aria-label="View"><Segment value="a">A</Segment></SegmentedControl></TabsBar><TabPanel value="a">x</TabPanel></Tabs>',
    );
    expect(lines(md, "slot")).toHaveLength(0);
  });

  it("still flags a div around the tab list (D165)", () => {
    const md = run(
      PSI +
        '<Tabs value="a" onValueChange={() => {}}><div><TabList aria-label="S"><Tab value="a">A</Tab></TabList></div><TabPanel value="a">x</TabPanel></Tabs>',
    );
    expect(lines(md, "slot")[0]).toMatch(/`Tabs`'s children take .*TabsBar.*; got <div>\./);
  });
```

- [ ] **Step 2: Run them and watch them fail**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Tabs`
Expected: FAIL, because `./TabsBar.js` does not exist.

- [ ] **Step 3: Write the component, its CSS and its slots**

`packages/react/src/Tabs/TabsBar.tsx`:

```tsx
import { useEffect } from "react";
import type { ReactNode, Ref } from "react";
import { useTabsContext } from "./Tabs.js";
import styles from "./tabs.module.css";

export interface TabsBarProps {
  /** One tab list (a `TabList` or a `SegmentedControl`) and anything beside
   * it: a title, a legend, actions. Items keep source order. */
  children: ReactNode;
  className?: string;
  /** Forwarded ref to the `<div>`. */
  ref?: Ref<HTMLDivElement>;
}

/** A row that holds a `Tabs` set's tab list beside other content (D165), such
 * as a chart's title and its Chart/Table switch. A plain `<div>` with no role,
 * outside every `TabPanel`, so the list inside still reads its `Tabs`. A
 * `TabList` inside it gives its underline to the whole bar. Horizontal only. */
export function TabsBar({ children, className, ref }: TabsBarProps) {
  const { orientation } = useTabsContext("TabsBar");

  useEffect(() => {
    if (orientation !== "vertical" || process.env.NODE_ENV === "production") return;
    console.warn(
      "Psi TabsBar: a bar is horizontal only. In a vertical Tabs it renders as a plain block; " +
        "put the title outside Tabs instead.",
    );
  }, [orientation]);

  return (
    <div ref={ref} className={[styles.bar, className].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
```

Add this to `tabs.module.css`, before the `/* ── Panel` section:

```css
/* ── Bar (D165) ───────────────────────────────────────────────── */

/* A tab list beside a title, a legend or actions. Items keep source order and
   wrap when narrow. */
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--psi-tabs-bar-gap);
}

/* A TabList's rule would stop at the list's width, so the bar draws it across
   its whole width and the list drops its own. A SegmentedControl has no rule,
   so a bar around one draws none. */
.bar:has(> .list) {
  border-bottom: var(--psi-border-width) solid var(--psi-tabs-list-border);
}

/* The selected tab's indicator rides its list's bottom edge, so the list
   reaches the bar's bottom and its tabs sit there: the indicator lands on the
   bar's rule whatever the height of the title beside it. */
.bar > .list {
  align-self: stretch;
  align-items: flex-end;
  border-bottom: none;
}

.tabs[data-orientation="vertical"] .bar {
  display: block;
  border-bottom: none;
}
```

`packages/react/src/Tabs/TabsBar.slots.json`:

```json
{
  "slots": [
    { "name": "body", "accepts": {}, "cardinality": "1..*", "order": 1 }
  ]
}
```

In `packages/react/src/Tabs/slots.json`, add `"TabsBar"` to `accepts.components`, after `"SegmentedControl"`.

- [ ] **Step 4: Register it**

`index.ts`, after the `TabPanel` exports:

```ts
export { TabsBar } from "./Tabs/TabsBar.js";
export type { TabsBarProps } from "./Tabs/TabsBar.js";
```

In `emit-manifest.ts`, add `"TabsBar",` to `COMPONENTS` after `"TabPanel",`, and `TabsBar: "Tabs",` to `COMPONENT_DIR`.

In `a11y-meta.ts`, add this after `TabPanel`:

```ts
  TabsBar: {
    keyboard: [],
    notes:
      "A plain <div> with no role and no tab stop (D165): the tab list inside it keeps its own keys and its one tab stop (D93). It sits outside every TabPanel, so the list reads its Tabs. Hold one tab list in a bar; check cannot count it, since the bar's slot takes any content. Horizontal Tabs only: in a vertical set, development builds warn and it renders as a plain block.",
  },
```

In `a11y.axe.test.tsx`, add `TabsBar` to the import, then this after the Tabs cases:

```tsx
  ["Tabs with a TabsBar (D165)", <Tabs value="chart" onValueChange={() => {}}><TabsBar><h3>Spending</h3><SegmentedControl aria-label="Spending: view"><Segment value="chart">Chart</Segment><Segment value="table">Table</Segment></SegmentedControl></TabsBar><TabPanel value="chart">The chart</TabPanel><TabPanel value="table">The table</TabPanel></Tabs>],
```

- [ ] **Step 5: Stories, example and page**

Append to `packages/react/src/Tabs/Tabs.stories.tsx`, reusing its imports. Add the ones these need: `useState`, `TabsBar`, `SegmentedControl` and `Segment`, and `Text`.

```tsx
function BarDemo({ list }: { list: "tabs" | "segments" }) {
  const [value, setValue] = useState("chart");
  return (
    <div style={{ inlineSize: 480 }}>
      <Tabs value={value} onValueChange={setValue}>
        <TabsBar>
          <Text as="h3" size={14} weight="medium">Spending</Text>
          {list === "tabs" ? (
            <TabList aria-label="Spending: view">
              <Tab value="chart">Chart</Tab>
              <Tab value="table">Table</Tab>
            </TabList>
          ) : (
            <SegmentedControl aria-label="Spending: view" size={24}>
              <Segment value="chart">Chart</Segment>
              <Segment value="table">Table</Segment>
            </SegmentedControl>
          )}
        </TabsBar>
        <TabPanel value="chart">The chart.</TabPanel>
        <TabPanel value="table">The table.</TabPanel>
      </Tabs>
    </div>
  );
}

/** A title and a segmented Chart/Table switch in one row. */
export const BarWithSegments = { render: () => <BarDemo list="segments" /> };

/** A TabList in a bar: the rule runs the bar's width, under the title too. */
export const BarWithTabList = { render: () => <BarDemo list="tabs" /> };
```

Check `Text`'s props in `packages/react/src/Text/Text.tsx` before using `as`, `size` and `weight`. If its names differ, use them, and use the same names in the example below.

`packages/docs/examples/tabs/bar.tsx`:

```tsx
import { useState } from "react";
import { Segment, SegmentedControl, TabPanel, Tabs, TabsBar, Text } from "@handamade/psi-react";

/** A chart's title beside its Chart/Table switch. */
export default function TabsBarExample() {
  const [view, setView] = useState("chart");
  return (
    <Tabs value={view} onValueChange={setView}>
      <TabsBar>
        <Text as="h3" size={14} weight="medium">Spending</Text>
        <SegmentedControl aria-label="Spending: view" size={24}>
          <Segment value="chart">Chart</Segment>
          <Segment value="table">Table</Segment>
        </SegmentedControl>
      </TabsBar>
      <TabPanel value="chart">The chart goes here.</TabPanel>
      <TabPanel value="table">The same numbers as a table.</TabPanel>
    </Tabs>
  );
}
```

In `pages.ts`, change the tabs page to `members: ["Tabs", "TabList", "Tab", "TabPanel", "TabsBar"]`.

- [ ] **Step 6: Build and run the suites**

Run: `pnpm build && pnpm --filter @handamade/psi-react test && pnpm --filter @handamade/psi-docs test && pnpm --filter @handamade/psi-mcp test`
Expected: PASS, apart from the count pins left for Task 5. The MCP test index reads `packages/react/dist`, so the build must run first. If a package filter matches nothing, read the name in that package's `package.json`.

- [ ] **Step 7: Commit**

```bash
git add packages/react/src/Tabs packages/react/src/index.ts packages/react/scripts/emit-manifest.ts packages/react/src/a11y-meta.ts packages/react/src/a11y.axe.test.tsx packages/react/docs packages/mcp/__tests__/check.test.ts packages/docs/examples/tabs/bar.tsx packages/docs/src/pages.ts
git commit -m "feat(react): TabsBar, a row that holds the tab list beside a title (D165)"
```

---

### Task 5: Guidance, llms.txt, counts and the changeset; all five gates

**Files:**
- Modify: `packages/tokens/src/guidance.ts`
- Modify: `packages/react/llms.txt`, `packages/tokens/llms.txt`
- Modify: every file that states 62 components: `README.md`, `packages/react/README.md`, `packages/react/llms.txt`, and whatever `check-docs-drift` names
- Modify: any test that pins the component count, as named by the failures in Tasks 2 to 4
- Create: `.changeset/d165-meter-point-tooltip-tabs-bar.md`

- [ ] **Step 1: Guidance**

In `packages/tokens/src/guidance.ts`, add these to `rules`, after the `Count` rule:

```ts
    "A value against a limit or a goal is Meter (D165): <Meter label value max valueText>. kind=\"limit\" (default) is neutral below warnAt (0.9), warning from warnAt to max inclusive, danger past max; kind=\"goal\" fills in the accent and turns success at max. Psi does not format money: pass valueText, and say the limit in it (\"€540 of €500\") so the level never rests on colour. It is not progress through a task.",
    "A tooltip at a data point or a crosshair is PointTooltip (D165), not Tooltip: <PointTooltip open x y announce onDismiss> inside the positioned plot. The bubble is aria-hidden; announce speaks through its own polite live region. Set announce on keyboard moves, not pointer moves, and pass onDismiss so Escape closes it.",
    "A title, a legend or actions in the same row as a Tabs set's tab list go in <TabsBar>, a part of Tabs (D165): one TabList or SegmentedControl plus anything else. Never wrap the tab list in a div of your own: check refuses it.",
```

Add this key to `charts`, after `surfaces`:

```ts
    parts: "Psi's React parts for a chart's frame (D165): TabsBar puts the title beside the Chart/Table switch, PointTooltip shows a point's values and speaks them through announce, and Meter shows one value against a limit or a goal.",
```

- [ ] **Step 2: llms.txt**

In `packages/react/llms.txt`:
- Change line 3's count from 62 to 65.
- In `## Tabs family (4)`, change the 4 to 5 and add this as the section's last bullet:

  ```
  - `<TabsBar>` (D165) puts one tab list (a `TabList` or a `SegmentedControl`) in a row with a title, a legend or actions: `<Tabs><TabsBar><Text as="h3">Spending</Text><SegmentedControl aria-label="Spending: view">…</SegmentedControl></TabsBar><TabPanel …/></Tabs>`. A plain div, no role; a `TabList` inside it gives its rule to the whole bar. Horizontal only. Do not wrap the list in your own element: `check` refuses it.
  ```

- After `## Count`, add:

  ```
  ## Meter
  - `<Meter label="Groceries" value={340} max={500} valueText="€340 of €500" />` is a value against a limit (D165). `kind="goal"` for something to reach. A limit is neutral below `warnAt` (default 0.9), warning from there to `max` inclusive, and danger past `max`. A goal fills in the accent and turns success at `max`.
  - `valueText` is shown and spoken (`aria-valuetext`). Psi does not format money: pass the words, and say the limit, so an over-limit value reads as over without the colour. `role="meter"`, named by `label`. Not progress through a task. There is no size prop.

  ## PointTooltip
  - `<PointTooltip open={active !== null} x={px} y={py} announce={readout} onDismiss={clear}>…</PointTooltip>` is a tooltip at a point, inside a positioned plot (D165). Controlled; it opens at once, clamps sideways inside the plot, and sits 8px above the point (`placement="bottom"` for below; it never flips).
  - The bubble is `aria-hidden`. The focusable plot names itself; `announce` speaks through the tooltip's own polite live region. Set it on keyboard moves, not pointer moves. Pass `onDismiss` so Escape closes it. Use `Tooltip` for a hint on a trigger.
  ```

In `packages/tokens/llms.txt`, add this as the last bullet of `## Charts (--psi-chart-*)`:

```
- A meter's fills are --psi-meter-ok-fg, -near-fg, -over-fg, -filling-fg and -reached-fg (D165), the fg* status tokens, each at 3:1 or better on its track; the track is --psi-meter-track-bg with a --psi-meter-track-border outline.
```

- [ ] **Step 3: The counts**

In `README.md`, change "62 React 19 components" to 65, and add `Meter, PointTooltip, TabsBar` to the list. Put `TabsBar` after `TabPanel`, `PointTooltip` after `Tooltip` and `Meter` after `Count`. In `packages/react/README.md`, change 62 to 65.

Then run:

```bash
pnpm build && node tools/check-docs-drift.mjs
```

Fix every file it names, and nothing else. Do not touch `apps/site/src/content/updates.ts`: the release PR writes its entry.

- [ ] **Step 4: The changeset**

`.changeset/d165-meter-point-tooltip-tabs-bar.md`:

```md
---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

`Meter` shows a value against a limit, such as €340 of a €500 budget, or against a goal: neutral, then warning from 90%, then danger past the limit, or the accent until a goal is reached. `PointTooltip` is a tooltip at a point in a chart, with its own live region for what the keyboard reaches. `TabsBar` puts a tab list in one row with a title or a legend, so `check` no longer refuses a chart's header. (D165)
```

- [ ] **Step 5: Run all five gates**

```bash
pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
```

Expected: all pass. Fix each failure at its cause. A count pin that says 62 becomes 65. A test that lists component names gets the three new names. Nothing else changes.

- [ ] **Step 6: Commit**

```bash
git add -A packages README.md .changeset/d165-meter-point-tooltip-tabs-bar.md
git status --short
git commit -m "docs: Meter, PointTooltip and TabsBar in guidance, llms.txt and the counts; 65 components; changeset (D165)"
```

Read `git status --short` before you commit. It must list only files this plan names and the generated `packages/react/docs/*.md`.

---

### Task 6: Independent review

The spec already carries the plan's refinements: the meter role on the root, the contrast measured as painted, and the bar's list at its foot.

- [ ] **Step 1: Review**

Dispatch a reviewer with the spec, this plan and `git diff origin/main...HEAD`. Give it no conclusions. Ask it to check the code against the spec, accessibility in particular, and the CSS against the stylelint rules.

- [ ] **Step 2: Fix what it finds**

Write a failing test first for any change in behaviour. Re-run the five gates. Commit: `fix: what the D165 review found`, with one line per finding.

---

### Task 7: PR, baselines and the hand checks

- [ ] **Step 1: Check D165 is still free**

```bash
git fetch origin && git grep -n "D165" origin/main -- docs/superpowers
gh pr list --state open --search D165
```

Expected: nothing claims D165 except this branch. If something does, stop and ask the user. In `CLAUDE.md`, the decision range becomes **D1–D165** if D164 is on `origin/main`, and **D1–D163, D165** if it is not. Commit: `docs: the decision log reaches D165`.

- [ ] **Step 2: Push and open the PR**

Push with `git push -u origin d165-meter-point-tooltip`. Open the PR with the title `feat: Meter, PointTooltip and TabsBar, the psi-react half of the charts milestone (D165)`. Its body:
- what changed;
- the gates;
- the line "D166 builds on this";
- `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

**Do not arm auto-merge yet:** `vr` fails until the new baselines are in.

- [ ] **Step 3: Baselines**

When CI's `vr` fails on the new stories, download the `vr-baselines` artifact. Copy only these from `test-results/**/*-actual.png` over to `apps/storybook/vr/stories.spec.ts-snapshots/`:
- `components-meter--*`;
- `components-tooltip--at-a-point*`;
- `components-tabs--bar-*`.

Look at each one. If any existing baseline differs, stop and show the user. Commit: `test(vr): CI's renders of the Meter, PointTooltip and TabsBar stories (D165)`, naming the count of new baselines and "No existing one moved."

- [ ] **Step 4: Hand checks**

Ask the user to run these and record the results in the PR:
- In Storybook's `Meter / Limit`, VoiceOver and NVDA each read every meter once, as its label and `valueText`.
- In the docs example `tooltip/point`, tab into the plot and press the arrows: each point is spoken once, and Escape hides the bubble.

- [ ] **Step 5: Arm auto-merge**

Run `gh pr merge <n> --auto --squash`, then `gh pr view <n> --json autoMergeRequest`. If it reads `null`, use the `enablePullRequestAutoMerge` GraphQL mutation and read it back again.
