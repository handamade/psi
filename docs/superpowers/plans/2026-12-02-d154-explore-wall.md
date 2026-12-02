# The explorer's wall (D154, PR 1 of 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `/docs/explore/`: every Psi component as a live grid of its variants and sizes, filtered by component, variant, size, state and theme, with the filters in the URL.

**Architecture:** Specimen files in `packages/docs` say how to render a component; their axis values come from `manifest.json`. Astro renders every cell to static, inert HTML at build, and one `client:only` toolbar shows and hides cells through the DOM. One generated stylesheet forces interaction states and makes a nested theme look like a page theme.

**Tech Stack:** Astro 7, React 19, Psi, PostCSS 8, Vitest 3, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-d154-explore-design.md`. This plan is its first PR. The inspector, the Tokens view, the token graph, the cells' "Inspect" buttons and the `pick` and `token` parameters are PR 2; Compare and `view`/`by` are PR 3.

**What was tried before writing this:** on 2026-12-02 the code of Tasks 1 to 3, and `state.ts`, `apply.ts` and their tests from Task 4, ran against the 0.41.0 build outside the repo and passed. The 39 specimens make 255 cells, about 96 KB of HTML and 7 KB gzipped before the wrappers. `SpecimenGrid.tsx`, `ExploreToolbar.tsx`, `registry.ts` and `sections.ts` only typechecked. The Astro pages, the CSS file and every Playwright test have not run: expect to adjust those.

## Global Constraints

- Node 24 (`.nvmrc`); pnpm 11.9. Run `node -v` before the first pnpm command.
- Work in `.claude/worktrees/d154-explore` on branch `d154-explore`. Never switch the branch of another checkout.
- No published package changes, so **no changeset**. If a change in `packages/react`, `packages/tokens` or `packages/mcp` turns out to be needed, stop and ask.
- Never hardcode a colour in CSS; bind `var(--psi-*)`. Spacing uses Psi's tokens. `pnpm lint` checks both.
- Sizes are px numbers, never S/M/L. Variants are flat.
- Specimens and site code import Psi from `@handamade/psi-react`, never from a subpath.
- Nothing in the repo may name the private request register, its ids or a consumer.
- Check that D154 is still free before the PR: no other `## Decisions` entry, branch or open PR claims it.
- Do not push or open a PR without the user's go-ahead.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## File Structure

| File | Responsibility |
|---|---|
| `packages/docs/src/specimen.ts` | Specimen type; expanding one into cells; finding values not covered |
| `packages/docs/specimens/*.tsx` | 39 specimens, one for each docs page |
| `packages/docs/src/explore-css.ts` | The two stylesheet transforms |
| `apps/site/src/explore/state.ts` | The filter state and the URL; pure |
| `apps/site/src/explore/apply.ts` | Puts the state on the static wall |
| `apps/site/src/explore/registry.ts`, `sections.ts` | Loads the specimens; the page's data and its markdown twin |
| `apps/site/src/explore/SpecimenGrid.tsx`, `ExploreToolbar.tsx` | One section's cells; the filters |
| `apps/site/src/pages/docs/explore.astro`, `explore.md.ts`, `explore.css.ts`, `explore/frame/[slug]/[index].astro` | The routes |
| `apps/site/src/styles/explore.css` | The page's layout |
| `apps/site/site-gate/explore.spec.ts` | Browser tests |

---

### Task 1: Expanding a specimen into cells

**Files:**
- Create: `packages/docs/src/specimen.ts`
- Modify: `packages/docs/package.json` (exports), `packages/docs/tsconfig.json` (include)
- Test: `packages/docs/__tests__/specimen.test.ts`

**Interfaces:**
- Consumes: `ExportInfo` from `packages/docs/src/types.ts`.
- Produces: `Axes<C, K>`, `Skip`, `Specimen<P>`, `defineSpecimen(specimen)`, `Cell`, `Grid`, `literalValues(type)`, `expandSpecimen(slug, info, specimen): Grid`, `uncovered(info, specimen, grid): string[]`, all from `@handamade/psi-docs/specimen`.

- [ ] **Step 1: Prepare the worktree**

```bash
cd /Users/dmytrokurkin/Projects/dku/ds/.claude/worktrees/d154-explore
node -v
git fetch origin && git rebase origin/main
pnpm install --frozen-lockfile && pnpm build
```

Expected: Node 24, a clean rebase, a build that passes. `fix/components-index` (an index page at `/docs/components/`) may have merged by then. It touches `apps/site/src/lib/twins.ts` and `apps/site/site-gate/docs.spec.ts`, which Tasks 5 and 6 edit too, so keep both changes.

- [ ] **Step 2: Write the failing test** in `packages/docs/__tests__/specimen.test.ts`

```ts
import { describe, expect, it } from "vitest";

import { expandSpecimen, literalValues, uncovered, type Specimen } from "../src/specimen";
import type { ExportInfo } from "../src/types";

const info: ExportInfo = {
  name: "Thing",
  description: "",
  props: [
    { name: "variant", type: '"a" | "b"', required: false, default: "a", description: "" },
    { name: "size", type: "24 | 32", required: false, default: 32, description: "" },
    { name: "open", type: "boolean", required: false, default: null, description: "" },
  ],
};
type P = { variant?: string; size?: number; open?: boolean };
const of = (s: Partial<Specimen<P>>) => ({ render: () => null, ...s }) as Specimen;

describe("literalValues", () => {
  it("reads numbers and strings, and nothing else", () => {
    expect(literalValues("24 | 32")).toEqual([24, 32]);
    expect(literalValues('"a" | "b"')).toEqual(["a", "b"]);
    for (const t of ["boolean", "string", "string | null", '"sidebar"', "(a: string) => void"]) {
      expect(literalValues(t), t).toBeNull();
    }
  });
});

describe("expandSpecimen", () => {
  it("crosses two axes", () => {
    const g = expandSpecimen("thing", info, of({ rows: "variant", columns: "size" }));
    expect(g.cells.map((c) => c.id)).toEqual(["thing/a/24", "thing/a/32", "thing/b/24", "thing/b/32"]);
    expect(g.cells[2]).toMatchObject({ label: "b, 24", props: { variant: "b", size: 24 }, variant: "b", size: "24" });
  });

  it("fills the filter values of a one-axis cell from the defaults", () => {
    const g = expandSpecimen("thing", info, of({ rows: "variant" }));
    expect(g.cells.map((c) => [c.id, c.variant, c.size])).toEqual([["thing/a", "a", "32"], ["thing/b", "b", "32"]]);
  });

  it("makes one cell of no axes, then one per extra", () => {
    const g = expandSpecimen("thing", info, of({ extras: { open: { open: true } } }));
    expect(g.cells.map((c) => c.id)).toEqual(["thing/default", "thing/+open"]);
    expect(g.cells[1].props).toEqual({ open: true });
  });

  it("refuses an axis that is not a literal prop, and a skip with no reason", () => {
    expect(() => expandSpecimen("thing", info, of({ rows: "open" }))).toThrow(/"open" is not a prop with literal values/);
    expect(() => expandSpecimen("thing", info, of({ skip: [{ prop: "size", reason: " " }] }))).toThrow(/no reason/);
  });
});

describe("uncovered", () => {
  const left = (s: Partial<Specimen<P>>) => uncovered(info, of(s), expandSpecimen("thing", info, of(s)));
  it("lists what is not shown, not the default and not skipped", () => {
    expect(left({ rows: "variant" })).toEqual(["size=24"]);
    expect(left({ rows: "variant", skip: [{ prop: "size", value: 24, reason: "r" }] })).toEqual([]);
    expect(left({ extras: { b: { variant: "b" } }, skip: [{ prop: "size", reason: "r" }] })).toEqual([]);
  });
});
```

- [ ] **Step 3: Run it and see it fail**

Run: `pnpm --dir packages/docs exec vitest run __tests__/specimen.test.ts`
Expected: FAIL, `../src/specimen` cannot be resolved.

- [ ] **Step 4: Write `packages/docs/src/specimen.ts`**

```ts
import type { ComponentProps, ElementType, ReactNode } from "react";

import type { ExportInfo } from "./types.js";

/** The props a specimen's cells may set: picked from the component's own, so a
 * renamed prop fails the typecheck. */
export type Axes<C extends ElementType, K extends keyof ComponentProps<C>> = Partial<Pick<ComponentProps<C>, K>>;

export interface Skip {
  prop: string;
  /** Left out: the whole prop is skipped. */
  value?: string | number;
  /** Why the wall does not show it. */
  reason: string;
}

/** One docs page's grid on /docs/explore/ (D154). The axis values come from
 * manifest.json, never from the specimen file. */
export interface Specimen<P extends object = object> {
  rows?: keyof P & string;
  columns?: keyof P & string;
  render: (props: P) => ReactNode;
  /** Named sets of props, shown once each at the component's defaults. */
  extras?: Record<string, P>;
  skip?: Skip[];
  /** Rendered in an iframe: it brings landmarks or answers to the viewport. */
  frame?: boolean;
  /** Needs JavaScript to look right. */
  hydrate?: boolean;
}

export const defineSpecimen = <P extends object>(specimen: Specimen<P>): Specimen<P> => specimen;

export interface Cell {
  /** "button/accent/32", "button/+disabled", "dialog/default". */
  id: string;
  /** "accent, 32". */
  label: string;
  props: Record<string, unknown>;
  row: string;
  column: string;
  /** What the filters compare: the value shown, or the component's default. */
  variant: string | null;
  size: string | null;
}

export interface Grid {
  rows: string[];
  columns: string[];
  cells: Cell[];
}

/** `24 | 32` or `"a" | "b"` as values; null when the type is anything else or
 * has a single value. */
export function literalValues(type: string): Array<string | number> | null {
  const values = type.split(" | ").map((part) => {
    if (/^\d+$/.test(part)) return Number(part);
    return part.match(/^"([^"]*)"$/)?.[1] ?? null;
  });
  return values.length > 1 && values.every((v) => v !== null) ? (values as Array<string | number>) : null;
}

function axis(info: ExportInfo, prop: string | undefined, skip: Skip[]): Array<string | number | null> {
  if (prop === undefined) return [null];
  const found = info.props.find((p) => p.name === prop);
  const values = found && literalValues(found.type);
  if (!values) throw new Error(`specimen ${info.name}: "${prop}" is not a prop with literal values in manifest.json`);
  return values.filter((v) => !skip.some((s) => s.prop === prop && s.value === v));
}

const defaultOf = (info: ExportInfo, prop: string): string | null => {
  const p = info.props.find((q) => q.name === prop);
  if (!p || !literalValues(p.type) || p.default === null) return null;
  // The manifest repeats a discriminated union's default, one line per member.
  return String(p.default).split("\n")[0];
};

export function expandSpecimen(slug: string, info: ExportInfo, specimen: Specimen): Grid {
  const skip = specimen.skip ?? [];
  for (const s of skip) if (!s.reason.trim()) throw new Error(`specimen ${info.name}: skip "${s.prop}" has no reason`);
  const rows = axis(info, specimen.rows, skip);
  const columns = axis(info, specimen.columns, skip);

  const cell = (id: string, label: string, row: string, column: string, props: Record<string, unknown>): Cell => ({
    id: `${slug}/${id}`,
    label,
    props,
    row,
    column,
    variant: props.variant === undefined ? defaultOf(info, "variant") : String(props.variant),
    size: props.size === undefined ? defaultOf(info, "size") : String(props.size),
  });

  const cells = rows.flatMap((r) =>
    columns.map((c) => {
      const parts = [r, c].filter((v) => v !== null).map(String);
      const props: Record<string, unknown> = {};
      if (specimen.rows && r !== null) props[specimen.rows] = r;
      if (specimen.columns && c !== null) props[specimen.columns] = c;
      return cell(parts.join("/") || "default", parts.join(", ") || "default", String(r ?? ""), String(c ?? ""), props);
    }),
  );
  const extras = Object.entries(specimen.extras ?? {}).map(([name, props]) =>
    cell(`+${name}`, name, `+${name}`, String(columns[0] ?? ""), { ...props }),
  );
  return {
    rows: [...rows.map((r) => String(r ?? "")), ...extras.map((e) => e.row)],
    columns: columns.map((c) => String(c ?? "")),
    cells: [...cells, ...extras],
  };
}

/** Literal values of the export's props that no cell shows, that are not the
 * default and that no `skip` explains: `["variant=ghost"]`. */
export function uncovered(info: ExportInfo, specimen: Specimen, grid: Grid): string[] {
  return info.props.flatMap((p) =>
    (literalValues(p.type) ?? [])
      .filter((v) => defaultOf(info, p.name) !== String(v))
      .filter((v) => !grid.cells.some((c) => c.props[p.name] === v))
      .filter((v) => !(specimen.skip ?? []).some((s) => s.prop === p.name && (s.value === undefined || s.value === v)))
      .map((v) => `${p.name}=${v}`),
  );
}
```

In `packages/docs/package.json`, add to `exports`:

```json
"./specimen": "./src/specimen.ts",
```

In `packages/docs/tsconfig.json`:

```json
"include": ["src", "examples", "specimens", "__tests__"]
```

- [ ] **Step 5: Run it and see it pass**

Run: `pnpm --dir packages/docs exec vitest run __tests__/specimen.test.ts`
Expected: PASS, 6 tests.

- [ ] **Step 6: Commit**

```bash
git add packages/docs
git commit -m "feat(docs): specimens expand into cells from the manifest (D154)"
```

---

### Task 2: The 39 specimens

**Files:**
- Create: `packages/docs/specimens/<slug>.tsx`, one for each entry in `componentPages`
- Test: `packages/docs/__tests__/specimens.test.ts`

**Interfaces:**
- Consumes: `defineSpecimen`, `Axes`, `expandSpecimen`, `uncovered` (Task 1); `getExport`, `componentPages`.
- Produces: each file's default export, a `Specimen`.

A value counts as covered when a cell shows it, when it is the prop's default, or when `skip` gives a reason. The rule reads the page's main export, `members[0]`. If a newer Psi has a new component, prop or value, the test names it: add the axis or a `skip`.

- [ ] **Step 1: Write the failing test** in `packages/docs/__tests__/specimens.test.ts`

```ts
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { getExport } from "../src/node";
import { componentPages } from "../src/pages";
import { expandSpecimen, uncovered, type Specimen } from "../src/specimen";

const dir = join(__dirname, "..", "specimens");
const files = readdirSync(dir).map((f) => f.replace(/\.tsx$/, ""));
const specimenOf = async (slug: string) =>
  ((await import(/* @vite-ignore */ join(dir, `${slug}.tsx`))) as { default: Specimen }).default;

describe("specimens", () => {
  it("there is one for each docs page", () => {
    expect([...files].sort()).toEqual(componentPages.map((p) => p.slug).sort());
  });

  it.each(componentPages.map((p) => [p.slug, p.members[0]]))("%s shows or skips every literal value", async (slug, name) => {
    const s = await specimenOf(slug);
    expect(uncovered(getExport(name), s, expandSpecimen(slug, getExport(name), s))).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `pnpm --dir packages/docs exec vitest run __tests__/specimens.test.ts`
Expected: FAIL, no such directory `specimens`.

- [ ] **Step 3: Write the specimens**

`packages/docs/specimens/app-shell.tsx`:

```tsx
import type { ComponentProps } from "react";
import { AppShell, NavBar, NavItem, NavTree, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof AppShell, "sidebarOpen" | "sidebarMotion">;
const header: ComponentProps<typeof AppShell>["header"] = <NavBar fluid navLabel="Example" brand={<strong>Acme</strong>} />;

export default defineSpecimen<P>({
  frame: true,
  extras: { "sidebar closed": { sidebarOpen: false } },
  skip: [{ prop: "sidebarMotion", reason: "Motion only; both look the same at rest." }],
  render: (props) => (
    <AppShell
      {...props}
      style={{ blockSize: 240 }}
      header={header}
      sidebar={
        <NavTree aria-label="Workspace">
          <NavItem href="#" current>Overview</NavItem>
          <NavItem href="#">Reports</NavItem>
        </NavTree>
      }
    >
      <Text>Overview</Text>
    </AppShell>
  ),
});
```

`packages/docs/specimens/aspect-ratio.tsx`:

```tsx
import { AspectRatio, Skeleton } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen({
  render: () => (
    <div style={{ inlineSize: 160 }}>
      <AspectRatio ratio={16 / 9}>
        <Skeleton variant="block" />
      </AspectRatio>
    </div>
  ),
});
```

`packages/docs/specimens/banner.tsx`:

```tsx
import { Banner } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Banner, "variant" | "title">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { "no title": { title: undefined } },
  render: (props) => (
    <div style={{ inlineSize: 400 }}>
      <Banner title="Title" {...props}>Billing is read-only on Sunday.</Banner>
    </div>
  ),
});
```

`packages/docs/specimens/button.tsx`:

```tsx
import { Button } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Button, "variant" | "size" | "type" | "disabled" | "href">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  extras: { disabled: { disabled: true }, link: { href: "#" } },
  skip: [{ prop: "type", reason: "Form behaviour, not a look." }],
  render: (props) => <Button {...props}>Save</Button>,
});
```

`packages/docs/specimens/card.tsx`:

```tsx
import { Card, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Card, "variant" | "hoverLift">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { "hover lift": { hoverLift: true } },
  render: (props) => (
    <div style={{ inlineSize: 240 }}>
      <Card {...props}>
        <Text weight="medium">Spring release</Text>
        <Text tone="secondary">New themes and two fixes.</Text>
      </Card>
    </div>
  ),
});
```

`packages/docs/specimens/checkbox.tsx`:

```tsx
import { Checkbox } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Checkbox, "defaultChecked" | "indeterminate" | "disabled">;

export default defineSpecimen<P>({
  // `indeterminate` is a DOM property, so it needs JavaScript to show.
  hydrate: true,
  extras: {
    checked: { defaultChecked: true },
    indeterminate: { indeterminate: true },
    disabled: { disabled: true },
  },
  render: (props) => <Checkbox {...props}>Email me</Checkbox>,
});
```

`packages/docs/specimens/combobox.tsx`:

```tsx
import { Combobox, type ComboboxOption } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Combobox, "size" | "error" | "disabled" | "clearable">;

const options: ComboboxOption[] = [
  { value: "ber", label: "Berlin" },
  { value: "osl", label: "Oslo" },
];

export default defineSpecimen<P>({
  columns: "size",
  extras: { error: { error: true }, disabled: { disabled: true }, clearable: { clearable: true } },
  render: (props) => (
    <div style={{ inlineSize: 160 }}>
      <Combobox aria-label="City" options={options} defaultValue="ber" {...props} />
    </div>
  ),
});
```

`packages/docs/specimens/copy-button.tsx`:

```tsx
import { CopyButton } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof CopyButton, "variant" | "size">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  render: (props) => <CopyButton value="psi" {...props} />,
});
```

`packages/docs/specimens/count.tsx`:

```tsx
import { Count } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Count, "tone">;

export default defineSpecimen<P>({ rows: "tone", render: (props) => <Count value={12} {...props} /> });
```

`packages/docs/specimens/cursor-pagination.tsx`:

```tsx
import { CursorPagination } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof CursorPagination, "size" | "hasPrevious">;
const none = () => {};

export default defineSpecimen<P>({
  columns: "size",
  extras: { "first page": { hasPrevious: false } },
  render: (props) => <CursorPagination hasPrevious hasNext onPrevious={none} onNext={none} {...props} />,
});
```

`packages/docs/specimens/description-list.tsx`:

```tsx
import { DescriptionItem, DescriptionList } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof DescriptionList, "layout" | "gap">;

export default defineSpecimen<P>({
  rows: "layout",
  columns: "gap",
  render: (props) => (
    <DescriptionList {...props}>
      <DescriptionItem term="Plan">Team</DescriptionItem>
      <DescriptionItem term="Seats">12</DescriptionItem>
    </DescriptionList>
  ),
});
```

`packages/docs/specimens/dialog.tsx`:

```tsx
import { Button } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen<{ width?: number; placement?: string }>({
  skip: [
    { prop: "width", reason: "An overlay: the wall shows its trigger." },
    { prop: "placement", reason: "An overlay: the wall shows its trigger." },
  ],
  render: () => <Button variant="neutral">Open dialog</Button>,
});
```

`packages/docs/specimens/field-stack.tsx`:

```tsx
import { Field, FieldStack, Input } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof FieldStack, "labelPosition" | "gap">;

export default defineSpecimen<P>({
  rows: "labelPosition",
  columns: "gap",
  render: (props) => (
    <FieldStack {...props}>
      <Field label="Name">
        <Input />
      </Field>
      <Field label="Email">
        <Input type="email" />
      </Field>
    </FieldStack>
  ),
});
```

`packages/docs/specimens/field.tsx`:

```tsx
import { Field, Input } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Field, "labelPosition" | "controlWidth" | "error" | "required" | "description">;

export default defineSpecimen<P>({
  rows: "labelPosition",
  columns: "controlWidth",
  extras: {
    description: { description: "We only send receipts." },
    error: { error: "Enter an address with an @." },
    required: { required: true },
  },
  render: (props) => (
    <Field label="Email" {...props}>
      <Input type="email" />
    </Field>
  ),
});
```

`packages/docs/specimens/icon-button.tsx`:

```tsx
import { IconButton, IconEdit } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof IconButton, "variant" | "size" | "disabled">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  extras: { disabled: { disabled: true } },
  render: (props) => (
    <IconButton aria-label="Edit" {...props}>
      <IconEdit aria-hidden="true" />
    </IconButton>
  ),
});
```

`packages/docs/specimens/inline-alert.tsx`:

```tsx
import { InlineAlert } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof InlineAlert, "variant" | "title">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { "no title": { title: undefined } },
  render: (props) => (
    <div style={{ inlineSize: 400 }}>
      <InlineAlert title="Title" {...props}>Your edits are not saved yet.</InlineAlert>
    </div>
  ),
});
```

`packages/docs/specimens/input.tsx`:

```tsx
import { Input } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Input, "size" | "type" | "error" | "disabled" | "defaultValue">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { filled: { defaultValue: "Ada" }, error: { error: true }, disabled: { disabled: true } },
  skip: [{ prop: "type", reason: "The browser's own controls, not Psi's look." }],
  render: (props) => (
    <div style={{ inlineSize: 160 }}>
      <Input aria-label="Name" placeholder="Name" {...props} />
    </div>
  ),
});
```

`packages/docs/specimens/link.tsx`:

```tsx
import { Link } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Link, "current">;

export default defineSpecimen<P>({
  extras: { current: { current: true } },
  render: (props) => <Link href="#" {...props}>Release notes</Link>,
});
```

`packages/docs/specimens/menu.tsx`:

```tsx
import { Button, IconChevronDown } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen<{ placement?: string }>({
  skip: [{ prop: "placement", reason: "An overlay: the wall shows its trigger." }],
  render: () => (
    <Button variant="neutral">
      Actions
      <IconChevronDown aria-hidden="true" />
    </Button>
  ),
});
```

`packages/docs/specimens/nav-bar.tsx`:

```tsx
import { Button, NavBar } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof NavBar, "fluid">;

export default defineSpecimen<P>({
  frame: true,
  extras: { fluid: { fluid: true } },
  render: (props) => (
    <NavBar brand={<strong>Acme</strong>} navLabel="Example" actions={<Button>Sign up</Button>} {...props}>
      <a href="#">Product</a>
      <a href="#">Pricing</a>
    </NavBar>
  ),
});
```

`packages/docs/specimens/nav-tree.tsx`:

```tsx
import { Count, NavGroup, NavItem, NavTree } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen({
  render: () => (
    <div style={{ inlineSize: 240 }}>
      <NavTree aria-label="Example">
        <NavItem href="#" current>Introduction</NavItem>
        <NavGroup label="Components" open onOpenChange={() => {}}>
          <NavItem href="#" count={<Count value={4} />}>Button</NavItem>
          <NavItem href="#">Field</NavItem>
        </NavGroup>
      </NavTree>
    </div>
  ),
});
```

`packages/docs/specimens/page-heading.tsx`:

```tsx
import { PageHeading } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen({ render: () => <PageHeading>Team settings</PageHeading> });
```

`packages/docs/specimens/pagination.tsx`:

```tsx
import { Pagination } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Pagination, "page">;

export default defineSpecimen<P>({
  extras: { "first page": { page: 1 } },
  render: (props) => <Pagination page={3} pageCount={12} onPageChange={() => {}} {...props} />,
});
```

`packages/docs/specimens/panel.tsx`:

```tsx
import { Panel, Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Panel, "padding">;

export default defineSpecimen<P>({
  columns: "padding",
  render: (props) => (
    <Panel {...props}>
      <Text>Next invoice on 1 March.</Text>
    </Panel>
  ),
});
```

`packages/docs/specimens/radio-group.tsx`:

```tsx
import { Radio, RadioGroup } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof RadioGroup, "orientation" | "disabled">;

export default defineSpecimen<P>({
  rows: "orientation",
  extras: { disabled: { disabled: true } },
  render: (props) => (
    <RadioGroup aria-label="Plan" defaultValue="team" {...props}>
      <Radio value="solo">Solo</Radio>
      <Radio value="team">Team</Radio>
    </RadioGroup>
  ),
});
```

`packages/docs/specimens/segmented-control.tsx`:

```tsx
import { Segment, SegmentedControl } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof SegmentedControl, "size" | "fill">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { fill: { fill: true } },
  render: (props) => (
    <SegmentedControl aria-label="View" value="list" onValueChange={() => {}} {...props}>
      <Segment value="list">List</Segment>
      <Segment value="board">Board</Segment>
      <Segment value="map" disabled>Map</Segment>
    </SegmentedControl>
  ),
});
```

`packages/docs/specimens/select.tsx`:

```tsx
import { Select } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Select, "size" | "error" | "disabled">;

export default defineSpecimen<P>({
  columns: "size",
  extras: { error: { error: true }, disabled: { disabled: true } },
  render: (props) => (
    <div style={{ inlineSize: 160 }}>
      <Select aria-label="Region" {...props}>
        <option>Europe</option>
      </Select>
    </div>
  ),
});
```

`packages/docs/specimens/skeleton.tsx`:

```tsx
import { Skeleton } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Skeleton, "variant" | "size" | "lines">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  extras: { "three lines": { variant: "text", lines: 3 } },
  render: (props) => (
    <div style={{ inlineSize: 120 }}>
      <Skeleton {...props} />
    </div>
  ),
});
```

`packages/docs/specimens/skip-link.tsx`:

```tsx
import { SkipLink } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

// Invisible until focused: the Focus state shows it.
export default defineSpecimen({
  render: () => (
    <div style={{ inlineSize: 240, blockSize: 64 }}>
      <SkipLink href="#main">Skip to content</SkipLink>
    </div>
  ),
});
```

`packages/docs/specimens/stack.tsx`:

```tsx
import { Stack, Tag } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Stack, "align" | "gap">;

export default defineSpecimen<P>({
  rows: "align",
  columns: "gap",
  render: (props) => (
    <div style={{ inlineSize: 120 }}>
      <Stack {...props}>
        <Tag>One</Tag>
        <Tag>Second</Tag>
      </Stack>
    </div>
  ),
});
```

`packages/docs/specimens/switch.tsx`:

```tsx
import { Switch } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Switch, "defaultChecked" | "disabled">;

export default defineSpecimen<P>({
  extras: { on: { defaultChecked: true }, disabled: { disabled: true } },
  render: (props) => <Switch {...props}>Weekly digest</Switch>,
});
```

`packages/docs/specimens/table.tsx`:

```tsx
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeaderCell, TableRow } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Table, "size">;

export default defineSpecimen<P>({
  columns: "size",
  render: (props) => (
    <Table {...props}>
      <TableCaption>Workspaces</TableCaption>
      <TableHead>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell numeric>Seats</TableHeaderCell>
        </TableRow>
      </TableHead>
      <TableBody>
        <TableRow>
          <TableCell rowHeader>Aurora</TableCell>
          <TableCell numeric>12</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
});
```

`packages/docs/specimens/tabs.tsx`:

```tsx
import { Tab, TabList, TabPanel, Tabs } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Tabs, "orientation">;

export default defineSpecimen<P>({
  rows: "orientation",
  render: (props) => (
    <Tabs value="overview" onValueChange={() => {}} {...props}>
      <TabList aria-label="Account">
        <Tab value="overview">Overview</Tab>
        <Tab value="billing">Billing</Tab>
        <Tab value="audit" disabled>Audit</Tab>
      </TabList>
      <TabPanel value="overview">Your plan and members.</TabPanel>
    </Tabs>
  ),
});
```

`packages/docs/specimens/tag.tsx`:

```tsx
import { Tag } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Tag, "variant" | "subtle" | "struck" | "onDismiss">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { subtle: { subtle: true }, struck: { struck: true }, dismissible: { onDismiss: () => {} } },
  render: (props) => <Tag {...props}>Berlin</Tag>,
});
```

`packages/docs/specimens/text.tsx`:

```tsx
import { Text } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Text, "as" | "size" | "weight" | "tone" | "struck">;

export default defineSpecimen<P>({
  rows: "weight",
  columns: "size",
  extras: { secondary: { tone: "secondary" }, struck: { struck: true } },
  skip: [{ prop: "as", reason: "The element, not a look." }],
  render: (props) => <Text {...props}>Themes resolve at build time.</Text>,
});
```

`packages/docs/specimens/textarea.tsx`:

```tsx
import { Textarea } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Textarea, "error" | "disabled" | "maxLength">;

export default defineSpecimen<P>({
  extras: { counter: { maxLength: 200 }, error: { error: true }, disabled: { disabled: true } },
  render: (props) => (
    <div style={{ inlineSize: 240 }}>
      <Textarea aria-label="Note" placeholder="Note" {...props} />
    </div>
  ),
});
```

`packages/docs/specimens/toast.tsx`:

```tsx
import { Toast } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Toast, "variant" | "politeness" | "onDismiss">;

export default defineSpecimen<P>({
  rows: "variant",
  extras: { dismissible: { onDismiss: () => {} } },
  skip: [{ prop: "politeness", reason: "How it is announced, not a look." }],
  render: (props) => <Toast {...props}>Changes saved.</Toast>,
});
```

`packages/docs/specimens/toolbar.tsx`:

```tsx
import { Button, Input, Toolbar } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Toolbar, "align" | "gap" | "as">;

export default defineSpecimen<P>({
  rows: "align",
  columns: "gap",
  skip: [{ prop: "as", reason: "The element, not a look." }],
  render: (props) => (
    <Toolbar {...props}>
      <Input aria-label="Search" placeholder="Search" />
      <Button size={40}>Filter</Button>
    </Toolbar>
  ),
});
```

`packages/docs/specimens/tooltip.tsx`:

```tsx
import { IconButton, IconCopy } from "@handamade/psi-react";
import { defineSpecimen } from "../src/specimen";

export default defineSpecimen<{ placement?: string }>({
  skip: [{ prop: "placement", reason: "An overlay: the wall shows its trigger." }],
  render: () => (
    <IconButton aria-label="Copy link" variant="ghost">
      <IconCopy aria-hidden="true" />
    </IconButton>
  ),
});
```

- [ ] **Step 4: Run the tests and the typecheck**

Run: `pnpm --dir packages/docs exec vitest run && pnpm --dir packages/docs exec tsc -p tsconfig.json`
Expected: PASS. If `tsc` reports errors in files this task did not touch, compare with `origin/main` and leave those alone.

- [ ] **Step 5: Commit**

```bash
git add packages/docs
git commit -m "feat(docs): a specimen for every docs page (D154)"
```

---

### Task 3: The stylesheet transforms

**Files:**
- Create: `packages/docs/src/explore-css.ts`
- Modify: `packages/docs/package.json` (export, `postcss` dependency), `pnpm-lock.yaml`
- Test: `packages/docs/__tests__/explore-css.test.ts`

**Interfaces:**
- Consumes: `reactRoot`, `tokensRoot` from `packages/docs/src/node.ts`.
- Produces: `forceStates(css)`, `scopeRoot(css)`, `exploreCss({ base, components, utilities, react })`, each returning a string, from `@handamade/psi-docs/explore-css`. The attributes are `data-psi-force` (space-separated `hover`, `focus-visible`, `active`) and `data-explore-scope`.

- [ ] **Step 1: Add the dependency**

Run: `pnpm --dir packages/docs add postcss@8.5.33`
Expected: `postcss` in `dependencies`; the lockfile changes only for this package.

- [ ] **Step 2: Write the failing test** in `packages/docs/__tests__/explore-css.test.ts`

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { forceStates, scopeRoot } from "../src/explore-css";
import { reactRoot, tokensRoot } from "../src/node";

const FORCED = (s: string) => `:is(:${s}, [data-psi-force~="${s}"] *)`;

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
    expect(scopeRoot(readFileSync(join(tokensRoot, "dist", "components.css"), "utf8"))).toContain("--psi-button-radius:");
    expect(scopeRoot(readFileSync(join(tokensRoot, "dist", "utilities.css"), "utf8"))).toContain("--psi-duration-150: 0.01ms");
  });
});
```

- [ ] **Step 3: Run it and see it fail**

Run: `pnpm --dir packages/docs exec vitest run __tests__/explore-css.test.ts`
Expected: FAIL, `../src/explore-css` cannot be resolved.

- [ ] **Step 4: Write `packages/docs/src/explore-css.ts`**

```ts
import postcss, { type Declaration } from "postcss";

/** Each dynamic pseudo-class also matches inside `[data-psi-force~="<state>"]`
 * (D154). `:is()` takes its most specific argument, so specificity is
 * unchanged; a whole copy in the same layers keeps the source order, which a
 * sheet of extra rules would not. Selectors only: `@media (forced-colors:
 * active)` is not a pseudo-class. */
export function forceStates(css: string): string {
  const root = postcss.parse(css);
  root.walkRules((rule) => {
    rule.selector = rule.selector.replace(
      /(?<!:):(hover|focus-visible|active)(?![\w-])/g,
      (_, state: string) => `:is(:${state}, [data-psi-force~="${state}"] *)`,
    );
  });
  return root.toString();
}

const isRoot = (selectors: string[]) =>
  selectors.some((s) => s.trim() === ":root" || s.trim() === ":where(:root)");

/** Declares again, inside `[data-explore-scope]`, the custom properties a sheet
 * puts on `:root`, so text styles and geometry substitute as they would on a
 * page in that theme (D154). Font roles are left to inherit. */
export function scopeRoot(css: string): string {
  const root = postcss.parse(css);
  root.walkComments((c) => void c.remove());
  root.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && /keyframes$/.test((rule.parent as postcss.AtRule).name)) {
      rule.remove();
      return;
    }
    if (!isRoot(rule.selectors)) {
      rule.remove();
      return;
    }
    rule.each((node) => {
      const prop = (node as Declaration).prop ?? "";
      if (!prop.startsWith("--psi-") || prop.startsWith("--psi-font-")) node.remove();
    });
    rule.selector = ":where([data-explore-scope])";
  });
  // Empty shells, innermost first. A block-less `@layer a, b;` statement has no nodes and stays.
  let removed = true;
  while (removed) {
    removed = false;
    root.walk((node) => {
      if ("nodes" in node && Array.isArray(node.nodes) && node.nodes.length === 0) {
        node.remove();
        removed = true;
      }
    });
  }
  return root.toString();
}

export function exploreCss(sheets: { base: string; components: string; utilities: string; react: string }): string {
  return [
    scopeRoot(sheets.base),
    scopeRoot(sheets.components),
    scopeRoot(sheets.utilities),
    forceStates(sheets.utilities),
    forceStates(sheets.react),
  ].join("\n");
}
```

In `packages/docs/package.json`, add to `exports`:

```json
"./explore-css": "./src/explore-css.ts",
```

- [ ] **Step 5: Run it and see it pass**

Run: `pnpm --dir packages/docs exec vitest run __tests__/explore-css.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 6: Commit**

```bash
git add packages/docs pnpm-lock.yaml
git commit -m "feat(docs): stylesheets that force states and scope a theme (D154)"
```

---

### Task 4: Filter state and the URL

**Files:**
- Create: `apps/site/src/explore/state.ts`, `apps/site/src/explore/apply.ts`
- Test: `apps/site/src/__tests__/explore.test.ts`

**Interfaces:**
- Consumes: `THEMES`, `ThemeName` from `@handamade/psi-docs`.
- Produces: `FORCES`, `Force`, `ExploreState`, `Options` (`{ variants: string[]; sizes: string[] }`), `DEFAULTS`, `parseState(search, options)`, `stateToSearch(state)`, `applyState(wall, state): number`.
- The wall's markup contract, which Task 5 renders: `[data-section="<names>"]` holds `[data-explore-scope]`, which holds `[data-head="<column>"]` and `[data-row]`, which holds `[data-cell][data-variant][data-size][data-column]`. A framed cell holds `iframe[data-frame="<url>"]`.

- [ ] **Step 1: Write the failing test** in `apps/site/src/__tests__/explore.test.ts`

```ts
import { beforeEach, describe, expect, it } from "vitest";

import { applyState } from "../explore/apply";
import { DEFAULTS, parseState, stateToSearch, type ExploreState } from "../explore/state";

const options = { variants: ["accent", "danger"], sizes: ["24", "32"] };

describe("the URL", () => {
  it("round-trips every parameter", () => {
    const state: ExploreState = { q: "but ton", variant: "danger", size: "24", state: "pressed", theme: "ember" };
    expect(parseState(stateToSearch(state), options)).toEqual(state);
  });

  it("leaves defaults out and drops values that do not exist", () => {
    expect(stateToSearch(DEFAULTS)).toBe("");
    expect(parseState("?variant=primary&size=99&state=on&theme=blue&x=1", options)).toEqual(DEFAULTS);
  });
});

describe("applyState", () => {
  let wall: HTMLElement;
  const cell = (id: string, variant: string, size: string) =>
    `<div data-cell="${id}" data-variant="${variant}" data-size="${size}" data-column="${size}"></div>`;
  const hidden = (selector: string) => wall.querySelector<HTMLElement>(selector)!.hidden;

  beforeEach(() => {
    wall = document.createElement("div");
    wall.innerHTML = `
      <section data-section="Button"><div data-explore-scope data-psi-theme="light">
        <span data-head="24"></span><span data-head="32"></span>
        <div data-row="accent">${cell("a24", "accent", "24")}${cell("a32", "accent", "32")}</div>
        <div data-row="danger">${cell("d24", "danger", "24")}${cell("d32", "danger", "32")}</div>
      </div></section>
      <section data-section="AppShell"><div data-explore-scope>
        <div data-row=""><div data-cell="s"><iframe data-frame="/f/"></iframe></div></div>
      </div></section>`;
  });

  it("shows everything by default", () => {
    expect(applyState(wall, DEFAULTS)).toBe(5);
  });

  it("hides cells, and the rows, heads and sections they leave empty", () => {
    expect(applyState(wall, { ...DEFAULTS, variant: "danger", size: "32" })).toBe(1);
    expect(hidden('[data-cell="d32"]')).toBe(false);
    expect(hidden('[data-row="accent"]')).toBe(true);
    expect(hidden('[data-head="24"]')).toBe(true);
    expect(hidden('[data-head="32"]')).toBe(false);
    expect(hidden('[data-section="AppShell"]')).toBe(true);
    expect(applyState(wall, DEFAULTS)).toBe(5);
    expect(hidden('[data-row="accent"]')).toBe(false);
  });

  it("matches the text against the section's names, in any case", () => {
    expect(applyState(wall, { ...DEFAULTS, q: " APPsh " })).toBe(1);
  });

  it("sets the theme and the forced state on scopes and frames", () => {
    applyState(wall, { ...DEFAULTS, theme: "ember", state: "pressed" });
    const scope = wall.querySelector<HTMLElement>("[data-explore-scope]")!;
    expect(scope.dataset.psiTheme).toBe("ember");
    expect(scope.dataset.psiForce).toBe("hover active");
    expect(wall.querySelector("iframe")!.getAttribute("src")).toBe("/f/?theme=ember&force=hover+active");
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `pnpm --dir apps/site exec vitest run src/__tests__/explore.test.ts`
Expected: FAIL, `../explore/apply` cannot be resolved.

- [ ] **Step 3: Write `apps/site/src/explore/state.ts`**

```ts
import { THEMES, type ThemeName } from "@handamade/psi-docs";

/** The `data-psi-force` value each State option sets. A pressed control is also hovered. */
export const FORCES = { rest: "", hover: "hover", focus: "focus-visible", pressed: "hover active" } as const;
export type Force = keyof typeof FORCES;

export interface ExploreState {
  q: string;
  variant: string;
  size: string;
  state: Force;
  theme: ThemeName;
}
export interface Options {
  variants: string[];
  sizes: string[];
}

export const DEFAULTS: ExploreState = { q: "", variant: "", size: "", state: "rest", theme: "light" };

/** A value that does not exist is dropped, never an error. */
export function parseState(search: string, options: Options): ExploreState {
  const params = new URLSearchParams(search);
  const pick = <T extends string>(key: string, allowed: readonly T[], fallback: T): T =>
    allowed.find((v) => v === params.get(key)) ?? fallback;
  return {
    q: params.get("q") ?? DEFAULTS.q,
    variant: pick("variant", options.variants, DEFAULTS.variant),
    size: pick("size", options.sizes, DEFAULTS.size),
    state: pick("state", Object.keys(FORCES) as Force[], DEFAULTS.state),
    theme: pick("theme", THEMES, DEFAULTS.theme),
  };
}

/** "" or "?size=32&theme=dark": defaults are left out. */
export function stateToSearch(state: ExploreState): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(DEFAULTS) as Array<keyof ExploreState>) {
    if (state[key] !== DEFAULTS[key]) params.set(key, state[key]);
  }
  const text = params.toString();
  return text && `?${text}`;
}
```

- [ ] **Step 4: Write `apps/site/src/explore/apply.ts`**

```ts
import { FORCES, type ExploreState } from "./state";

const all = (root: ParentNode, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];

/** Shows the state on the server-rendered wall and returns how many cells are
 * left. The wall is static HTML, so this is the only code that touches it. */
export function applyState(wall: HTMLElement, state: ExploreState): number {
  const force = FORCES[state.state];
  const q = state.q.trim().toLowerCase();
  let shown = 0;

  for (const section of all(wall, "[data-section]")) {
    const named = section.dataset.section!.toLowerCase().includes(q);
    let left = 0;
    for (const cell of all(section, "[data-cell]")) {
      const match =
        named &&
        (!state.variant || cell.dataset.variant === state.variant) &&
        (!state.size || cell.dataset.size === state.size);
      cell.hidden = !match;
      if (match) left += 1;
    }
    for (const row of all(section, "[data-row]")) row.hidden = !row.querySelector("[data-cell]:not([hidden])");
    for (const head of all(section, "[data-head]")) {
      head.hidden = !all(section, "[data-cell]:not([hidden])").some((c) => c.dataset.column === head.dataset.head);
    }
    section.hidden = left === 0;
    shown += left;
  }

  for (const scope of all(wall, "[data-explore-scope]")) {
    scope.dataset.psiTheme = state.theme;
    scope.dataset.psiForce = force;
  }
  for (const frame of wall.querySelectorAll<HTMLIFrameElement>("iframe[data-frame]")) {
    const src = `${frame.dataset.frame}?${new URLSearchParams({ theme: state.theme, force })}`;
    if (frame.getAttribute("src") !== src) frame.setAttribute("src", src);
  }
  return shown;
}
```

- [ ] **Step 5: Run it and see it pass**

Run: `pnpm --dir apps/site exec vitest run src/__tests__/explore.test.ts`
Expected: PASS, 6 tests.

- [ ] **Step 6: Commit**

```bash
git add apps/site/src
git commit -m "feat(site): the explorer's filter state, in the URL and on the wall (D154)"
```

---

### Task 5: The page

**Files:**
- Create: `apps/site/src/explore/{registry.ts,sections.ts,SpecimenGrid.tsx,ExploreToolbar.tsx}`, `apps/site/src/styles/explore.css`, `apps/site/src/pages/docs/{explore.astro,explore.md.ts,explore.css.ts}`, `apps/site/src/pages/docs/explore/frame/[slug]/[index].astro`
- Modify: `apps/site/src/components/DocsShell.tsx`, `apps/site/src/chrome/SiteChrome.tsx`, `apps/site/src/styles/chrome.css`, `apps/site/src/content/docs-nav.ts`, `apps/site/src/lib/twins.ts`, `apps/site/astro.config.ts`
- Test: `apps/site/src/__tests__/explore-sections.test.ts`

**Interfaces:**
- Consumes: everything Tasks 1 to 4 produce.
- Produces: `specimens`, `sections: Section[]`, `options: Options`, `exploreMd()`; the routes `/docs/explore/`, `/docs/explore.md`, `/docs/explore.css` and `/docs/explore/frame/<slug>/<index>/?theme=<theme>&force=<states>`.

- [ ] **Step 1: Write the failing test** in `apps/site/src/__tests__/explore-sections.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { componentPages } from "@handamade/psi-docs";

import { exploreMd, options, sections } from "../explore/sections";

describe("the explorer's sections", () => {
  it("has one for each docs page, in order", () => {
    expect(sections.map((s) => s.slug)).toEqual(componentPages.map((p) => p.slug));
  });

  it("gives every cell its own id", () => {
    const ids = sections.flatMap((s) => s.grid.cells.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("offers each size once, ascending, and each variant once", () => {
    expect(options.sizes).toEqual([...options.sizes].sort((a, b) => Number(a) - Number(b)));
    expect(options.sizes).toContain("32");
    expect(new Set(options.variants).size).toBe(options.variants.length);
  });

  it("writes every component into the twin", () => {
    const md = exploreMd();
    for (const p of componentPages) expect(md).toContain(`## [${p.title}](`);
    expect(md).toContain("`accent, 32`");
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `pnpm --dir apps/site exec vitest run src/__tests__/explore-sections.test.ts`
Expected: FAIL, `../explore/sections` cannot be resolved.

- [ ] **Step 3: Write `apps/site/src/explore/registry.ts`**

```ts
import type { Specimen } from "@handamade/psi-docs/specimen";

const modules = import.meta.glob<{ default: Specimen }>("../../../../packages/docs/specimens/*.tsx", { eager: true });

export const specimens: Record<string, Specimen> = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path.match(/\/([^/]+)\.tsx$/)![1], mod.default]),
);
```

- [ ] **Step 4: Write `apps/site/src/explore/sections.ts`**

```ts
import { componentPages } from "@handamade/psi-docs";
import { expandSpecimen, type Grid } from "@handamade/psi-docs/specimen";
import { getExport } from "@handamade/psi-docs/node";

import { specimens } from "./registry";
import type { Options } from "./state";

export interface Section {
  slug: string;
  title: string;
  /** What the text filter searches: every export on the docs page. */
  names: string;
  /** "variant × size, 34 specimens". */
  summary: string;
  hydrate: boolean;
  grid: Grid;
}

export const sections: Section[] = componentPages.map((page) => {
  const specimen = specimens[page.slug];
  if (!specimen) throw new Error(`explore: no specimen for the docs page "${page.slug}"`);
  const grid = expandSpecimen(page.slug, getExport(page.members[0]), specimen);
  const count = `${grid.cells.length} ${grid.cells.length === 1 ? "specimen" : "specimens"}`;
  const axes = [specimen.rows, specimen.columns].filter(Boolean).join(" × ");
  return {
    slug: page.slug,
    title: page.title,
    names: page.members.join(" "),
    summary: axes ? `${axes}, ${count}` : count,
    hydrate: specimen.hydrate ?? false,
    grid,
  };
});

const cells = sections.flatMap((s) => s.grid.cells);
const distinct = (values: Array<string | null>) => [...new Set(values.filter((v): v is string => v !== null))];

export const options: Options = {
  variants: distinct(cells.map((c) => c.variant)),
  sizes: distinct(cells.map((c) => c.size)).sort((a, b) => Number(a) - Number(b)),
};

/** The markdown twin, /docs/explore.md. */
export function exploreMd(): string {
  return [
    "# Explore",
    "",
    "Every Psi component with the variants, sizes and states the explorer shows, from /docs/explore/.",
    "",
    ...sections.flatMap((s) => [
      `## [${s.title}](https://psi.kurkin.de/docs/components/${s.slug}.md)`,
      "",
      `${s.summary}: ${s.grid.cells.map((c) => `\`${c.label}\``).join(" · ")}`,
      "",
    ]),
  ].join("\n");
}
```

- [ ] **Step 5: Run the test and see it pass**

Run: `pnpm --dir apps/site exec vitest run src/__tests__/explore-sections.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 6: Write `apps/site/src/explore/SpecimenGrid.tsx`**

```tsx
import type { Grid } from "@handamade/psi-docs/specimen";

import { specimens } from "./registry";

/** One docs page's cells. Plain HTML unless its specimen asks for `hydrate`:
 * each specimen is inert, so nothing in it takes focus or is read aloud. */
export function SpecimenGrid({ slug, title, grid }: { slug: string; title: string; grid: Grid }) {
  const { render, frame } = specimens[slug];
  return (
    <div className="explore-grid" style={{ gridTemplateColumns: `auto repeat(${grid.columns.length}, max-content)` }}>
      {grid.columns.length > 1 && (
        <div className="explore-row">
          {grid.columns.map((c, i) => (
            <span key={c} className="explore-label" data-head={c} style={{ gridColumn: i + 2 }}>
              {c}
            </span>
          ))}
        </div>
      )}
      {grid.rows.map((row) => (
        <div key={row} className="explore-row" data-row={row}>
          <span className="explore-label">{row.replace(/^\+/, "")}</span>
          {grid.cells.map((cell, index) =>
            cell.row === row ? (
              <div
                key={cell.id}
                data-cell={cell.id}
                data-variant={cell.variant ?? undefined}
                data-size={cell.size ?? undefined}
                data-column={cell.column}
                style={{ gridColumn: grid.columns.indexOf(cell.column) + 2 }}
              >
                {frame ? (
                  <iframe
                    className="explore-frame"
                    title={`${title}, ${cell.label}`}
                    data-frame={`/docs/explore/frame/${slug}/${index}/`}
                    src={`/docs/explore/frame/${slug}/${index}/`}
                    loading="lazy"
                  />
                ) : (
                  <div className="explore-specimen" inert>
                    {render(cell.props)}
                  </div>
                )}
              </div>
            ) : null,
          )}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 7: Write `apps/site/src/explore/ExploreToolbar.tsx`**

```tsx
import { useEffect, useState } from "react";
import { Button, InlineAlert, Input, Select, Text, Toolbar } from "@handamade/psi-react";
import { THEMES } from "@handamade/psi-docs";

import { applyState } from "./apply";
import { DEFAULTS, parseState, stateToSearch, type ExploreState, type Options } from "./state";

const STATES = { rest: "At rest", hover: "Hover", focus: "Focus", pressed: "Pressed" } as const;
const THEME_LABELS = { light: "Light", dark: "Dark", acme: "Acme", ember: "Ember" } as const;

/** Mounted with client:only, so reading `location` while rendering is safe and
 * a page without JavaScript shows no dead controls. */
export function ExploreToolbar({ variants, sizes }: Options) {
  const [state, setState] = useState<ExploreState>(() => parseState(location.search, { variants, sizes }));
  const [shown, setShown] = useState<number | null>(null);
  const set = (patch: Partial<ExploreState>) => setState((s) => ({ ...s, ...patch }));

  useEffect(() => {
    setShown(applyState(document.getElementById("explore-wall")!, state));
    history.replaceState(history.state, "", location.pathname + stateToSearch(state) + location.hash);
  }, [state]);

  return (
    <>
      <Toolbar role="search" aria-label="Filter specimens">
        <Input type="search" aria-label="Component" placeholder="Component" value={state.q} onChange={(e) => set({ q: e.target.value })} />
        <Select aria-label="Variant" value={state.variant} onChange={(e) => set({ variant: e.target.value })}>
          <option value="">All variants</option>
          {variants.map((v) => <option key={v}>{v}</option>)}
        </Select>
        <Select aria-label="Size" value={state.size} onChange={(e) => set({ size: e.target.value })}>
          <option value="">All sizes</option>
          {sizes.map((v) => <option key={v}>{v}</option>)}
        </Select>
        <Select aria-label="State" value={state.state} onChange={(e) => set({ state: e.target.value as ExploreState["state"] })}>
          {Object.entries(STATES).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </Select>
        <Select aria-label="Specimen theme" value={state.theme} onChange={(e) => set({ theme: e.target.value as ExploreState["theme"] })}>
          {THEMES.map((v) => <option key={v} value={v}>{THEME_LABELS[v]}</option>)}
        </Select>
      </Toolbar>
      <div role="status">
        <Text tone="secondary">{shown === null ? "" : `${shown} ${shown === 1 ? "specimen" : "specimens"}`}</Text>
      </div>
      {shown === 0 && (
        <InlineAlert
          title="No specimens match"
          action={<Button onClick={() => setState({ ...DEFAULTS, state: state.state, theme: state.theme })}>Clear filters</Button>}
        >
          Not every component has every variant and size.
        </InlineAlert>
      )}
    </>
  );
}
```

- [ ] **Step 8: Write the generated stylesheet's route**, `apps/site/src/pages/docs/explore.css.ts`

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { APIRoute } from "astro";
import { exploreCss } from "@handamade/psi-docs/explore-css";
import { reactRoot, tokensRoot } from "@handamade/psi-docs/node";

const token = (name: string) => readFileSync(join(tokensRoot, "dist", name), "utf8");

export const GET: APIRoute = () =>
  new Response(
    exploreCss({
      base: token("base.css"),
      components: token("components.css"),
      utilities: token("utilities.css"),
      react: readFileSync(join(reactRoot, "dist", "styles.css"), "utf8"),
    }),
    { headers: { "content-type": "text/css; charset=utf-8" } },
  );
```

- [ ] **Step 9: Write the twin's route**, `apps/site/src/pages/docs/explore.md.ts`

```ts
import type { APIRoute } from "astro";
import { exploreMd } from "../../explore/sections";

export const GET: APIRoute = () =>
  new Response(exploreMd(), { headers: { "content-type": "text/markdown; charset=utf-8" } });
```

In `apps/site/src/lib/twins.ts`, after the changelog's entry:

```ts
    { url: "/docs/explore.md", title: "Explore", summary: "Every component with the variants, sizes and states it has." },
```

- [ ] **Step 10: Let `DocsShell` go without a sidebar**, in `apps/site/src/components/DocsShell.tsx`

Make the prop optional (`nav?: NavSection[]`) and replace the `header`, `sidebar` and `sidebarOpen` props of `AppShell`:

```tsx
        header={<SiteChrome sidebar={nav && { open: sidebarOpen, onToggle: () => setSidebarOpen((o) => !o), id: "docs-sidebar" }} />}
        sidebar={nav && <DocsNav nav={nav} currentPath={currentPath} />}
        sidebarId="docs-sidebar"
        sidebarOpen={nav ? sidebarOpen : false}
```

- [ ] **Step 11: Write `apps/site/src/styles/explore.css`**

```css
.explore-page {
  display: flex;
  flex-direction: column;
  gap: var(--psi-space-24);
  min-inline-size: 0;
}

.explore-page [hidden] {
  display: none;
}

.explore-section {
  display: flex;
  flex-direction: column;
  gap: var(--psi-space-8);
  min-inline-size: 0;
  margin-block-end: var(--psi-space-32);
  content-visibility: auto;
  contain-intrinsic-block-size: auto 320px;
}

/* The specimens' own canvas: the theme paints it, as a page in that theme would. */
.explore-scope {
  overflow-x: auto;
  padding: var(--psi-space-16);
  border: 1px solid var(--psi-border-faint);
  border-radius: var(--psi-radius-12);
  background: var(--psi-bg-primary);
  color: var(--psi-fg-primary);
  font: var(--psi-text-14-20-regular);
}

.explore-grid {
  display: grid;
  gap: var(--psi-space-12) var(--psi-space-16);
  align-items: center;
  justify-content: start;
}

.explore-row {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
}

.explore-label {
  font: var(--psi-text-12-16-regular);
  color: var(--psi-fg-secondary);
}

/* Layout containment keeps a fixed or absolute specimen (SkipLink) in its cell. */
.explore-specimen {
  contain: layout;
}

.explore-frame {
  display: block;
  inline-size: min(560px, 80vw);
  block-size: 260px;
  border: 1px solid var(--psi-border-faint);
  border-radius: var(--psi-radius-8);
}

.explore-frame-body {
  min-block-size: 100vh;
  padding: 0;
  border: 0;
  border-radius: 0;
}
```

If `pnpm lint:css` rejects a value, use the nearest Psi token. Do not disable the rule.

- [ ] **Step 12: Write `apps/site/src/pages/docs/explore.astro`**

```astro
---
import { PageHeading, Text } from "@handamade/psi-react";
import Base from "../../layouts/Base.astro";
import { CopyPage } from "../../components/CopyPage";
import { DocsShell } from "../../components/DocsShell";
import { ExploreToolbar } from "../../explore/ExploreToolbar";
import { SpecimenGrid } from "../../explore/SpecimenGrid";
import { exploreMd, options, sections } from "../../explore/sections";
import "../../styles/docs.css";
import "../../styles/explore.css";

const description = "Every Psi component on one page, in every variant, size, state and theme.";
---

<Base title="Explore — Psi" description={description}>
  <link slot="head" rel="canonical" href="https://psi.kurkin.de/docs/explore/" />
  <link slot="head" rel="alternate" type="text/markdown" href="/docs/explore.md" />
  <DocsShell client:load currentPath="/docs/explore/">
    <div class="explore-page">
      <div data-pagefind-body>
        <PageHeading>Explore</PageHeading>
        <Text>{description}</Text>
      </div>
      <div class="docs-actions"><CopyPage client:idle markdown={exploreMd()} /></div>
      <ExploreToolbar client:only="react" {...options} />
      <div id="explore-wall">
        {
          sections.map((s) => (
            <section class="explore-section" data-section={s.names} aria-labelledby={s.slug}>
              <h2 class="docs-heading" id={s.slug}><a href={`/docs/components/${s.slug}/`}>{s.title}</a></h2>
              <Text tone="secondary">{s.summary}</Text>
              <div class="explore-scope" data-explore-scope data-psi-theme="light" data-psi-force="" role="region" aria-label={`${s.title} specimens`} tabindex="0">
                {
                  s.hydrate ? (
                    <SpecimenGrid client:visible slug={s.slug} title={s.title} grid={s.grid} />
                  ) : (
                    <SpecimenGrid slug={s.slug} title={s.title} grid={s.grid} />
                  )
                }
              </div>
            </section>
          ))
        }
      </div>
    </div>
  </DocsShell>
  <!-- After the bundled sheets on purpose: a rule here must come later than the rule it copies. -->
  <link rel="stylesheet" href="/docs/explore.css" />
</Base>
```

- [ ] **Step 13: Write the frame page**, `apps/site/src/pages/docs/explore/frame/[slug]/[index].astro`

```astro
---
import Base from "../../../../../layouts/Base.astro";
import { specimens } from "../../../../../explore/registry";
import { sections } from "../../../../../explore/sections";
import "../../../../../styles/explore.css";

export function getStaticPaths() {
  return sections
    .filter((s) => specimens[s.slug].frame)
    .flatMap((s) => s.grid.cells.map((cell, i) => ({ params: { slug: s.slug, index: String(i) }, props: { slug: s.slug, title: s.title, cell } })));
}

const { slug, title, cell } = Astro.props;
const Specimen = () => specimens[slug].render(cell.props);
---

<Base title={`${title}, ${cell.label} — Psi`} description={`The ${title} specimen.`}>
  <meta slot="head" name="robots" content="noindex" />
  <div id="scope" class="explore-scope explore-frame-body" data-explore-scope data-psi-theme="light" data-psi-force="" inert>
    <Specimen />
  </div>
  <link rel="stylesheet" href="/docs/explore.css" />
  <script is:inline>
    (function () {
      var params = new URLSearchParams(location.search);
      var scope = document.getElementById("scope");
      var theme = params.get("theme");
      if (["light", "dark", "acme", "ember"].indexOf(theme) !== -1) scope.dataset.psiTheme = theme;
      scope.dataset.psiForce = params.get("force") || "";
    })();
  </script>
</Base>
```

If Astro cannot tell that `Specimen`, a function made in the frontmatter, is a React component, move it into `apps/site/src/explore/FrameSpecimen.tsx`:

```tsx
import { specimens } from "./registry";

export function FrameSpecimen({ slug, props }: { slug: string; props: Record<string, unknown> }) {
  return <>{specimens[slug].render(props)}</>;
}
```

and render `<FrameSpecimen slug={slug} props={cell.props} />` with no `client:` directive.

In `apps/site/astro.config.ts`:

```ts
    // The standalone example and specimen pages are noindex iframe targets.
    sitemap({ filter: (page) => !page.includes("/docs/examples/") && !page.includes("/docs/explore/frame/") }),
```

- [ ] **Step 14: Link the page**

`apps/site/src/chrome/SiteChrome.tsx`:

```ts
const PAGES = [
  ["Docs", "/docs/"],
  ["Components", "/docs/components/"],
  ["Explore", "/docs/explore/"],
] as const;
```

`apps/site/src/styles/chrome.css`, in `.site-bottom-bar`: `repeat(3, 1fr)` becomes `repeat(4, 1fr)`.

`apps/site/src/content/docs-nav.ts`, after the Overview link:

```ts
      { label: "Explore", href: "/docs/explore/" },
```

- [ ] **Step 15: Build and look at it**

Run: `pnpm --dir apps/site build`
Expected: PASS, with `dist/docs/explore/index.html`, `dist/docs/explore.css`, `dist/docs/explore.md` and four pages under `dist/docs/explore/frame/`.

Open `/docs/explore/` in the browser. Check each theme and state, a filter that matches nothing, and 375px width. Check that the console has no errors.

- [ ] **Step 16: Commit**

```bash
git add apps/site
git commit -m "feat(site): the explorer's wall at /docs/explore/ (D154)"
```

---

### Task 6: Browser tests and the size budget

**Files:**
- Create: `apps/site/site-gate/explore.spec.ts`
- Modify: `apps/site/site-gate/docs.spec.ts` (the twin list, the link check and the 320px list)

**Interfaces:**
- Consumes: the routes and attributes from Tasks 3 to 5; `BASE`, `runAxe` from `helpers.ts`.

- [ ] **Step 1: Add the page to the existing lists** in `docs.spec.ts`

Add `"/docs/explore.md"` after `"/docs/changelog.md"` in the twin test's `expected`; `"/docs/explore/"` after `"/docs/changelog/"` in the link test's `pages`; and `"/docs/explore/"` after `"/docs/"` in the 320px test's `paths`.

- [ ] **Step 2: Write `apps/site/site-gate/explore.spec.ts`**

```ts
import { gzipSync } from "node:zlib";
import { test, expect, type Page } from "@playwright/test";

import { BASE, runAxe } from "./helpers";

const URL = `${BASE}/docs/explore/`;
const THEMES = ["light", "dark", "acme", "ember"];
const wallState = (page: Page) =>
  page.locator("[data-explore-scope]").first().evaluate((el: HTMLElement) => [el.dataset.psiTheme, el.dataset.psiForce]);

for (const theme of ["light", "dark"] as const) {
  test(`/docs/explore/ has no axe violations (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("psi-theme", t), theme);
    await page.goto(`${URL}?theme=${theme}`, { waitUntil: "networkidle" });
    await expect(page.getByRole("search", { name: "Filter specimens" })).toBeVisible();
    expect(await runAxe(page)).toEqual([]);
  });
}

test("a link restores the view, and defaults leave the URL", async ({ page }) => {
  await page.goto(`${URL}?q=button&variant=danger&size=32&state=pressed&theme=ember&bogus=1`);
  await expect(page.getByLabel("Variant")).toHaveValue("danger");
  await expect(page.locator('[data-cell="button/danger/32"]')).toBeVisible();
  await expect(page.locator('[data-cell="button/accent/32"]')).toBeHidden();
  expect(await wallState(page)).toEqual(["ember", "hover active"]);
  expect(page.url()).not.toContain("bogus");
  await page.getByLabel("State").selectOption("rest");
  await page.getByLabel("Specimen theme").selectOption("light");
  await expect.poll(() => page.url()).toBe(`${URL}?q=button&variant=danger&size=32`);
});

test("a filter that matches nothing says so and can be cleared", async ({ page }) => {
  await page.goto(`${URL}?q=nothing-is-called-this`);
  await expect(page.getByText("No specimens match")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator('[data-cell="button/accent/32"]')).toBeVisible();
});

test.describe("forced states equal real ones", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  const targets = [
    ["button/accent/32", "button"],
    ["input/32", "input"],
    ["tabs/horizontal", '[role="tab"]:nth-of-type(2)'],
  ] as const;

  for (const [cell, selector] of targets) {
    test(cell, async ({ page }) => {
      await page.goto(URL, { waitUntil: "networkidle" });
      const el = page.locator(`[data-cell="${cell}"] ${selector}`);
      const look = async () => {
        await page.waitForTimeout(50);
        return el.evaluate((node) => {
          const s = getComputedStyle(node);
          return [s.backgroundColor, s.color, s.borderColor, s.boxShadow, s.outlineStyle, s.outlineColor, s.outlineWidth];
        });
      };
      const force = (value: string) =>
        page.locator("[data-explore-scope]").evaluateAll((els, v) => els.forEach((e) => ((e as HTMLElement).dataset.psiForce = v)), value);
      // The wall is inert; only a live control can be hovered and focused.
      await page.locator(`[data-cell="${cell}"] .explore-specimen`).evaluate((n) => n.removeAttribute("inert"));
      const rest = await look();

      await el.hover();
      const hover = await look();
      await page.mouse.move(0, 0);
      await force("hover");
      expect(await look(), "hover").toEqual(hover);
      expect(hover, "hover changes something").not.toEqual(rest);
      await force("");

      await page.keyboard.press("Tab"); // so the next focus() counts as a keyboard one
      await el.evaluate((n: HTMLElement) => n.focus());
      const focus = await look();
      await el.evaluate((n: HTMLElement) => n.blur());
      await force("focus-visible");
      expect(await look(), "focus").toEqual(focus);
      expect(focus, "focus changes something").not.toEqual(rest);
    });
  }
});

for (const theme of THEMES) {
  test(`a ${theme} scope has the tokens of a ${theme} page`, async ({ page }) => {
    await page.goto(`${BASE}/docs/explore/frame/app-shell/0/?theme=${theme}`, { waitUntil: "networkidle" });
    const differing = await page.evaluate((t) => {
      const names = new Set<string>();
      const walk = (rules: CSSRuleList) => {
        for (const rule of rules) {
          if (rule instanceof CSSStyleRule) for (const p of rule.style) if (p.startsWith("--psi-")) names.add(p);
          if ("cssRules" in rule) walk((rule as CSSGroupingRule).cssRules);
        }
      };
      for (const sheet of document.styleSheets) walk(sheet.cssRules);
      const html = document.documentElement;
      const scope = document.getElementById("scope")!;
      const read = (el: Element) => {
        const s = getComputedStyle(el);
        return new Map([...names].map((n) => [n, s.getPropertyValue(n).trim()]));
      };
      html.dataset.psiTheme = t;
      const asPage = read(html);
      html.dataset.psiTheme = "light";
      const asScope = read(scope);
      if (names.size < 400) throw new Error(`only ${names.size} tokens found`);
      return [...names]
        .filter((n) => !n.startsWith("--psi-font-") && asPage.get(n) !== asScope.get(n))
        .map((n) => `${n}: page ${asPage.get(n)}, scope ${asScope.get(n)}`);
    }, theme);
    expect(differing).toEqual([]);
  });
}

test("a specimen that needs JavaScript gets it", async ({ page }) => {
  await page.goto(URL, { waitUntil: "networkidle" });
  const box = page.locator('[data-cell="checkbox/+indeterminate"] input');
  await box.scrollIntoViewIfNeeded();
  await expect.poll(() => box.evaluate((n: HTMLInputElement) => n.indeterminate)).toBe(true);
});

test("nothing inside a specimen takes focus, and the page logs no errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(URL, { waitUntil: "networkidle" });
  const live = await page.locator("[data-cell]").evaluateAll((cells) => cells.filter((c) => !c.querySelector("[inert], iframe")).length);
  expect(live).toBe(0);
  expect(errors).toEqual([]);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the whole wall is there, and no dead controls", async ({ page }) => {
    await page.goto(URL);
    expect(await page.locator("#explore-wall h2").count()).toBeGreaterThanOrEqual(39);
    await expect(page.locator('[data-cell="button/accent/32"] button')).toBeAttached();
    await expect(page.getByRole("search", { name: "Filter specimens" })).toHaveCount(0);
  });
});

test("the page's HTML stays within its size", async ({ request }) => {
  const size = gzipSync(await (await request.get(URL)).body()).length;
  console.log(`explore HTML, gzipped: ${size}`);
  expect(size).toBeLessThan(BUDGET);
});
```

- [ ] **Step 3: Measure, then set the budget**

```bash
node -e 'const z=require("zlib"),f=require("fs");const n=z.gzipSync(f.readFileSync("apps/site/dist/docs/explore/index.html")).length;console.log("measured",n,"budget",Math.ceil(n*1.25/1000)*1000)'
```

Add the printed budget above `wallState`, with both numbers and the date in its comment: `const BUDGET = <budget>; // measured <n> on <date>, times 1.25`. The angle brackets stand for that command's output. Record the measured size in the PR, with the time from navigation to a visible toolbar, read from a Playwright trace or the browser's Performance panel.

- [ ] **Step 4: Run the gate**

Run: `pnpm --dir apps/site build && pnpm test:site`
Expected: PASS. If a scope test lists differing tokens, read them before changing anything: a difference means `scopeRoot` misses a declaration, and the fix belongs there, not in an exception list.

- [ ] **Step 5: Commit**

```bash
git add apps/site/site-gate
git commit -m "test(site): the explorer's states, scopes, URL and size (D154)"
```

---

### Task 7: All gates, then hand over

- [ ] **Step 1: Run every gate**

```bash
pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
```

Expected: PASS. `vr` is CI's; no story changes, so no baseline should move.

- [ ] **Step 2: Set the spec's status** to "**PR 1 of 3 implemented** on branch `d154-explore`" in `docs/superpowers/specs/2026-12-02-d154-explore-design.md`, and commit.

- [ ] **Step 3: Ask the user before pushing or opening the PR.** Report the measured size and time, anything that differed from this plan, and what is left for PRs 2 and 3.
