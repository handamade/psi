# Own controls (D155) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give a form control Psi did not write Psi's field looks (a class), one focus-ring colour rule, and wiring fit for a native control.

**Architecture:** `.psi-control`, `.psi-control-borderless` and `.psi-control-input` are utilities emitted by `packages/tokens/scripts/emit-utilities.ts`. They read state from `aria-invalid`, `:disabled`, `aria-disabled` and `:focus-visible`. `useFieldControl` gains `{ native: true }`. Docs, two stories and a browser spec follow.

**Tech Stack:** TypeScript, React 19, vitest, Playwright, Storybook, MDX.

**Spec:** `docs/superpowers/specs/2026-12-02-d155-own-controls-design.md`

## Global Constraints

- Node 24 (`node -v` first). Run from the worktree root. Never `git stash`.
- Never run `pnpm vr` or Playwright in update-snapshot mode. `pnpm test:e2e` (the `@interaction` grep) is allowed; it needs `pnpm build` first.
- Do not touch `packages/react/src/Select/`. Do not edit anything in a `dist/`.
- No new token. The class binds `--psi-border-control`, `--psi-border-control-hover`, `--psi-control-radius`, `--psi-fg-danger`, `--psi-border-focus`, the `--psi-focus-ring-*` geometry and the feedback motion preset.
- Never name a consumer, a request register or a register id, in code, docs or commits.
- Prose: plain, short sentences, no "since 0.42" markers.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: The `.psi-control` utilities

**Files:**
- Modify: `packages/tokens/scripts/emit-utilities.ts` (CSS after the `.psi-struck` rule; roster after the `psi-struck` family; the roster `note`)
- Test: `packages/tokens/__tests__/emit-css.test.ts`

**Interfaces:**
- Produces: classes `psi-control` (the visible box), `psi-control-borderless` (beside it), `psi-control-input` (the focusable element inside the box, when the box does not take focus itself).

- [ ] **Step 1: Write the failing tests** (append to `emit-css.test.ts`)

```ts
describe("own-control utilities (D155)", () => {
  const css = emitUtilitiesCSS();
  const at = (s: string) => {
    const i = css.indexOf(s);
    expect(i, s).toBeGreaterThan(-1);
    return i;
  };

  it("draws the field border and binds the semantic tokens", () => {
    const rule = css.match(/\.psi-control \{[^}]*\}/)![0];
    expect(rule).toContain("position: relative");
    expect(rule).toContain("box-sizing: border-box");
    expect(rule).toContain("border: 1px solid var(--psi-border-control)");
    expect(rule).toContain("border-radius: var(--psi-control-radius)");
    expect(rule).not.toMatch(/height|padding|font|background/);
  });

  it("orders rest, hover, borderless, error, disabled, focus, so the ring replaces the error edge", () => {
    const order = [
      at(".psi-control {"),
      at("border-color: var(--psi-border-control-hover)"),
      at(".psi-control-borderless {"),
      at("border-color: var(--psi-fg-danger)"),
      at(".psi-control:is(:disabled"),
      at(".psi-control:is(:focus-visible"),
    ];
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("keeps the hover rule at one class of specificity, so error and borderless outrank it", () => {
    expect(css).toContain(".psi-control:where(:hover:not(");
  });

  it("draws the shared ring in --psi-border-focus, and one ring when the input is inside the box", () => {
    const focus = css.match(/\.psi-control:is\(:focus-visible[^{]*\{[^}]*\}/)![0];
    expect(focus).toContain(":has(.psi-control-input:focus-visible)");
    expect(focus).toContain("outline: var(--psi-focus-ring-width) solid var(--psi-border-focus)");
    expect(focus).toContain("outline-offset: var(--psi-focus-ring-offset-inset)");
    expect(focus).toContain("border-color: transparent");
    expect(css).toContain(".psi-control-input:focus-visible { outline: var(--psi-focus-ring-width) solid transparent; }");
  });

  it("registers the three classes in the roster", () => {
    const family = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-control");
    expect(family?.classes).toEqual(["psi-control", "psi-control-borderless", "psi-control-input"]);
    expect(family?.scale).toBeNull();
  });
});
```

- [ ] **Step 2:** `pnpm vitest run packages/tokens/__tests__/emit-css.test.ts` — expected: the five new tests FAIL.

- [ ] **Step 3: Implement.** After the `.psi-struck` rule line:

```ts
  lines.push("");
  lines.push("  /* Own controls (D155): Psi's field looks for a control Psi did not write.");
  lines.push("     .psi-control goes on the visible box. When the box wraps the element");
  lines.push("     that takes focus, that element takes .psi-control-input and the box");
  lines.push("     reads its state. State comes from aria-invalid, :disabled,");
  lines.push("     aria-disabled and :focus-visible. Order is load-bearing: focus is last,");
  lines.push("     so the ring replaces the error edge. No size, padding, font or fill. */");
  lines.push(`  .psi-control { position: relative; box-sizing: border-box; border: 1px solid var(--psi-border-control); border-radius: var(--psi-control-radius); transition: border-color var(--psi-motion-feedback-duration) var(--psi-motion-feedback-ease), outline var(--psi-motion-feedback-duration) var(--psi-motion-feedback-ease); }`);
  lines.push(`  .psi-control:where(:hover:not(:disabled, [aria-disabled="true"], :has(.psi-control-input:is(:disabled, [aria-disabled="true"])))) { border-color: var(--psi-border-control-hover); }`);
  lines.push(`  .psi-control-borderless { border-color: transparent; }`);
  lines.push(`  .psi-control:is([aria-invalid="true"], :has(.psi-control-input[aria-invalid="true"])) { border-color: var(--psi-fg-danger); }`);
  lines.push(`  .psi-control:is(:disabled, [aria-disabled="true"], :has(.psi-control-input:is(:disabled, [aria-disabled="true"]))) { opacity: 0.4; cursor: not-allowed; }`);
  lines.push(`  .psi-control:is(:focus-visible, :has(.psi-control-input:focus-visible)) { outline: var(--psi-focus-ring-width) solid var(--psi-border-focus); outline-offset: var(--psi-focus-ring-offset-inset); border-color: transparent; }`);
  lines.push(`  .psi-control-input { outline-offset: var(--psi-focus-ring-offset-inset); }`);
  lines.push(`  .psi-control-input:focus-visible { outline: var(--psi-focus-ring-width) solid transparent; }`);
```

After the `psi-struck` roster family:

```ts
  families.push({
    prefix: "psi-control",
    property: "position, box-sizing, border, border-radius, transition, opacity, cursor, outline, outline-offset",
    scale: null,
    classes: ["psi-control", "psi-control-borderless", "psi-control-input"],
  });
```

In `note`, change `.psi-sr-only, .psi-struck) set several` to `.psi-sr-only, .psi-struck, .psi-control) set several`.

- [ ] **Step 4:** `pnpm vitest run packages/tokens packages/mcp` — PASS (the pre-existing "lists every class the CSS emits, and nothing it does not" included).
- [ ] **Step 5:** Commit: `feat(tokens): .psi-control draws Psi's field looks on a control Psi did not write (D155)`

---

### Task 2: `useFieldControl({ native: true })`, the stories and the browser proof

**Files:**
- Modify: `packages/react/src/Field/useFieldControl.ts`, `packages/react/src/index.ts:35`, `packages/react/src/Field/Field.stories.tsx`, `packages/react/src/Field/Field.stories.css`, `packages/react/src/a11y.axe.test.tsx`, `apps/storybook/vr/focus-ring.interaction.spec.ts`
- Create: `apps/storybook/vr/own-control.interaction.spec.ts`
- Test: `packages/react/src/Field/useFieldControl.test.tsx`

**Interfaces:**
- Consumes: the three classes of Task 1.
- Produces: `useFieldControl(options?: UseFieldControlOptions): FieldControlProps`, `interface UseFieldControlOptions { native?: boolean }`, stories `components-field--file-input` and `components-field--control-box`.

- [ ] **Step 1: Failing tests.** In `useFieldControl.test.tsx` (leave existing tests unedited):

```tsx
/** A native control Psi did not write: a file input inside its trigger. */
function NativeFile() {
  const props = useFieldControl({ native: true });
  return (
    <label>
      <input type="file" data-testid="file" {...props} />
      Choose a file
    </label>
  );
}

describe("useFieldControl({ native: true }) (D155)", () => {
  it("leaves out aria-labelledby and aria-required, and keeps the rest", () => {
    let seen: Record<string, unknown> = {};
    function Probe() {
      seen = { ...useFieldControl({ native: true }) };
      return null;
    }
    render(
      <Field label="Passport scan" error="Add a scan." required htmlFor="scan">
        <Probe />
      </Field>,
    );
    expect(seen).toEqual({ id: "scan", "aria-describedby": "scan-message", "aria-invalid": true, required: true });
  });

  it("names a file input by the Field's label and its trigger's words", () => {
    render(
      <Field label="Passport scan" error="Add a scan." required requiredText="(Required)">
        <NativeFile />
      </Field>,
    );
    const el = screen.getByTestId("file");
    expect(el).toHaveAccessibleName("Passport scan Choose a file");
    expect(el).toHaveAccessibleDescription("Add a scan.");
    expect(el).toBeRequired();
    expect(el).toBeInvalid();
  });

  it("returns an empty object outside a Field", () => {
    let seen: unknown;
    function Probe() {
      seen = useFieldControl({ native: true });
      return null;
    }
    render(<Probe />);
    expect(seen).toEqual({});
  });
});
```

In `a11y.axe.test.tsx`, beside `CustomCombobox`:

```tsx
/** A native file input in a styled trigger, joined to a Field (D155). */
function FileTrigger() {
  const field = useFieldControl({ native: true });
  return (
    <label className="psi-control">
      <input type="file" className="psi-sr-only psi-control-input" {...field} />
      Choose a file
    </label>
  );
}
```

and the case after "Field with a custom control": `["Field with a native file input (D155)", <Field label="Passport scan" error="Add a scan." required><FileTrigger /></Field>],`

- [ ] **Step 2:** `pnpm vitest run packages/react/src/Field/useFieldControl.test.tsx` — the first two new tests FAIL on assertion.

- [ ] **Step 3: Implement.** `useFieldControl.ts`: add the interface, update the comments, change the function.

```ts
export interface UseFieldControlOptions {
  /** The control is a native `input`, `select` or `textarea` (D155): leave out
   * `aria-labelledby` and `aria-required`. @default false */
  native?: boolean;
}
```

`FieldControlProps` comments: `aria-labelledby` ends "…handed over by reference as well. Left out with `native`."; `aria-required` becomes "Present while the Field is required. Left out with `native`, where `required` says it."

The hook's comment, after the "Outside a Field" paragraph, becomes:

```ts
 * Without `native`, the element must carry a role that admits `aria-required`
 * (combobox, textbox, listbox, spinbutton, …). A button does not admit it.
 *
 * For a native `input`, `select` or `textarea`, pass `native: true` (D155).
 * The result then holds `id`, `aria-describedby`, `aria-invalid` and
 * `required`. The Field's `<label for>` names a native control, and a
 * `<label>` of its own, such as a file input's trigger, joins that name;
 * `aria-labelledby` would replace it:
 *
 *     const field = useFieldControl({ native: true });
 *     <label className="psi-control">
 *       <input type="file" className="psi-sr-only psi-control-input" {...field} />
 *       Choose a file
 *     </label>
 *
 * Spread the result after your own props, so the Field's values win. If the
 * control also has its own `aria-describedby`, join the two ids with a space.
 * The hook gives wiring; the `.psi-control` utility class draws Psi's border,
 * hover, error, focus and disabled looks from the same attributes. */
export function useFieldControl(options: UseFieldControlOptions = {}): FieldControlProps {
  const { native = false } = options;
  const field = useContext(FieldContext);
  if (!field) return {};
  return {
    id: field.id,
    ...(field.labelId && !native ? { "aria-labelledby": field.labelId } : {}),
    ...(field.describedBy ? { "aria-describedby": field.describedBy } : {}),
    ...(field.invalid ? { "aria-invalid": true as const } : {}),
    ...(field.required && !native ? { "aria-required": true as const } : {}),
    ...(field.required ? { required: true as const } : {}),
  };
}
```

`index.ts`: `export type { FieldControlProps, UseFieldControlOptions } from "./Field/useFieldControl.js";`

- [ ] **Step 4:** `pnpm vitest run packages/react/src/Field packages/react/src/a11y.axe.test.tsx` — PASS.

- [ ] **Step 5: Stories.** `Field.stories.css` becomes layout only:

```css
/* Story-only layout, not shipped. The looks (border, hover, error, focus,
   disabled) come from .psi-control (D155). */
.psi-story-stand-in {
  height: 40px;
  display: flex;
  align-items: center;
  padding-inline: 12px;
  background: var(--psi-bg-primary);
  color: var(--psi-fg-primary);
  font: var(--psi-text-16-24-regular);
}

.psi-story-trigger {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  height: var(--psi-control-32-height);
  padding-inline: var(--psi-control-32-padding-inline);
  color: var(--psi-fg-primary);
  font: var(--psi-control-32-font);
}

.psi-story-trigger-filled {
  background: var(--psi-fill-neutral4);
}

.psi-story-box {
  display: flex;
  align-items: center;
  height: var(--psi-control-40-height);
  padding-inline: var(--psi-control-value-40-padding-inline) var(--psi-space-8);
}

.psi-story-box > input {
  flex: 1;
  min-inline-size: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--psi-fg-primary);
  font: var(--psi-control-value-40-font);
}
```

`StandInCombobox`'s class becomes `"psi-control psi-story-stand-in"`, and its comment says `.psi-control` draws the looks. Add to `Field.stories.tsx` after `CustomControl` (import `IconButton` from `../IconButton/IconButton.js` and an existing close icon from `../icons/`):

```tsx
function FileTrigger({ look = "", disabled }: { look?: string; disabled?: boolean }) {
  const field = useFieldControl({ native: true });
  return (
    <label className={`psi-control psi-story-trigger ${look}`}>
      <input type="file" className="psi-sr-only psi-control-input" disabled={disabled} {...field} />
      Choose a file
    </label>
  );
}

/** D155: a native file input behind a trigger of the consumer's own. The hook's
 * `native` option wires it, and `.psi-control` draws Psi's looks on the trigger
 * from the input's state. Each row: at rest, in error, disabled. First with a
 * border, then borderless, where the edge shows only in error, then borderless
 * on a fill. */
export const FileInput: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      {["", "psi-control-borderless", "psi-control-borderless psi-story-trigger-filled"].map((look) => (
        <div key={look} style={{ display: "grid", gridTemplateColumns: "repeat(3, 160px)", gap: 24 }}>
          <Field label="Passport scan" description="PDF or JPEG.">
            <FileTrigger look={look} />
          </Field>
          <Field label="Passport scan" required requiredText="(Required)" error="Add a scan.">
            <FileTrigger look={look} />
          </Field>
          <Field label="Passport scan" description="Uploaded.">
            <FileTrigger look={look} disabled />
          </Field>
        </div>
      ))}
    </div>
  ),
};

function ReferenceBox() {
  const field = useFieldControl({ native: true });
  return (
    <div className="psi-control psi-story-box">
      <input type="text" className="psi-control-input" defaultValue="AB-1204" {...field} />
      <IconButton size={24} variant="ghost" aria-label="Clear the reference">
        <IconClose />
      </IconButton>
    </div>
  );
}

/** D155: a box that holds an input and a button. The box draws the input's
 * ring. The button draws its own, and does not ring the box. */
export const ControlBox: Story = {
  render: () => (
    <div style={{ maxWidth: 320 }}>
      <Field label="Reference" description="From the invoice.">
        <ReferenceBox />
      </Field>
    </div>
  ),
};
```

- [ ] **Step 6: The sweep.** In `focus-ring.interaction.spec.ts`, replace the `host` line and extend its comment ("A control Psi did not write (D155) does the same with .psi-control-input inside .psi-control."):

```ts
        const host = el.matches("input[role=combobox]")
          ? el.closest("[data-psi-combobox]")
          : el.matches(".psi-control-input")
            ? el.closest(".psi-control")
            : null;
```

- [ ] **Step 7: `own-control.interaction.spec.ts`:**

```ts
import { test, expect } from "@playwright/test";

/** D155 — Psi's looks and wiring on a control Psi did not write. */

const story = (id: string) => `/iframe.html?id=${id}&globals=theme:light`;
const FILE = "components-field--file-input";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

/** A token's computed colour, as the browser serialises it on an element. */
const color = (page: import("@playwright/test").Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, token);

test("a native file input is named by the Field and its trigger, described, invalid and required @interaction", async ({ page }) => {
  await page.goto(story(FILE), { waitUntil: "networkidle" });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Accessibility.enable");
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const named = nodes.filter((n) => !n.ignored && n.name?.value === "Passport scan Choose a file");
  const invalid = named.filter((n) => n.properties?.find((p) => p.name === "invalid")?.value.value === "true");
  expect(named).toHaveLength(9);
  expect(invalid).toHaveLength(3);
  expect(invalid[0]!.description?.value).toBe("Add a scan.");
  // Chromium exposes a file input as a button, which carries no required property: read the DOM.
  const inputs = page.locator("input[type=file][aria-invalid=true]");
  for (const input of await inputs.all()) {
    await expect(input).toHaveAttribute("required", "");
    await expect(input).not.toHaveAttribute("aria-required");
    await expect(input).not.toHaveAttribute("aria-labelledby");
  }
});

test("the error edge shows on bordered, borderless and filled triggers, and no state changes the height @interaction", async ({ page }) => {
  await page.goto(story(FILE), { waitUntil: "networkidle" });
  const danger = await color(page, "--psi-fg-danger");
  const rest = await color(page, "--psi-border-control");
  const read = await page.locator(".psi-control").evaluateAll((els) =>
    els.map((el) => {
      const cs = getComputedStyle(el);
      return { border: cs.borderTopColor, opacity: cs.opacity, height: (el as HTMLElement).offsetHeight };
    }),
  );
  expect(read.map((r) => r.height)).toEqual(Array(9).fill(32));
  const clear = "rgba(0, 0, 0, 0)";
  expect(read.map((r) => r.border)).toEqual([rest, danger, rest, clear, danger, clear, clear, danger, clear]);
  expect(read.map((r) => r.opacity)).toEqual(["1", "1", "0.4", "1", "1", "0.4", "1", "1", "0.4"]);
});

test("hover darkens the resting border only: not in error, borderless or disabled @interaction", async ({ page }) => {
  await page.goto(story(FILE), { waitUntil: "networkidle" });
  const danger = await color(page, "--psi-fg-danger");
  const rest = await color(page, "--psi-border-control");
  const hover = await color(page, "--psi-border-control-hover");
  const boxes = page.locator(".psi-control");
  for (const [i, want] of [[0, hover], [1, danger], [2, rest], [3, "rgba(0, 0, 0, 0)"], [4, danger]] as const) {
    await boxes.nth(i).hover({ force: true });
    await expect(boxes.nth(i)).toHaveCSS("border-top-color", want);
  }
});

test("the trigger draws the ring on keyboard focus, in place of the error edge @interaction", async ({ page }) => {
  await page.goto(story(FILE), { waitUntil: "networkidle" });
  const focus = await color(page, "--psi-border-focus");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const box = page.locator(".psi-control").nth(1);
  await expect(box.locator("input")).toBeFocused();
  await expect(box).toHaveCSS("outline-style", "solid");
  await expect(box).toHaveCSS("outline-width", "2px");
  await expect(box).toHaveCSS("outline-color", focus);
  await expect(box).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
});

test("a button inside the box does not ring the box @interaction", async ({ page }) => {
  await page.goto(story("components-field--control-box"), { waitUntil: "networkidle" });
  const box = page.locator(".psi-control");
  await page.keyboard.press("Tab");
  await expect(box.locator("input")).toBeFocused();
  await expect(box).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Tab");
  await expect(box.getByRole("button")).toBeFocused();
  await expect(box).toHaveCSS("outline-style", "none");
});
```

- [ ] **Step 8:** `pnpm build` (over 2 minutes: run in the background), then `pnpm test:e2e -g "own-control|native file input|error edge|hover darkens|keyboard focus, in place|does not ring the box|components-field"` or, if `-g` conflicts with the script's `--grep`, `pnpm exec playwright test -c apps/storybook/vr own-control focus-ring field --grep @interaction`. All pass. Confirm `git status` shows no new snapshot files.
- [ ] **Step 9:** Commit: `feat(react): useFieldControl({ native: true }), and Field stories on .psi-control (D155)`

---

### Task 3: Docs and changeset

**Files:**
- Create: `packages/docs/guides/own-controls.mdx`, `.changeset/own-controls.md`
- Modify: `packages/docs/src/pages.ts:67-76`, `packages/docs/__tests__/markdown.test.ts:204`, `apps/site/site-gate/docs.spec.ts:7`, `packages/tokens/llms.txt` (line 39, and a section after Struck), `packages/react/llms.txt` (lines 16, 165, 170), `packages/react/src/a11y-meta.ts` (`Field.notes`), `packages/tokens/src/guidance.ts:32`, and any generated tracked doc `pnpm build` rewrites (`packages/react/docs/*.md`)

**Interfaces:**
- Consumes: Task 1's classes, Task 2's option.
- Produces: guide id `own-controls`, label "Your own controls", `order: 8`.

- [ ] **Step 1:** Add `"own-controls"` to the end of the list in `markdown.test.ts:204` and `docs.spec.ts:7`. Run `pnpm vitest run packages/docs` — FAIL.
- [ ] **Step 2:** `pages.ts`: append `"own-controls"` to `GUIDE_ORDER` and `"own-controls": "Your own controls"` to `GUIDE_LABELS`.
- [ ] **Step 3:** Write the guide:

````mdx
---
title: Your own controls
description: How a form control Psi did not write takes a Field's wiring and Psi's border, error, focus and disabled looks.
order: 8
---

A form often needs a control Psi does not ship: a file input, a date-time picker, a combo box from another library. Psi gives it two things. `useFieldControl()` joins it to a `Field`, and the `.psi-control` class draws Psi's looks on it.

## The looks: `.psi-control`

Put `psi-control` on the visible box of the control. It draws the border, the hover border, the error border, the focus ring and the disabled look of an `Input`. It reads the state from attributes the control already has: `aria-invalid="true"`, `disabled`, `aria-disabled="true"` and keyboard focus.

The class sets no height, padding, font or fill. Take those from the control ramp, such as `--psi-control-32-height`.

Let the class draw the border. Psi's CSS is in cascade layers, so a border in your own unlayered CSS beats Psi's error colour.

**The box takes focus itself.** Put the class beside the wiring:

```tsx
const field = useFieldControl();

<div role="combobox" tabIndex={0} aria-expanded="false" className="psi-control" {...field} />;
```

**The box wraps the element that takes focus.** Put `psi-control-input` on that element. The box then shows its state, and one ring is drawn, around the box. A clear button in the same box draws its own ring and does not ring the box:

```tsx
<div className="psi-control">
  <input type="text" className="psi-control-input" {...field} />
  <button type="button" aria-label="Clear" />
</div>
```

**A control with no border.** Add `psi-control-borderless`. The border is transparent until the control is in error, then takes the error colour. It always takes its 1px, so nothing moves.

## The wiring: `useFieldControl()`

Spread the result onto the element that takes focus, after your own props, so the Field's values win.

- **An element with a role**, such as `div role="combobox"`: `useFieldControl()`. The role must admit `aria-required`.
- **A native `input`, `select` or `textarea`**: `useFieldControl({ native: true })`. It leaves out `aria-labelledby` and `aria-required`. The Field's `<label for>` names the control, and `required` says it is required.

## A file input

Make the trigger the input's own `<label>` and hide the input with `psi-sr-only`:

```tsx
function FileTrigger() {
  const field = useFieldControl({ native: true });
  return (
    <label className="psi-control psi-control-borderless file-trigger">
      <input type="file" className="psi-sr-only psi-control-input" {...field} />
      Choose a file
    </label>
  );
}

<Field label="Passport scan" error="Add a scan." required>
  <FileTrigger />
</Field>;
```

```css
.file-trigger {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  height: var(--psi-control-32-height);
  padding-inline: var(--psi-control-32-padding-inline);
  font: var(--psi-control-32-font);
}
```

A screen reader hears "Passport scan Choose a file", the error, and that the input is invalid. Do not put the wiring on a `<button>` that opens a hidden input: a button does not admit `aria-required`, and the required input is then not the element the user reaches.

## The focus-ring colour

`--psi-{component}-focus-ring` belongs to that Psi component. Override it to change that component. For any element Psi did not write, in an app or in a UI kit, use `--psi-border-focus`. `.psi-control` already does. To change every ring at once, set `--psi-border-focus` in your theme.
````

- [ ] **Step 4:** Machine trail. Use this exact rule sentence in both `llms.txt` files: "`--psi-{component}-focus-ring` belongs to that Psi component: override it to change that component. For any element Psi did not write, in an app or in a UI kit, use `--psi-border-focus` (D155)."
  - `packages/tokens/llms.txt:39`: replace the first sentence ("The colour is … in app CSS.") with the rule. After the Struck section add `## Own controls (.psi-control)` with one bullet: the three classes, the attributes they read, what they do not set, and that the class must own the border.
  - `packages/react/llms.txt:16`: keep the snippet, append the rule. `:165`: after "such as combobox." add "For a native input, select or textarea pass `useFieldControl({ native: true })`, which leaves out aria-labelledby and aria-required (D155). The `.psi-control` class draws Psi's looks on the control; see guide:own-controls." `:170`: add `.psi-control` / `.psi-control-borderless` / `.psi-control-input` to the fixed utilities.
  - `a11y-meta.ts` `Field.notes`: after the `useFieldControl()` sentence add "For a native input, select or textarea, useFieldControl({ native: true }) leaves out aria-labelledby, which would replace the control's own label, and aria-required, which repeats required (D155)."
  - `guidance.ts:32` `focus`: append "; on an element Psi did not write, the colour is --psi-border-focus (D155)".
- [ ] **Step 5:** `.changeset/own-controls.md`: copy the package list and frontmatter shape from the last changeset in git history (`git log --diff-filter=A --name-only -3 -- .changeset`), all `minor`, body:

```md
A form control Psi did not write can take Psi's looks and wiring (D155). The new `.psi-control` utility draws the border, hover, error, focus and disabled looks of an `Input` from the control's own attributes. `.psi-control-input` marks the focusable element inside a box, and `.psi-control-borderless` shows an edge only in error. `useFieldControl({ native: true })` leaves out `aria-labelledby` and `aria-required` for a native control. The focus-ring colour has one rule: `--psi-border-focus` for any element Psi did not write. New guide: Your own controls.
```

- [ ] **Step 6:** The five gates (background): `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`. All green. Fix whatever drift names.
- [ ] **Step 7:** Commit: `docs: your own controls guide, the focus-ring colour rule and the changeset (D155)`
