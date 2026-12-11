# D174 Compact Density Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `data-psi-density="compact"` on any element makes Psi's sized controls default to 24 and tightens Field, Table, Tabs, NavTree, AppShell, Card and Panel, with every compact value derived from the control ramp by a checked law.

**Architecture:** The tokens package gains `default-*` alias tokens (each pointing at a component's current default size row) and a density module that derives compact values from two rules, then emits them under `:where([data-psi-density="compact"])` (and the default values under `:where([data-psi-density="default"])`) at the end of `components.css`. Sized React components render a `sizeDefault` class bound to the `default-*` tokens when no `size` is passed; containers need only token changes. A law test pins the ramp and every derived value.

**Tech Stack:** TypeScript token sources (`packages/tokens/src`), CSS Modules (`packages/react/src`), Vitest + Testing Library, Storybook stories, Playwright interaction specs in `apps/storybook/vr`.

Spec: `docs/superpowers/specs/2026-12-11-d174-compact-density-design.md`.

## Global Constraints

- Node 24: run `source ~/.nvm/nvm.sh && nvm use` in the worktree before any `pnpm` command.
- Two densities only: `default` and `compact`. The attribute is `data-psi-density`, values `"compact"` and `"default"`. No React provider.
- A `size` prop always wins, in either density.
- In default density every computed style is exactly today's: no existing VR snapshot may change.
- Rule 1: a value of the form `var(--psi-<name>-<32|40|48>-<rest>)` becomes `var(--psi-<name>-24-<rest>)` under compact; the 24 token must exist.
- Rule 2: a `var(--psi-space-N)` or `var(--psi-size-N)` value becomes N × 0.75 snapped to the nearest step of its scale, ties rounding down. Space scale: 0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120, 144. Size scale: 24, 32, 40, 48.
- Reading text (`Text`, body copy) stays 14/20. `Checkbox`, `Radio`, `Switch`, `Dialog`, `Toolbar`, `Combobox` and the `psi-gap-*` utilities are not changed by density.
- Component CSS binds only its own component tokens (`psi/component-tokens-only` stylelint rule). Never hardcode colours.
- Nothing in this repository names the private request register, an id from it, or a consumer.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Gates: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`, then CI's `vr`.

## File map

| File | Responsibility |
|---|---|
| `packages/tokens/src/components/density.ts` (new) | `withDefaultSize`, the two rules, `snap`, `COMPACT_SCALE`, `COMPACT_FIXED`, `compactVars()` |
| `packages/tokens/src/components/registry.ts` | applies `withDefaultSize` to the sized components |
| `packages/tokens/src/components/{table,tabs,skeleton,field,nav-tree}.ts` | new tokens: Table 24 row and fonts, Tabs 24 row, `skeleton default-height`, `field label-font`, `nav-tree item-height` |
| `packages/tokens/scripts/emit-components.ts` | `emitDensityCSS()` |
| `packages/tokens/scripts/build.ts` | writes `dist/components/density.vars.css`, appends it last to `components.css` |
| `packages/tokens/__tests__/density.test.ts` (new) | the law, the derivations, the emitted CSS |
| `packages/tokens/src/guidance.ts` | `geometry.law`, `geometry.density`, a dense-screens rule |
| `packages/react/src/{Button,IconButton,CopyButton,Input,Select,FileInput,SegmentedControl,Skeleton,Table,Tabs,Field,NavTree}/*` | `sizeDefault` / token bindings |
| `packages/react/src/Density/Density.stories.tsx` (new) | `Foundations/Density`: gallery and dense screen |
| `apps/storybook/vr/density.interaction.spec.ts` (new) | measured compact values, nesting, `size` wins, 24 × 24 targets |
| `packages/react/src/a11y.axe.test.tsx` | axe on a compact composition |
| `.changeset/d174-compact-density.md` (new) | minor, tokens + react |

---

### Task 1: Default-size aliases and the new tokens

**Files:**
- Create: `packages/tokens/src/components/density.ts`
- Modify: `packages/tokens/src/components/registry.ts`, `table.ts`, `tabs.ts`, `skeleton.ts`, `field.ts`, `nav-tree.ts`
- Test: `packages/tokens/__tests__/density.test.ts`

**Interfaces:**
- Produces: `withDefaultSize(component: string, vars: Record<string, string>, size: 32 | 40): Record<string, string>` exported from `density.ts`; in the registry, tokens `--psi-{button,input,select,file-input,segmented}-default-*` (aliasing the 32 row) and `--psi-{table,tabs}-default-*` (aliasing the 40 row); `--psi-table-{24,32,40,48}-font`, `--psi-table-{24,32,40,48}-header-font`, `--psi-table-24-row-height`, `--psi-table-24-cell-padding-x`, `--psi-tabs-24-height`, `--psi-tabs-24-padding-x`, `--psi-skeleton-default-height`, `--psi-field-label-font`, `--psi-nav-tree-item-height`.

- [ ] **Step 1: Write the failing test**

Create `packages/tokens/__tests__/density.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { componentVars } from "../src/components/registry.js";

describe("D174 default-size aliases", () => {
  const cases = [
    ["button", 32, ["height", "padding-inline", "padding-inline-icon", "gap", "font", "icon-size"]],
    ["input", 32, ["height", "padding-inline", "font"]],
    ["select", 32, ["height", "padding-inline", "padding-inline-end", "chevron-offset", "font"]],
    ["file-input", 32, ["height", "padding-inline", "font"]],
    ["segmented", 32, ["height", "padding-x", "font"]],
    ["table", 40, ["row-height", "cell-padding-x", "font", "header-font"]],
    ["tabs", 40, ["height", "padding-x"]],
  ] as const;

  for (const [component, size, keys] of cases) {
    it(`${component}: default-* aliases the ${size} row, and a 24 row exists`, () => {
      const v = componentVars[component];
      for (const key of keys) {
        expect(v[`default-${key}`]).toBe(`var(--psi-${component}-${size}-${key})`);
        expect(v[`24-${key}`], `${component}-24-${key}`).toBeDefined();
      }
    });
  }

  it("adds Table's 24 row and per-size fonts, unchanged at 32/40/48", () => {
    const t = componentVars.table;
    expect(t["24-row-height"]).toBe("var(--psi-control-24-height)");
    expect(t["24-cell-padding-x"]).toBe("var(--psi-control-24-padding-inline)");
    expect(t["24-font"]).toBe("var(--psi-text-12-16-regular)");
    expect(t["24-header-font"]).toBe("var(--psi-text-12-16-medium)");
    for (const size of [32, 40, 48]) {
      expect(t[`${size}-font`]).toBe("var(--psi-text-14-20-regular)");
      expect(t[`${size}-header-font`]).toBe("var(--psi-text-14-20-medium)");
    }
  });

  it("adds Tabs' 24 row, Skeleton's default height, Field's label font and NavTree's item height", () => {
    expect(componentVars.tabs["24-height"]).toBe("var(--psi-control-24-height)");
    expect(componentVars.tabs["24-padding-x"]).toBe("var(--psi-control-24-padding-inline)");
    expect(componentVars.skeleton["default-height"]).toBe("var(--psi-control-40-height)");
    expect(componentVars.field["label-font"]).toBe("var(--psi-control-32-font)");
    expect(componentVars["nav-tree"]["item-height"]).toBe("var(--psi-size-32)");
  });

  it("gives Combobox no default aliases (it is outside compact)", () => {
    expect(Object.keys(componentVars.combobox).some((k) => k.startsWith("default-"))).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/density.test.ts`
Expected: FAIL (`default-height` undefined, missing table/tabs tokens).

- [ ] **Step 3: Create `density.ts` with `withDefaultSize`**

```ts
/** D174 — compact density. A sized component's default size is a row of its
 * own, `default-*`, aliasing the size it defaults to today; compact density
 * points those aliases at the 24 row. Compact values are derived, not chosen:
 * see compactVars() below. */

/** For every `<size>-<rest>` key of a component, a `default-<rest>` key that
 * aliases it. */
export function withDefaultSize(
  component: string,
  vars: Record<string, string>,
  size: 32 | 40,
): Record<string, string> {
  const prefix = `${size}-`;
  const aliases = Object.fromEntries(
    Object.keys(vars)
      .filter((key) => key.startsWith(prefix))
      .map((key) => [`default-${key.slice(prefix.length)}`, `var(--psi-${component}-${key})`]),
  );
  return { ...vars, ...aliases };
}
```

- [ ] **Step 4: Add the new tokens**

In `table.ts`, next to the existing per-size rows, add:

```ts
  "24-row-height": "var(--psi-control-24-height)",
  "24-cell-padding-x": "var(--psi-control-24-padding-inline)",
  // D174: cell text per size. 24 drops to 12/16; 32–48 keep today's 14/20.
  "24-font": "var(--psi-text-12-16-regular)",
  "32-font": "var(--psi-text-14-20-regular)",
  "40-font": "var(--psi-text-14-20-regular)",
  "48-font": "var(--psi-text-14-20-regular)",
  "24-header-font": "var(--psi-text-12-16-medium)",
  "32-header-font": "var(--psi-text-14-20-medium)",
  "40-header-font": "var(--psi-text-14-20-medium)",
  "48-header-font": "var(--psi-text-14-20-medium)",
```

In `tabs.ts`, before `"32-height"`:

```ts
  "24-height": "var(--psi-control-24-height)",
  "24-padding-x": "var(--psi-control-24-padding-inline)",
```

In `skeleton.ts`: `"default-height": "var(--psi-control-40-height)",` (a block skeleton with no `size` is 40 today).

In `field.ts`, next to `label-height`: `"label-font": "var(--psi-control-32-font)",` (resolves to `text-14-20-medium`, today's label font).

In `nav-tree.ts`, next to `icon-gap`: `"item-height": "var(--psi-size-32)",`.

- [ ] **Step 5: Apply `withDefaultSize` in the registry**

In `registry.ts`, import `withDefaultSize` from `./density.js` and change these entries of `componentVars`:

```ts
  button: withDefaultSize("button", buttonVars, 32),
  "file-input": withDefaultSize("file-input", fileInputVars, 32),
  input: withDefaultSize("input", inputVars, 32),
  segmented: withDefaultSize("segmented", segmentedVars, 32),
  select: withDefaultSize("select", selectVars, 32),
  table: withDefaultSize("table", tableVars, 40),
  tabs: withDefaultSize("tabs", tabsVars, 40),
```

(IconButton and CopyButton bind `--psi-button-*`; Combobox is left as it is.)

- [ ] **Step 6: Run the test and the whole tokens suite**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run`
Expected: PASS. If a scope or snapshot test lists every component token, update its expectation to include the new keys and nothing else.

- [ ] **Step 7: Commit**

```bash
git add packages/tokens
git commit -m "feat(tokens): default-size aliases and the 24 rows compact needs (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: The law, the derivation and the density CSS

**Files:**
- Modify: `packages/tokens/src/components/density.ts`, `packages/tokens/scripts/emit-components.ts`, `packages/tokens/scripts/build.ts`
- Test: `packages/tokens/__tests__/density.test.ts`

**Interfaces:**
- Consumes: `withDefaultSize` and the Task 1 tokens.
- Produces: `snap(n: number, scale: readonly number[]): number`, `deriveCompact(value: string): string`, `compactVars(registry): Record<string, { compact: string; default: string }>` keyed by full custom-property name, from `density.ts`; `emitDensityCSS(): string` from `emit-components.ts`; file `dist/components/density.vars.css`, appended last to `dist/components.css`.

- [ ] **Step 1: Write the failing tests** (append to `density.test.ts`)

```ts
import { snap, deriveCompact, compactVars, SPACE_SCALE } from "../src/components/density.js";
import { emitDensityCSS } from "../scripts/emit-components.js";
import { guidance } from "../src/guidance.js";
import { sizeScale } from "../src/scales/sizes.js";

describe("D174 geometry law", () => {
  const g = guidance.geometry;
  const n = g.sizes.length;
  const fontPx = (t: string) => Number(t.split("-")[0]);

  it("heights are the size scale", () => {
    expect(g.sizes).toEqual([...sizeScale]);
  });
  it("label padding ÷ height rises, within 0.33–0.42", () => {
    const r = g.sizes.map((h, i) => g.label.paddingInline[i] / h);
    for (let i = 1; i < n; i++) expect(r[i]).toBeGreaterThan(r[i - 1]);
    for (const x of r) { expect(x).toBeGreaterThanOrEqual(0.33); expect(x).toBeLessThanOrEqual(0.42); }
  });
  it("font ÷ height falls, within 0.375–0.5", () => {
    const r = g.sizes.map((h, i) => fontPx(g.label.font[i]) / h);
    for (let i = 1; i < n; i++) expect(r[i]).toBeLessThan(r[i - 1]);
    for (const x of r) { expect(x).toBeGreaterThanOrEqual(0.375); expect(x).toBeLessThanOrEqual(0.5); }
  });
  it("gap is 4 at 24 and 8 above", () => {
    expect(g.label.gap).toEqual([4, 8, 8, 8]);
  });
  it("value padding never exceeds label padding", () => {
    g.value.paddingInline.forEach((p, i) => expect(p).toBeLessThanOrEqual(g.label.paddingInline[i]));
  });
});

describe("D174 derivation", () => {
  it("snaps to the nearest step, ties down", () => {
    expect(snap(18, SPACE_SCALE)).toBe(16);
    expect(snap(9, SPACE_SCALE)).toBe(8);
    expect(snap(4.5, SPACE_SCALE)).toBe(4);
    expect(snap(6, SPACE_SCALE)).toBe(6);
    expect(snap(24, sizeScale)).toBe(24);
  });
  it("rule 1 moves a ramp row to 24; rule 2 scales by 0.75", () => {
    expect(deriveCompact("var(--psi-button-32-height)")).toBe("var(--psi-button-24-height)");
    expect(deriveCompact("var(--psi-control-40-height)")).toBe("var(--psi-control-24-height)");
    expect(deriveCompact("var(--psi-space-24)")).toBe("var(--psi-space-16)");
    expect(deriveCompact("var(--psi-size-32)")).toBe("var(--psi-size-24)");
    expect(() => deriveCompact("16rem")).toThrow();
  });

  const c = compactVars(componentVars);
  it("matches the spec's table", () => {
    const expected: Record<string, string> = {
      "--psi-button-default-height": "var(--psi-button-24-height)",
      "--psi-table-default-row-height": "var(--psi-table-24-row-height)",
      "--psi-table-default-font": "var(--psi-table-24-font)",
      "--psi-tabs-default-height": "var(--psi-tabs-24-height)",
      "--psi-skeleton-default-height": "var(--psi-control-24-height)",
      "--psi-field-label-font": "var(--psi-control-24-font)",
      "--psi-field-label-height": "16px",
      "--psi-field-gap": "var(--psi-space-4)",
      "--psi-field-column-gap": "var(--psi-space-8)",
      "--psi-nav-tree-item-height": "var(--psi-size-24)",
      "--psi-nav-tree-icon-gap": "var(--psi-space-6)",
      "--psi-app-shell-main-padding-inline": "var(--psi-space-16)",
      "--psi-app-shell-main-padding-block": "var(--psi-space-16)",
      "--psi-app-shell-sidebar-padding": "var(--psi-space-6)",
      "--psi-card-gap": "var(--psi-space-12)",
      "--psi-surface-padding": "var(--psi-space-16)",
    };
    for (const [name, value] of Object.entries(expected)) expect(c[name]?.compact, name).toBe(value);
  });
  it("covers every default-* alias, and every rule-1 target exists", () => {
    const all = Object.entries(componentVars).flatMap(([comp, vars]) =>
      Object.keys(vars).map((k) => `--psi-${comp}-${k}`));
    for (const name of all.filter((n) => /-default-/.test(n))) expect(c[name], name).toBeDefined();
    const names = new Set(all);
    for (const { compact } of Object.values(c)) {
      const ref = /^var\((--psi-(?!space-|size-|control-|text-)[a-z0-9-]+)\)$/.exec(compact)?.[1];
      if (ref) expect(names.has(ref), ref).toBe(true);
    }
  });
  it("label height is the line height of the compact label font", () => {
    expect(c["--psi-field-label-height"].compact).toBe("16px"); // text-12-16: 16px line
    expect(c["--psi-field-label-height"].default).toBe("20px");
  });
});

describe("D174 density CSS", () => {
  const css = emitDensityCSS();
  it("declares compact values under the attribute, then default values for nesting", () => {
    const compactAt = css.indexOf(':where([data-psi-density="compact"])');
    const defaultAt = css.indexOf(':where([data-psi-density="default"])');
    expect(compactAt).toBeGreaterThan(-1);
    expect(defaultAt).toBeGreaterThan(compactAt);
    expect(css.slice(compactAt, defaultAt)).toContain("--psi-card-gap: var(--psi-space-12);");
    expect(css.slice(defaultAt)).toContain("--psi-card-gap: var(--psi-space-16);");
    expect(css.slice(defaultAt)).toContain("--psi-button-default-height: var(--psi-button-32-height);");
    expect(css.startsWith("@layer psi.components {")).toBe(true);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/density.test.ts`
Expected: FAIL (`snap`, `deriveCompact`, `compactVars`, `emitDensityCSS` not exported).

- [ ] **Step 3: Implement the derivation in `density.ts`** (append)

```ts
import { sizeScale } from "../scales/sizes.js";

/** The spacing scale's steps (scales/spacing.ts). */
export const SPACE_SCALE = [0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120, 144] as const;
/** Compact is the 24 row of a 32 default: every non-ramp value scales by this. */
export const COMPACT_RATIO = 24 / 32;

/** The nearest step of `scale`, ties rounding down. */
export function snap(n: number, scale: readonly number[]): number {
  let best = scale[0];
  for (const step of scale) {
    if (Math.abs(step - n) < Math.abs(best - n)) best = step;
  }
  return best;
}

const RAMP = /^var\(--psi-([a-z0-9-]+?)-(32|40|48)-([a-z0-9-]+)\)$/;
const SCALE = /^var\(--psi-(space|size)-(\d+)\)$/;

/** Rule 1, else rule 2 (spec D174 §4). Throws on any other value. */
export function deriveCompact(value: string): string {
  const ramp = RAMP.exec(value);
  if (ramp) return `var(--psi-${ramp[1]}-24-${ramp[3]})`;
  const scaled = SCALE.exec(value);
  if (scaled) {
    const scale = scaled[1] === "space" ? SPACE_SCALE : sizeScale;
    return `var(--psi-${scaled[1]}-${snap(Number(scaled[2]) * COMPACT_RATIO, scale)})`;
  }
  throw new Error(`D174: no compact rule for ${value}`);
}

/** Container tokens compact reaches: rule 2, or rule 1 for field-label-font. */
export const COMPACT_TOKENS = [
  "field-label-font",
  "field-gap",
  "field-column-gap",
  "nav-tree-item-height",
  "nav-tree-icon-gap",
  "app-shell-main-padding-inline",
  "app-shell-main-padding-block",
  "app-shell-sidebar-padding",
  "card-gap",
  "surface-padding",
] as const;

/** Literals with no var() to derive from: the value is the line height of the
 * compact label font (text-12-16), so it is stated and the test pins it. */
export const COMPACT_FIXED: Record<string, string> = {
  "field-label-height": "16px",
};

/** Every token compact changes, by full name, with its compact and default
 * value. Every `default-*` alias is included by rule 1. */
export function compactVars(
  registry: Record<string, Record<string, string>>,
): Record<string, { compact: string; default: string }> {
  const flat = new Map<string, string>();
  for (const [component, vars] of Object.entries(registry)) {
    for (const [key, value] of Object.entries(vars)) flat.set(`${component}-${key}`, value);
  }
  const out: Record<string, { compact: string; default: string }> = {};
  const add = (short: string, compact: (v: string) => string) => {
    const value = flat.get(short);
    if (value === undefined) throw new Error(`D174: --psi-${short} is not a component token`);
    out[`--psi-${short}`] = { compact: compact(value), default: value };
  };
  for (const short of flat.keys()) if (/^[a-z-]+?-default-/.test(short)) add(short, deriveCompact);
  for (const short of COMPACT_TOKENS) add(short, deriveCompact);
  for (const [short, value] of Object.entries(COMPACT_FIXED)) add(short, () => value);
  return out;
}
```

(`skeleton-default-height` is a `default-` key, so the first loop derives it by rule 1: `control-40-height` → `control-24-height`. No existing component token contains `-default-`, checked at plan time.)

- [ ] **Step 4: Emit the CSS**

In `packages/tokens/scripts/emit-components.ts`, add:

```ts
import { compactVars } from "../src/components/density.js";

/** D174: compact values under the attribute, then the default values again so
 * `data-psi-density="default"` inside a compact subtree restores them. Both
 * blocks are zero-specificity and come after every :root block, so they win
 * on the element that carries the attribute. */
export function emitDensityCSS(): string {
  const entries = Object.entries(compactVars(componentVars));
  const block = (selector: string, pick: "compact" | "default") =>
    `  :where(${selector}) {\n${entries.map(([name, v]) => `    ${name}: ${v[pick]};`).join("\n")}\n  }`;
  return `@layer psi.components {\n${block('[data-psi-density="compact"]', "compact")}\n${block('[data-psi-density="default"]', "default")}\n}\n`;
}
```

In `packages/tokens/scripts/build.ts`, after the component loop and before `writeFileSync(join(distDir, "components.css"), …)`:

```ts
  // D174: density last, so its blocks follow every :root declaration.
  const densityCSS = emitDensityCSS();
  writeFileSync(join(componentsDir, "density.vars.css"), densityCSS);
  aggregate.push(densityCSS);
  console.log("  wrote dist/components/density.vars.css");
```

and import `emitDensityCSS` from `./emit-components.js`.

- [ ] **Step 5: Run the tests and build**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run && pnpm --filter @handamade/psi-tokens build`
Expected: PASS, and `packages/tokens/dist/components.css` ends with the two density blocks: `grep -c 'data-psi-density' packages/tokens/dist/components.css` prints `2`.

- [ ] **Step 6: Commit**

```bash
git add packages/tokens
git commit -m "feat(tokens): the geometry law, compact values derived from it, emitted under data-psi-density (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Button, IconButton, CopyButton

**Files:**
- Modify: `packages/react/src/Button/Button.tsx`, `button.module.css`, `Button.test.tsx`; `packages/react/src/IconButton/IconButton.tsx`, `icon-button.module.css`, `IconButton.test.tsx`; `packages/react/src/CopyButton/CopyButton.tsx`

**Interfaces:**
- Consumes: `--psi-button-default-{height,padding-inline,padding-inline-icon,gap,font,icon-size}` (Task 1).
- Produces: class `sizeDefault` on Button/IconButton when `size` is undefined. `FileTrigger` passes its props to `Button`, so it follows with no change.

- [ ] **Step 1: Change the tests first**

In `Button.test.tsx` replace the test `"defaults to neutral variant and size 32"` with:

```tsx
  it("defaults to neutral variant and the density's default size", () => {
    const { container } = render(<Button>Default</Button>);
    const btn = container.querySelector("button")!;
    expect(btn.className).toContain("neutral");
    expect(btn.className).toContain("sizeDefault");
    expect(btn.className).not.toContain("size32");
  });

  it("an explicit size wins", () => {
    const { container } = render(<Button size={32}>Thirty-two</Button>);
    expect(container.querySelector("button")!.className).toContain("size32");
  });
```

Add the same two tests to `IconButton.test.tsx` (render `<IconButton aria-label="Close"><IconClose /></IconButton>`, using the icon import the file already uses). If `CopyButton.test.tsx` asserts `size32`, change it to `sizeDefault`.

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Button src/IconButton src/CopyButton`
Expected: FAIL (`size32` found, `sizeDefault` missing).

- [ ] **Step 3: Implement**

`Button.tsx`: drop the `= 32` default from `size`, and pick the class with

```tsx
    size === undefined ? styles.sizeDefault : sizeClass[size],
```

Change the prop's JSDoc to `/** Height in px. Without it, 32, or 24 under data-psi-density="compact" (D174). */`. Do the same in `IconButton.tsx`. In `CopyButton.tsx`, drop `size = 32` so `undefined` reaches the button.

`button.module.css`: after the `.size48` block, add (same shape as `.size32`, bound to `default` tokens):

```css
/* D174: no size prop. The default-* tokens alias the 32 row, or the 24 row
   under data-psi-density="compact". */
.sizeDefault {
  height: var(--psi-button-default-height);
  padding-inline: var(--psi-button-default-padding-inline);
  gap: var(--psi-button-default-gap);
  font: var(--psi-button-font, var(--psi-button-default-font));
}
.sizeDefault:has(> svg:first-child) {
  padding-inline-start: var(--psi-button-default-padding-inline-icon);
}
.sizeDefault:has(> svg:last-child:not(:first-child)) {
  padding-inline-end: var(--psi-button-default-padding-inline-icon);
}
.sizeDefault > svg {
  inline-size: var(--psi-button-default-icon-size);
  block-size: var(--psi-button-default-icon-size);
  flex: none;
}
```

Copy any other `.size32 …` rule in the file (grep `size32`) the same way. `icon-button.module.css`:

```css
.sizeDefault {
  width: var(--psi-button-default-height);
  height: var(--psi-button-default-height);
}
```

plus a copy of any other `.size32` rule in that file.

- [ ] **Step 4: Run tests and lint**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Button src/IconButton src/CopyButton src/FileTrigger && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Button packages/react/src/IconButton packages/react/src/CopyButton
git commit -m "feat(react): Button and IconButton follow the density when no size is set (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Input, Select, FileInput

**Files:**
- Modify: `packages/react/src/Input/Input.tsx`, `input.module.css`, `Input.test.tsx`; `packages/react/src/Select/Select.tsx`, `select.module.css`, `Select.test.tsx`; `packages/react/src/FileInput/FileInput.tsx`, `file-input.module.css`, `FileInput.test.tsx`

**Interfaces:**
- Consumes: `--psi-input-default-*`, `--psi-select-default-*`, `--psi-file-input-default-*`.
- Produces: class `sizeDefault` on each when `size` is undefined.

- [ ] **Step 1: Write the failing tests**

In each of the three test files add:

```tsx
  it("renders the density's default size without a size prop, and an explicit size wins (D174)", () => {
    const { container, rerender } = render(<Input aria-label="Amount" />);
    expect(container.querySelector(".sizeDefault, [class*='sizeDefault']")).not.toBeNull();
    rerender(<Input aria-label="Amount" size={32} />);
    expect(container.querySelector("[class*='sizeDefault']")).toBeNull();
    expect(container.querySelector("[class*='size32']")).not.toBeNull();
  });
```

For Select render `<Select aria-label="Pair"><option>EUR/USD</option></Select>`; for FileInput use the minimal render its test file already uses. Replace any existing assertion that the default is `size32` with `sizeDefault`.

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Input src/Select src/FileInput`
Expected: FAIL.

- [ ] **Step 3: Implement**

In each `.tsx`: remove the `= 32` default (`Input` destructures `size = 32`, `Select` and `FileInput` likewise) and use `size === undefined ? styles.sizeDefault : sizeClass[size]` wherever `sizeClass[size]` is used. JSDoc as in Task 3.

`input.module.css`:

```css
.sizeDefault {
  height: var(--psi-input-default-height);
  padding-inline: var(--psi-input-default-padding-inline);
  font: var(--psi-input-default-font);
}
```

`select.module.css`:

```css
.sizeDefault {
  height: var(--psi-select-default-height);
  padding-inline-start: var(--psi-select-default-padding-inline);
  padding-inline-end: var(--psi-select-default-padding-inline-end);
  background-position:
    right calc(var(--psi-select-default-chevron-offset) + 6px) center,
    right calc(var(--psi-select-default-chevron-offset) + 2px) center;
  font: var(--psi-select-default-font);
}
```

`file-input.module.css`:

```css
.sizeDefault {
  height: var(--psi-file-input-default-height);
  font: var(--psi-file-input-default-font);
}

.sizeDefault > .segment,
.sizeDefault > .name {
  padding-inline: var(--psi-file-input-default-padding-inline);
}
```

In each file, grep `size32` for any further rule and copy it the same way.

- [ ] **Step 4: Run tests and lint**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Input src/Select src/FileInput src/Field && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Input packages/react/src/Select packages/react/src/FileInput
git commit -m "feat(react): Input, Select and FileInput follow the density when no size is set (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: SegmentedControl and Skeleton

**Files:**
- Modify: `packages/react/src/SegmentedControl/SegmentedControl.tsx`, `segmented.module.css`, `SegmentedControl.test.tsx`; `packages/react/src/Skeleton/Skeleton.tsx`, `skeleton.module.css`, `Skeleton.test.tsx`

**Interfaces:**
- Consumes: `--psi-segmented-default-{height,padding-x,font}`, `--psi-skeleton-default-height`.
- Produces: SegmentedControl renders `styles.sizeDefault` and `data-size="default"` without `size`; its overflow `Select` gets `size={undefined}` and so follows the density too. A block Skeleton without `size` renders `data-size="default"`.

- [ ] **Step 1: Write the failing tests**

`SegmentedControl.test.tsx`:

```tsx
  it("renders the density's default size without a size prop (D174)", () => {
    render(
      <SegmentedControl aria-label="View" value="a" onValueChange={() => {}}>
        <Segment value="a">A</Segment>
        <Segment value="b">B</Segment>
      </SegmentedControl>,
    );
    const group = screen.getByRole("radiogroup", { name: "View" });
    expect(group.className).toContain("sizeDefault");
    expect(group).toHaveAttribute("data-size", "default");
  });
```

(Use the segment component name and import the file already uses.)

`Skeleton.test.tsx`:

```tsx
  it("a block skeleton without size follows the density (D174)", () => {
    const { container } = render(<Skeleton variant="block" />);
    expect(container.querySelector("[data-psi-skeleton]")).toHaveAttribute("data-size", "default");
  });
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/SegmentedControl src/Skeleton`
Expected: FAIL.

- [ ] **Step 3: Implement**

`SegmentedControl.tsx`: drop `size = 32`; set `data-size={size ?? "default"}` and `styles[size === undefined ? "sizeDefault" : \`size${size}\`]`; keep passing `size={size}` to the overflow `Select` (now `undefined` by default). If any code reads `size` as a number (overflow measuring), read it through `const resolved = size ?? "default"` only for attributes, and leave numeric code paths on an explicit size. `segmented.module.css`:

```css
.sizeDefault {
  height: var(--psi-segmented-default-height);
}

.sizeDefault .segment {
  padding-inline: var(--psi-segmented-default-padding-x);
  font: var(--psi-segmented-default-font);
}
```

`Skeleton.tsx`: drop `size = 40`; `data-size={variant === "block" ? (size ?? "default") : undefined}`. `skeleton.module.css`:

```css
.skeleton[data-size="default"] { height: var(--psi-skeleton-default-height); }
```

- [ ] **Step 4: Run tests and lint**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/SegmentedControl src/Skeleton && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/SegmentedControl packages/react/src/Skeleton
git commit -m "feat(react): SegmentedControl and Skeleton follow the density when no size is set (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Table at 24, and Table's default size

**Files:**
- Modify: `packages/react/src/Table/Table.tsx`, `table.module.css`, `Table.test.tsx`, `Table.stories.tsx`

**Interfaces:**
- Consumes: `--psi-table-{24,32,40,48,default}-{row-height,cell-padding-x,font,header-font}`.
- Produces: `TableSize = 24 | 32 | 40 | 48`; the table renders `data-size="default"` without `size`; the table context's `size` is `TableSize | "default"`.

- [ ] **Step 1: Write the failing tests**

```tsx
  it("accepts size 24 (D174)", () => {
    render(
      <Table aria-label="Deals" size={24}>
        <TableBody><TableRow><TableCell>EUR/USD</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(screen.getByRole("table", { name: "Deals" })).toHaveAttribute("data-size", "24");
  });

  it("follows the density without a size prop (D174)", () => {
    render(
      <Table aria-label="Deals">
        <TableBody><TableRow><TableCell>EUR/USD</TableCell></TableRow></TableBody>
      </Table>,
    );
    expect(screen.getByRole("table", { name: "Deals" })).toHaveAttribute("data-size", "default");
  });
```

Replace any existing assertion that the default `data-size` is `"40"`.

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Table`
Expected: FAIL (TypeScript rejects `size={24}`; default is `"40"`).

- [ ] **Step 3: Implement**

`Table.tsx`: `export type TableSize = 24 | 32 | 40 | 48;`; remove `size = 40`; `data-size={size ?? "default"}`; context value `size: size ?? "default"` and widen the context type accordingly. JSDoc: `/** Row height in px. Without it, 40, or 24 under data-psi-density="compact" (D174). */`.

`table.module.css`: replace the hard fonts with the default tokens (identical values in default density):

```css
.table { /* existing rule */ font: var(--psi-table-default-font); }
.headerCell { /* existing rule */ font: var(--psi-table-default-header-font); }
.rowHeader { /* existing rule */ font: var(--psi-table-default-header-font); }
```

(edit the `font:` line inside each existing rule; leave `.caption` and `.captionDetail` alone). Then add the 24 and default rows beside the 32/40/48 blocks, in the same shape, each also setting the font:

```css
.table[data-size="24"] { font: var(--psi-table-24-font); }
.table[data-size="24"] .cell,
.table[data-size="24"] .headerCell {
  height: var(--psi-table-24-row-height);
  padding-inline: var(--psi-table-24-cell-padding-x);
}
.table[data-size="24"] .headerCell,
.table[data-size="24"] .rowHeader { font: var(--psi-table-24-header-font); }
.table[data-size="24"] .caption {
  padding-inline: var(--psi-table-24-cell-padding-x);
}

.table[data-size="default"] .cell,
.table[data-size="default"] .headerCell {
  height: var(--psi-table-default-row-height);
  padding-inline: var(--psi-table-default-cell-padding-x);
}
.table[data-size="default"] .caption {
  padding-inline: var(--psi-table-default-cell-padding-x);
}
```

and for 32/40/48 add `.table[data-size="N"] { font: var(--psi-table-N-font); }` plus the header-font line, so an explicit size inside compact keeps 14/20. Keep the `.table[data-size] .selectCell` block after all of these. The selection checkbox: in a 24 row the cell has no block padding (D172), so the checkbox's own 24 × 24 hit area fits; Task 9's interaction spec measures it.

Add a `Size24` story to `Table.stories.tsx` next to `Size32`, same content with `size={24}`.

- [ ] **Step 4: Run tests and lint**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Table && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Table
git commit -m "feat(react): Table size 24 with 12/16 text, and Table follows the density (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Tabs, Field, NavTree

**Files:**
- Modify: `packages/react/src/Tabs/tabs.module.css`, `Tabs.test.tsx`; `packages/react/src/Field/field.module.css`, `Field.test.tsx`; `packages/react/src/NavTree/nav-tree.module.css`, `NavTree.test.tsx`

**Interfaces:**
- Consumes: `--psi-tabs-default-{height,padding-x}`, `--psi-field-label-font`, `--psi-nav-tree-item-height`. AppShell, Card and Panel already bind the tokens compact changes, so they need no CSS change.

- [ ] **Step 1: Write the failing tests**

These files assert on CSS text, as `Field.test.tsx:209` already does (read the module source with the same helper that test uses). Add:

```tsx
  it("binds the label font token (D174)", () => {
    expect(label).toMatch(/font:\s*var\(--psi-field-label-font\);/);
  });
```

to `Field.test.tsx` (reusing that test's `label` rule extraction), and the equivalent to `Tabs.test.tsx` (`/height:\s*var\(--psi-tabs-default-height\);/` and `/padding-inline:\s*var\(--psi-tabs-default-padding-x\);/`) and `NavTree.test.tsx` (`/min-height:\s*var\(--psi-nav-tree-item-height\);/`, twice).

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Tabs src/Field src/NavTree`
Expected: FAIL.

- [ ] **Step 3: Implement**

- `tabs.module.css:46-47`: `height: var(--psi-tabs-default-height); padding-inline: var(--psi-tabs-default-padding-x);`
- `field.module.css:11`: `font: var(--psi-field-label-font);`
- `nav-tree.module.css:28` and `:90`: `min-height: var(--psi-nav-tree-item-height);`

- [ ] **Step 4: Run tests and lint**

Run: `pnpm --filter @handamade/psi-react exec vitest run src/Tabs src/Field src/NavTree src/Toolbar && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Tabs packages/react/src/Field packages/react/src/NavTree
git commit -m "feat(react): Tabs, Field and NavTree read the tokens compact density changes (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Density stories and axe

**Files:**
- Create: `packages/react/src/Density/Density.stories.tsx`
- Modify: `packages/react/src/a11y.axe.test.tsx`

**Interfaces:**
- Produces: story ids `foundations-density--gallery` and `foundations-density--dense-screen` (Task 9 opens them). Every measured element carries a `data-testid` listed below.

- [ ] **Step 1: Write the stories**

```tsx
import type { Meta, StoryObj } from "@storybook/react";
import {
  AppShell, Button, Card, Field, FieldStack, IconButton, Input, NavTree, NavTreeItem, Panel,
  Segment, SegmentedControl, Select, Skeleton, Tab, TabList, Tabs, Table, TableBody, TableCell,
  TableHead, TableHeaderCell, TableRow,
} from "../index.js";

const meta: Meta = { title: "Foundations/Density" };
export default meta;

function Sample() {
  return (
    <div className="psi-stack psi-gap-12">
      <div className="psi-cluster psi-gap-8">
        <Button data-testid="button">Place bid</Button>
        <Button data-testid="button-32" size={32}>Size 32</Button>
        <IconButton data-testid="icon-button" aria-label="Refresh">⟳</IconButton>
        <SegmentedControl data-testid="segmented" aria-label="Type" value="ioc" onValueChange={() => {}}>
          <Segment value="ioc">IOC</Segment>
          <Segment value="gtc">GTC</Segment>
        </SegmentedControl>
      </div>
      <FieldStack>
        <Field label="Amount"><Input data-testid="input" defaultValue="5m" /></Field>
        <Field label="Pair"><Select data-testid="select"><option>EUR/USD</option></Select></Field>
      </FieldStack>
      <Table data-testid="table" aria-label="Deals" selectable>
        <TableHead><TableRow><TableHeaderCell>Pair</TableHeaderCell><TableHeaderCell>Rate</TableHeaderCell></TableRow></TableHead>
        <TableBody>
          <TableRow id="1"><TableCell>EUR/USD</TableCell><TableCell>1.08442</TableCell></TableRow>
          <TableRow id="2"><TableCell>USD/JPY</TableCell><TableCell>151.377</TableCell></TableRow>
        </TableBody>
      </Table>
      <Skeleton data-testid="skeleton" variant="block" />
      <Card data-testid="card">Card</Card>
    </div>
  );
}

export const Gallery: StoryObj = {
  render: () => (
    <div className="psi-cluster psi-gap-24" style={{ alignItems: "start" }}>
      <section aria-label="Default density" data-testid="default">
        <Sample />
      </section>
      <section aria-label="Compact density" data-psi-density="compact" data-testid="compact">
        <Sample />
        <div data-psi-density="default" data-testid="nested-default">
          <Button data-testid="nested-button">Default inside compact</Button>
        </div>
      </section>
    </div>
  ),
};

export const DenseScreen: StoryObj = {
  render: () => (
    <div data-psi-density="compact">
      <AppShell
        nav={<NavTree aria-label="Desk"><NavTreeItem href="#" current>Prices</NavTreeItem><NavTreeItem href="#">Orders</NavTreeItem></NavTree>}
      >
        <div className="psi-stack psi-gap-8">
          <Tabs defaultValue="deals"><TabList aria-label="Book"><Tab value="deals">Deals</Tab><Tab value="positions">Positions</Tab></TabList></Tabs>
          <Panel><Sample /></Panel>
        </div>
      </AppShell>
    </div>
  ),
};
```

Adjust each component's import name and minimal props to the real API before running (check `packages/react/src/index.ts` and each component's own stories; e.g. the segment component's name, `AppShell`'s nav prop, `Tabs` children). Keep the `data-testid` values exactly as written; Task 9 depends on them. If a component does not forward `data-testid`, wrap it in `<span data-testid="…">` and measure its first child in Task 9.

- [ ] **Step 2: Add axe**

In `a11y.axe.test.tsx`, add an entry to the existing table of cases:

```tsx
  ["Compact density (D174)", <div data-psi-density="compact"><Button>Go</Button><Field label="Amount"><Input /></Field><Table aria-label="Deals" size={24}><TableBody><TableRow><TableCell>EUR/USD</TableCell></TableRow></TableBody></Table></div>],
```

- [ ] **Step 3: Run Storybook build and tests**

Run: `pnpm build && pnpm --filter @handamade/psi-react exec vitest run src/a11y.axe.test.tsx`
Expected: PASS; `apps/storybook/storybook-static/index.json` contains `foundations-density--gallery` and `foundations-density--dense-screen`.

- [ ] **Step 4: Commit**

```bash
git add packages/react/src/Density packages/react/src/a11y.axe.test.tsx
git commit -m "test(react): density gallery and dense-screen stories, axe under compact (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Interaction spec (measured in a browser)

**Files:**
- Create: `apps/storybook/vr/density.interaction.spec.ts`

**Interfaces:**
- Consumes: the two story ids and `data-testid`s of Task 8.

- [ ] **Step 1: Write the spec**

```ts
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D174 — compact density, measured. jsdom has no layout, so heights, fonts
 * and target sizes are read here, in Chromium. No screenshots. */

const GALLERY = "/iframe.html?id=foundations-density--gallery&globals=theme:light";

const box = (page: Page, scope: string, id: string) =>
  page.locator(`[data-testid="${scope}"] [data-testid="${id}"]`).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { h: Math.round(r.height), w: Math.round(r.width), font: getComputedStyle(el).fontSize };
  });

test("compact takes sized controls to 24; default stays 32 @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  for (const id of ["button", "input", "select"]) {
    expect((await box(page, "default", id)).h, `${id} default`).toBe(32);
    expect((await box(page, "compact", id)).h, `${id} compact`).toBe(24);
  }
  expect((await box(page, "compact", "icon-button")).h).toBe(24);
  expect((await box(page, "compact", "skeleton")).h).toBe(24);
  expect((await box(page, "default", "skeleton")).h).toBe(40);
});

test("an explicit size wins under compact @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  expect((await box(page, "compact", "button-32")).h).toBe(32);
});

test("default nested in compact restores default @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  expect((await box(page, "compact", "nested-button")).h).toBe(32);
});

test("compact Table rows are 24 with 12px text; Field labels are 12px @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  const rows = await page.locator('[data-testid="compact"] [data-testid="table"] tbody tr').evaluateAll((trs) =>
    trs.map((tr) => ({ h: Math.round(tr.getBoundingClientRect().height), font: getComputedStyle(tr.querySelector("td")!).fontSize })));
  for (const r of rows.slice(0, -1)) expect(r.h).toBe(24); // the last row has no bottom border
  expect(rows[0].font).toBe("12px");
  const label = await page.locator('[data-testid="compact"] label').first().evaluate((el) => getComputedStyle(el).fontSize);
  expect(label).toBe("12px");
  const defaultRow = await page.locator('[data-testid="default"] [data-testid="table"] tbody tr').first()
    .evaluate((tr) => Math.round(tr.getBoundingClientRect().height));
  expect(defaultRow).toBe(40);
});

test("every interactive target under compact is at least 24 × 24 @interaction", async ({ page }) => {
  await page.goto(GALLERY, { waitUntil: "networkidle" });
  const small = await page.locator('[data-testid="compact"]').evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("button, input, select, [role=radio], [role=checkbox], a[href]")]
      .map((el) => {
        // A native checkbox's target is its label or cell; measure the closest clickable box.
        const target = el.matches("input[type=checkbox]") ? (el.closest("label, td, th") as HTMLElement) ?? el : el;
        const r = target.getBoundingClientRect();
        return { what: el.outerHTML.slice(0, 80), w: r.width, h: r.height };
      })
      .filter((t) => t.w < 24 || t.h < 24));
  expect(small).toEqual([]);
});
```

- [ ] **Step 2: Run it locally against a static Storybook**

Run: `pnpm build && pnpm --dir apps/storybook exec playwright test vr/density.interaction.spec.ts --grep @interaction`
(If the config's web server needs a different invocation, use the one `apps/storybook/vr/README.md` gives for interaction specs; interaction specs do not use snapshots and run on macOS.)
Expected: PASS. If a measured value differs, fix the component or token, never the expected value: the expected values are the spec's.

- [ ] **Step 3: Commit**

```bash
git add apps/storybook/vr/density.interaction.spec.ts
git commit -m "test(storybook): measure compact density in a browser (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Guidance, docs, changeset, gates

**Files:**
- Modify: `packages/tokens/src/guidance.ts`, `CLAUDE.md` (decision log line), sized components' JSDoc already done
- Create: `.changeset/d174-compact-density.md`

- [ ] **Step 1: Guidance**

In `guidance.ts` `geometry`, add:

```ts
    law:
      "The control ramp obeys a law (D174), checked in CI: heights are the size scale 24/32/40/48; label padding ÷ height rises with size within 0.33–0.42; font size ÷ height falls within 0.375–0.5; gap is 4 at 24 and 8 above; value padding never exceeds label padding; radius is size-invariant. A component that adds a size row must fit it.",
    density:
      "Dense screens: put data-psi-density=\"compact\" on the root or a region, not size={24} on every control (D174). Without a size prop, Button, IconButton, CopyButton, FileTrigger, Input, Select, FileInput, SegmentedControl, Skeleton, Table and Tabs take the 24 row there; Field labels drop to 12/16; Field, NavTree, AppShell, Card and Panel spacing tightens by 0.75, snapped to the spacing scale. size still wins. data-psi-density=\"default\" inside restores default. Reading text stays 14/20; Combobox, Dialog, Toolbar, Checkbox, Radio and Switch do not change.",
```

Run `pnpm --filter @handamade/psi-tokens exec vitest run` and update any guidance snapshot test (e.g. `generate-mcp-exports.test.ts`) only for these two keys.

- [ ] **Step 2: CLAUDE.md decision log**

Change `decision log **D1–D163, D165–D168, D170**` to `decision log **D1–D163, D165–D174**` only if D171–D173 specs are on `main` (they are as of `03b3de83`); otherwise add `, D174`.

- [ ] **Step 3: Changeset**

`.changeset/d174-compact-density.md`:

```md
---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

Compact density (D174). Put `data-psi-density="compact"` on any element and the controls inside it default to 24px, Table rows to 24px with 12/16 text, Field labels to 12/16, and Field, NavTree, AppShell, Card and Panel spacing tightens; `data-psi-density="default"` inside restores it, and a `size` prop always wins. `Table` gains `size={24}`. New tokens: `--psi-*-default-*`, `--psi-field-label-font`, `--psi-nav-tree-item-height`, `--psi-table-{size}-font` and `-header-font`. Without the attribute nothing changes.
```

- [ ] **Step 4: Run every gate**

Run: `source ~/.nvm/nvm.sh && nvm use && pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`
Expected: all PASS. If `check-docs-drift` names files, update the stated counts it names.

- [ ] **Step 5: Commit**

```bash
git add packages/tokens/src/guidance.ts CLAUDE.md .changeset/d174-compact-density.md packages/tokens/__tests__
git commit -m "docs: guidance and changeset for compact density (D174)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: VR baselines (after push, in CI)**

Existing snapshots must not change. The two `foundations-density--*` stories and `data-display-table--size-24` (or the Table story id CI reports) are new, so CI's `vr` fails on them until their renders (`test-results/**/*-actual.png` in the `vr-baselines` artifact) are committed as baselines. Any *other* failing story is a regression in default density: fix it, do not re-baseline it.
