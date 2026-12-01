# Tag and Text: values that are no longer current (D153) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship D153 (spec: `docs/superpowers/specs/2026-12-01-d153-tag-text-struck-design.md`): a struck state for `Tag` and `Text` with a hidden word, stable `data-*` hooks on `Tag`, a "Remove <label>" dismiss name, a D136-order focus hand-back after a dismiss, and a 24px dismiss hit area.

**Architecture:** One `.psi-struck` utility emitted into `utilities.css`; `Tag` and `Text` apply it through a `struck` prop and render a `.psi-sr-only` word. `ToastRegion`'s "control now in place" choice moves to `internal/focus/inPlace.ts` and `Tag` reuses it from a layout-effect cleanup plus a microtask, through D147's `handBackFocus`.

**Tech Stack:** React 19, TypeScript, CSS modules, Vitest + Testing Library (jsdom), Playwright (`pnpm test:e2e`), changesets.

## Global Constraints

- Node 24: run `node -v` first; if it is not 24, `nvm use`.
- Never hardcode colours in component CSS; bind `var(--psi-*)`.
- Never run `pnpm vr` locally. New stories get baselines from CI's `vr-baselines` artifact.
- Gates before the PR: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`.
- Nothing in the repo names a private register, its ids, or a consumer.
- Exact strings: hidden word `"No longer current:"`; default dismiss name `"Remove"` + label; `reason` `"tag-removed"`; attributes `data-psi-tag`, `data-variant`, `data-subtle`, `data-struck`, `data-psi-tag-dismiss`; utility class `psi-struck`.
- D150 note text on `dismissLabel`: `Changed in 0.41.0: the default name is "Remove" followed by the tag's text, not "Dismiss". Pass dismissLabel="Dismiss" to keep the old name.`
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: `.psi-struck` utility

**Files:**
- Modify: `packages/tokens/scripts/emit-utilities.ts` (after the `.psi-sr-only` line ~211; roster after the `psi-sr-only` family ~318; roster `note` string)
- Modify: `packages/tokens/llms.txt` (new section after "Visually hidden (.psi-sr-only)")
- Test: `packages/tokens/__tests__/emit-css.test.ts`

**Interfaces:**
- Produces: global class `psi-struck` in `@layer psi.utilities`, used by Tasks 3 and 5.

- [ ] **Step 1: Write the failing test** — append to `emit-css.test.ts`:

```ts
describe("struck utility (D153)", () => {
  it("emits .psi-struck as a line-through in the text's own colour", () => {
    const css = emitUtilitiesCSS();
    const rule = css.match(/\.psi-struck\s*\{[^}]*\}/);
    expect(rule).not.toBeNull();
    expect(rule![0]).toContain("text-decoration-line: line-through");
    expect(rule![0]).toContain("text-decoration-thickness: from-font");
    expect(rule![0]).toContain("text-decoration-color: currentColor");
  });

  it("registers in the roster with no scale", () => {
    const family = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-struck");
    expect(family).toBeDefined();
    expect(family!.scale).toBeNull();
    expect(emitUtilitiesRoster().classes).toContain("psi-struck");
  });
});
```

- [ ] **Step 2: Run it, expect FAIL**: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/emit-css.test.ts -t "struck"`

- [ ] **Step 3: Implement.** In `emit-utilities.ts`, after the `.psi-sr-only` push:

```ts
  lines.push("");
  lines.push("  /* Struck (D153): a value that is no longer current. The line is the");
  lines.push("     text's own gated colour; from-font takes the font's strikeout");
  lines.push("     thickness, so it scales. A line is not announced: pair it with");
  lines.push("     words (Tag and Text add a .psi-sr-only word when struck). */");
  lines.push(`  .psi-struck { text-decoration-line: line-through; text-decoration-thickness: from-font; text-decoration-color: currentColor; }`);
```

Roster, after the `psi-sr-only` family:

```ts
  families.push({
    prefix: "psi-struck",
    property: "text-decoration-line, text-decoration-thickness, text-decoration-color",
    scale: null,
    classes: ["psi-struck"],
  });
```

In the roster `note`, change `(.psi-container, .psi-media-tint, .psi-link, .psi-sr-only)` to `(.psi-container, .psi-media-tint, .psi-link, .psi-sr-only, .psi-struck)`.

In `packages/tokens/llms.txt`, after the `.psi-sr-only` section, add:

```
## Struck (.psi-struck)
- .psi-struck draws a line through text that is no longer current (D153), in the text's own colour at the font's strikeout thickness; it reaches inline descendants but not inside an inline-flex or inline-block child. A line is not announced by screen readers, so add the meaning in words: a .psi-sr-only "No longer current:" before the text. React's Tag and Text do both through `struck`.
```

- [ ] **Step 4: Run the tests, expect PASS** (same command, then the whole file).
- [ ] **Step 5: Commit** `feat(tokens): .psi-struck utility (D153)`.

---

### Task 2: Share the "control now in place" choice

**Files:**
- Create: `packages/react/src/internal/focus/inPlace.ts`
- Create: `packages/react/src/internal/focus/inPlace.test.ts`
- Modify: `packages/react/src/Toast/ToastRegion.tsx` (delete private `nextControl`, call `controlInPlace`)

**Interfaces:**
- Produces:
```ts
export function controlInPlace(
  before: readonly HTMLElement[],
  now: readonly HTMLElement[],
  lost: HTMLElement,
  controlIn: (item: HTMLElement) => HTMLElement | null,
): HTMLElement | null;
```
`lost` is the lost item or any element inside it.

- [ ] **Step 1: Write the failing test** `inPlace.test.ts`:

```ts
// D136/D153: the control in the item now at the lost item's position.
import { describe, it, expect } from "vitest";
import { controlInPlace } from "./inPlace.js";

function items(spec: string) {
  // "a b - c": each letter an item with a button; "-" an item with none.
  document.body.innerHTML = "";
  return spec.split(" ").map((s, i) => {
    const el = document.createElement("div");
    el.id = `item${i}`;
    if (s !== "-") {
      const b = document.createElement("button");
      b.textContent = s;
      el.append(b);
    }
    document.body.append(el);
    return el;
  });
}
const controlIn = (item: HTMLElement) => item.querySelector("button");

describe("controlInPlace", () => {
  it("returns the control of the item that took the lost one's position", () => {
    const before = items("a b c");
    const lost = before[1]!;
    lost.remove();
    const now = before.filter((e) => e.isConnected);
    expect(controlInPlace(before, now, lost, controlIn)?.textContent).toBe("c");
  });

  it("returns the new last when the lost item was last", () => {
    const before = items("a b c");
    const lost = before[2]!;
    lost.remove();
    expect(controlInPlace(before, before.filter((e) => e.isConnected), lost, controlIn)?.textContent).toBe("b");
  });

  it("passes over items with nothing to focus, forward first, then back", () => {
    const before = items("a b - -");
    const lost = before[1]!;
    lost.remove();
    expect(controlInPlace(before, before.filter((e) => e.isConnected), lost, controlIn)?.textContent).toBe("a");
  });

  it("accepts an element inside the lost item", () => {
    const before = items("a b c");
    const lost = before[0]!;
    const button = lost.querySelector("button")!;
    lost.remove();
    expect(controlInPlace(before, before.filter((e) => e.isConnected), button, controlIn)?.textContent).toBe("b");
  });

  it("returns null when nothing is left", () => {
    const before = items("a");
    before[0]!.remove();
    expect(controlInPlace(before, [], before[0]!, controlIn)).toBeNull();
  });
});
```

- [ ] **Step 2: Run, expect FAIL** (module missing): `pnpm --filter @handamade/psi-react exec vitest run src/internal/focus/inPlace.test.ts`

- [ ] **Step 3: Implement** `inPlace.ts` — the body is `ToastRegion`'s `nextControl` with `controlIn` as a parameter:

```ts
// packages/react/src/internal/focus/inPlace.ts

/** D136, shared by ToastRegion and Tag (D153): a control in the item now at
 * the lost item's position (the new last, if it was last), passing over items
 * with nothing to focus — forward first, then back. `before` is the group as
 * it was before the removal, `now` as it is after; `lost` is the lost item or
 * an element inside it. Position counts the items ahead of the lost one that
 * survived. */
export function controlInPlace(
  before: readonly HTMLElement[],
  now: readonly HTMLElement[],
  lost: HTMLElement,
  controlIn: (item: HTMLElement) => HTMLElement | null,
): HTMLElement | null {
  if (now.length === 0) return null;
  const lostItem = before.find((t) => t.contains(lost)) ?? null;
  let start: number;
  if (lostItem?.isConnected) start = now.indexOf(lostItem);
  else if (lostItem) start = before.slice(0, before.indexOf(lostItem)).filter((t) => t.isConnected).length;
  else start = now.length - 1;
  start = Math.min(Math.max(start, 0), now.length - 1);
  const order = [...now.slice(start), ...now.slice(0, start).reverse()];
  for (const item of order) {
    const control = controlIn(item);
    if (control) return control;
  }
  return null;
}
```

In `ToastRegion.tsx`: delete `nextControl` and its JSDoc; add `import { controlInPlace } from "../internal/focus/inPlace.js";`; replace the call with `controlInPlace(before, snapshot, lost, controlIn)`.

- [ ] **Step 4: Run** `inPlace.test.ts` and every Toast test: `pnpm --filter @handamade/psi-react exec vitest run src/internal/focus src/Toast` — all PASS, Toast tests unchanged.
- [ ] **Step 5: Commit** `refactor(focus): share ToastRegion's in-place choice as controlInPlace (D153)`.

---

### Task 3: Tag markup — hooks, label, struck, name, hit area

**Files:**
- Modify: `packages/react/src/Tag/Tag.tsx`
- Modify: `packages/react/src/Tag/tag.module.css`
- Test: `packages/react/src/Tag/Tag.test.tsx`

**Interfaces:**
- Consumes: class `psi-struck` (Task 1, global; jsdom does not need the CSS).
- Produces: root `<span data-psi-tag data-variant data-subtle? data-struck?>`; label `<span id={labelId} class="{styles.label} psi-struck?">`; button `[data-psi-tag-dismiss]`. Task 4 adds focus to this same file.

- [ ] **Step 1: Update the tests.** In `Tag.test.tsx`: the four tests that use `name: "Dismiss"` change — "does not show dismiss button by default" uses `screen.queryByRole("button")`; "shows dismiss button" and "calls onDismiss" use `{ name: "Remove Label" }` / `{ name: "Remove Dismissible" }`; replace the D130 test with the block below. Add:

```tsx
describe("Tag hooks (D153)", () => {
  it("marks its element with data-psi-tag and data-variant, default included", () => {
    const { container } = render(<Tag>Paid</Tag>);
    const tag = container.firstElementChild!;
    expect(tag).toHaveAttribute("data-psi-tag");
    expect(tag).toHaveAttribute("data-variant", "neutral");
    expect(tag).not.toHaveAttribute("data-subtle");
    expect(tag).not.toHaveAttribute("data-struck");
  });

  it.each(["neutral", "accent", "success", "warning", "danger"] as const)("data-variant=%s", (variant) => {
    const { container } = render(<Tag variant={variant}>x</Tag>);
    expect(container.firstElementChild).toHaveAttribute("data-variant", variant);
  });

  it("has data-subtle and data-struck only when set", () => {
    const { container } = render(<Tag variant="accent" subtle struck>Paid</Tag>);
    const tag = container.firstElementChild!;
    expect(tag).toHaveAttribute("data-subtle", "");
    expect(tag).toHaveAttribute("data-struck", "");
  });

  it("marks the dismiss button with data-psi-tag-dismiss", () => {
    render(<Tag onDismiss={() => {}}>Berlin</Tag>);
    expect(screen.getByRole("button")).toHaveAttribute("data-psi-tag-dismiss");
  });
});

describe("Tag struck (D153)", () => {
  it("strikes the label, not the button, and says so in words", () => {
    const { container } = render(<Tag struck onDismiss={() => {}}>Paid</Tag>);
    const label = screen.getByText("Paid");
    expect(label).toHaveClass("psi-struck");
    expect(screen.getByRole("button")).not.toHaveClass("psi-struck");
    const word = container.querySelector(".psi-sr-only")!;
    expect(word).toHaveTextContent("No longer current:");
    expect(label.contains(word)).toBe(false);
  });

  it("struckLabel replaces the word, and null drops it", () => {
    const { container, rerender } = render(<Tag struck struckLabel="Cancelled:">Paid</Tag>);
    expect(container.querySelector(".psi-sr-only")).toHaveTextContent("Cancelled:");
    rerender(<Tag struck struckLabel={null}>Paid</Tag>);
    expect(container.querySelector(".psi-sr-only")).toBeNull();
  });

  it("renders no word and no strike when not struck, struckLabel or not", () => {
    const { container } = render(<Tag struckLabel="Cancelled:">Paid</Tag>);
    expect(container.querySelector(".psi-sr-only")).toBeNull();
    expect(screen.getByText("Paid")).not.toHaveClass("psi-struck");
  });
});

describe("Tag dismiss name (D153)", () => {
  it("is \"Remove\" followed by the tag's text", () => {
    render(<><Tag onDismiss={() => {}}>Berlin</Tag><Tag onDismiss={() => {}}>Paris</Tag></>);
    expect(screen.getByRole("button", { name: "Remove Berlin" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Paris" })).toBeInTheDocument();
  });

  it("reads element children, and leaves the struck word out", () => {
    render(<Tag struck onDismiss={() => {}}><b>Search:</b> berlin</Tag>);
    expect(screen.getByRole("button", { name: "Remove Search: berlin" })).toBeInTheDocument();
  });

  it("dismissLabel wins and drops aria-labelledby", () => {
    render(<Tag onDismiss={() => {}} dismissLabel="Dismiss">Berlin</Tag>);
    const button = screen.getByRole("button", { name: "Dismiss" });
    expect(button).not.toHaveAttribute("aria-labelledby");
  });
});

describe("Tag dismiss hit area (D153)", () => {
  it("draws a centred 24px pseudo-element on the button", () => {
    const css = readFileSync(join(import.meta.dirname, "tag.module.css"), "utf8");
    const before = /\.dismiss::before\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(before).toMatch(/width:\s*24px/);
    expect(before).toMatch(/height:\s*24px/);
    expect(before).toMatch(/translate:\s*-50% -50%/);
    expect(/\.dismiss\s*\{([^}]*)\}/.exec(css)?.[1]).toMatch(/position:\s*relative/);
  });
});
```

Add imports: `import { readFileSync } from "node:fs"; import { join } from "node:path";`.

- [ ] **Step 2: Run, expect FAIL**: `pnpm --filter @handamade/psi-react exec vitest run src/Tag`

- [ ] **Step 3: Implement `Tag.tsx`.** Props added to `TagProps`:

```tsx
  /** The status is no longer current: strikes the label with `.psi-struck`
   * and puts a visually hidden word before it, because a line is not
   * announced (D153). Keeps the variant's colours. @default false */
  struck?: boolean;
  /** The hidden word a struck tag starts with. A string replaces it (a
   * translation, or a closer word such as "Cancelled:"); null drops it, when
   * the text around the tag already says so. @default "No longer current:" */
  struckLabel?: string | null;
```

`dismissLabel` JSDoc becomes:

```tsx
  /** Replaces the dismiss button's accessible name, which by default is
   * "Remove" followed by the tag's text ("Remove Berlin"), so several
   * dismissible tags each say what they remove (D130, D153). Changed in
   * 0.41.0: the default name is "Remove" followed by the tag's text, not
   * "Dismiss". Pass dismissLabel="Dismiss" to keep the old name. */
  dismissLabel?: string;
```

Component description JSDoc gets: `` The element carries `data-psi-tag`, `data-variant`, and `data-subtle` / `data-struck` when set — the stable hooks for tests and selectors; class names are private (D153). ``

Body (remove the `"Dismiss"` default; add `useId`):

```tsx
export function Tag({
  variant = "neutral",
  subtle = false,
  struck = false,
  struckLabel = "No longer current:",
  onDismiss,
  dismissLabel,
  className,
  children,
  ref,
  ...rest
}: TagProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const buttonId = `${id}-dismiss`;
  const variantMap = subtle ? subtleVariantClass : variantClass;
  const cls = [styles.tag, variantMap[variant], className].filter(Boolean).join(" ");

  return (
    <span
      ref={ref}
      className={cls}
      {...rest}
      data-psi-tag=""
      data-variant={variant}
      data-subtle={subtle ? "" : undefined}
      data-struck={struck ? "" : undefined}
    >
      {struck && struckLabel != null && <span className="psi-sr-only">{struckLabel}</span>}
      <span id={labelId} className={[styles.label, struck && "psi-struck"].filter(Boolean).join(" ")}>
        {children}
      </span>
      {onDismiss && (
        <button
          type="button"
          id={buttonId}
          className={styles.dismiss}
          onClick={onDismiss}
          data-psi-tag-dismiss=""
          {...(dismissLabel !== undefined
            ? { "aria-label": dismissLabel }
            : { "aria-label": "Remove", "aria-labelledby": `${buttonId} ${labelId}` })}
        >
          {/* existing svg unchanged */}
        </button>
      )}
    </span>
  );
}
```

`tag.module.css`, after `.tag`:

```css
/* D153: the label is its own box so .psi-struck reaches the text (a line
   does not propagate into an inline-flex box from outside). inline-flex
   with the tag's gap, so an icon and text inside keep their spacing. */
.label {
  display: inline-flex;
  align-items: center;
  gap: inherit;
}
```

In `.dismiss` add `position: relative;` and after it:

```css
/* D153: a 24px target (WCAG 2.5.8) without changing the 12px icon. Physical
   top/left on purpose: translate is physical, so inset-inline-start would
   put the box off-centre in a right-to-left page. */
.dismiss::before {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 24px;
  height: 24px;
  translate: -50% -50%;
}
```

- [ ] **Step 4: Run `src/Tag` and `src/Combobox` tests, expect PASS.** Combobox passes `dismissLabel`, so its names are unchanged; if any Combobox test fails, read it before changing anything.
- [ ] **Step 5: Commit** `feat(Tag): stable data hooks, struck state, "Remove <label>" name, 24px hit area (D153)`.

---

### Task 4: Tag focus hand-back

**Files:**
- Modify: `packages/react/src/Tag/Tag.tsx`
- Create: `packages/react/src/Tag/TagFocus.test.tsx`

**Interfaces:**
- Consumes: `controlInPlace` (Task 2, `../internal/focus/inPlace.js`); `handBackFocus`, `useLatestRef`, `FocusReturnEvent` (`../internal/focus/focusReturn.js`); Task 3's `data-psi-tag` / `data-psi-tag-dismiss`.
- Produces: `TagProps.onFocusReturn?: (event: FocusReturnEvent<TagFocusReturnReason>) => void`; exported type `TagFocusReturnReason = "tag-removed"` (export it from `packages/react/src/index.ts` beside `ToastFocusReturnReason`).

- [ ] **Step 1: Write the failing tests** `TagFocus.test.tsx`:

```tsx
// D153: a dismissed tag that held focus hands it on, in D136's order.
import { describe, it, expect, vi } from "vitest";
import { StrictMode, useState } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Tag } from "./Tag.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";

const flush = () => act(async () => { await Promise.resolve(); });

function Group({ initial, plain = [], list = false, onFocusReturn }: {
  initial: string[]; plain?: string[]; list?: boolean;
  onFocusReturn?: (e: FocusReturnEvent<"tag-removed">) => void;
}) {
  const [tags, setTags] = useState(initial);
  const items = tags.map((t) => (
    <Tag key={t} onDismiss={plain.includes(t) ? undefined : () => setTags((a) => a.filter((x) => x !== t))} onFocusReturn={onFocusReturn}>{t}</Tag>
  ));
  return (
    <>
      <input aria-label="Add city" />
      {list ? <ul>{items.map((i) => <li key={i.key}>{i}</li>)}</ul> : <div>{items}</div>}
      <button>After</button>
    </>
  );
}

describe("Tag focus after a dismiss (D153)", () => {
  it("moves to the tag now in its place", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris", "Rome"]} />);
    screen.getByRole("button", { name: "Remove Paris" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "Remove Rome" })).toHaveFocus();
  });

  it("moves to the new last when the last tag goes", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris"]} />);
    screen.getByRole("button", { name: "Remove Paris" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "Remove Berlin" })).toHaveFocus();
  });

  it("passes over tags with no dismiss button", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris", "Rome"]} plain={["Rome"]} />);
    screen.getByRole("button", { name: "Remove Paris" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "Remove Berlin" })).toHaveFocus();
  });

  it("groups tags across the items of one list", async () => {
    const user = userEvent.setup();
    render(<Group list initial={["Berlin", "Paris"]} />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "Remove Paris" })).toHaveFocus();
  });

  it("goes back where focus came from once no tag is left", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin"]} />);
    screen.getByRole("textbox", { name: "Add city" }).focus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Remove Berlin" })).toHaveFocus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("textbox", { name: "Add city" })).toHaveFocus();
  });

  it("tells onFocusReturn, with target null when there is nowhere to go", async () => {
    const onFocusReturn = vi.fn();
    const user = userEvent.setup();
    render(<Group initial={["Berlin"]} onFocusReturn={onFocusReturn} />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(onFocusReturn).toHaveBeenCalledTimes(1);
    expect(onFocusReturn.mock.calls[0]![0]).toMatchObject({ target: null, reason: "tag-removed" });
  });

  it("lets onFocusReturn take over", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris"]} onFocusReturn={() => screen.getByRole("button", { name: "After" }).focus()} />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("lets onFocusReturn decline", async () => {
    const user = userEvent.setup();
    render(<Group initial={["Berlin", "Paris"]} onFocusReturn={(e) => e.preventDefault()} />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(document.body).toHaveFocus();
  });

  it("does nothing when focus was not in the tag (a click that focuses nothing, as in Safari)", async () => {
    const onFocusReturn = vi.fn();
    render(<Group initial={["Berlin", "Paris"]} onFocusReturn={onFocusReturn} />);
    act(() => screen.getByRole("button", { name: "Remove Berlin" }).click());
    await flush();
    expect(onFocusReturn).not.toHaveBeenCalled();
    expect(document.body).toHaveFocus();
  });

  it("leaves focus the caller already moved", async () => {
    function Moves() {
      const [show, setShow] = useState(true);
      return (
        <>
          {show && <Tag onDismiss={() => { document.getElementById("after")!.focus(); setShow(false); }}>Berlin</Tag>}
          <Tag onDismiss={() => {}}>Paris</Tag>
          <button id="after">After</button>
        </>
      );
    }
    const user = userEvent.setup();
    render(<Moves />);
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    await user.keyboard("{Enter}");
    await flush();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("does nothing when the tag's layout effects are torn down but its element stays (Activity)", async () => {
    const onFocusReturn = vi.fn();
    const ui = (mode: "visible" | "hidden") => (
      <StrictMode>
        <Activity mode={mode}><Tag onDismiss={() => {}} onFocusReturn={onFocusReturn}>Berlin</Tag></Activity>
        <Tag onDismiss={() => {}}>Paris</Tag>
      </StrictMode>
    );
    const { rerender } = render(ui("visible"));
    screen.getByRole("button", { name: "Remove Berlin" }).focus();
    rerender(ui("hidden"));
    await flush();
    expect(onFocusReturn).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Remove Paris" })).not.toHaveFocus();
  });
});
```

Add `Activity` to the `react` import. The element of a hidden `Activity` stays in the document, so this is the case the `isConnected` check exists for (StrictMode's simulated unmount is the same case, but it runs at mount, before anything holds focus).

- [ ] **Step 2: Run, expect FAIL**: `pnpm --filter @handamade/psi-react exec vitest run src/Tag/TagFocus.test.tsx`

- [ ] **Step 3: Implement in `Tag.tsx`.**

```tsx
import { useId, useLayoutEffect, useRef } from "react";
import type { FocusEvent, HTMLAttributes, Ref } from "react";
import { controlInPlace } from "../internal/focus/inPlace.js";
import { handBackFocus, useLatestRef } from "../internal/focus/focusReturn.js";
import type { FocusReturnEvent } from "../internal/focus/focusReturn.js";

/** Why Tag hands focus back (D153). */
export type TagFocusReturnReason = "tag-removed";

const TAG = "[data-psi-tag]";
const dismissIn = (tag: HTMLElement) =>
  tag.querySelector<HTMLElement>("[data-psi-tag-dismiss]:not(:disabled)");

/** The tags a removed tag is compared against: those in its parent, or, when
 * the parent is an <li>, those in that list (D153). */
function groupOf(tag: HTMLElement): HTMLElement | null {
  const parent = tag.parentElement;
  if (parent?.tagName === "LI" && parent.parentElement) return parent.parentElement;
  return parent;
}
const tagsIn = (root: HTMLElement | null) =>
  root ? Array.from(root.querySelectorAll<HTMLElement>(TAG)) : [];
```

Prop (in `TagProps`):

```tsx
  /** Called when the tag that held focus is removed and Psi is about to hand
   * focus on (D147, D153): `event.target` is the dismiss button of the tag
   * now in its place, else the element focused before the tag, else null.
   * Focus your own element to take over, or call `preventDefault()` to leave
   * focus where it is. See the Focus guide. */
  onFocusReturn?: (event: FocusReturnEvent<TagFocusReturnReason>) => void;
```

Destructure `onFocusReturn` and `onFocus` from props. In the body:

```tsx
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const cameFrom = useRef<HTMLElement | null>(null);
  const onFocusReturnRef = useLatestRef(onFocusReturn);

  const setRef = (node: HTMLSpanElement | null) => {
    innerRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  const handleFocus = (event: FocusEvent<HTMLSpanElement>) => {
    onFocus?.(event);
    const from = event.relatedTarget;
    if (from instanceof HTMLElement && !event.currentTarget.contains(from)) cameFrom.current = from;
  };

  // D153: a tag removed while it holds focus hands focus on, in D136's order.
  // The layout cleanup runs while the element is still in the document; the
  // microtask runs after React has removed it. A tag still connected then was
  // not removed (StrictMode's simulated unmount, or <Activity>), so it does
  // nothing.
  useLayoutEffect(() => {
    const el = innerRef.current;
    return () => {
      if (!el || !el.contains(el.ownerDocument.activeElement)) return;
      const root = groupOf(el);
      const before = tagsIn(root);
      const from = cameFrom.current;
      queueMicrotask(() => {
        if (el.isConnected) return;
        const now = root?.isConnected ? tagsIn(root) : [];
        const next = controlInPlace(before, now, el, dismissIn);
        const back = from?.isConnected ? from : null;
        handBackFocus({
          departing: el,
          candidates: [next, back],
          reason: "tag-removed" as const,
          onFocusReturn: onFocusReturnRef.current ?? undefined,
        });
      });
    };
  }, []);
```

Root span: `ref={setRef}` and `onFocus={handleFocus}` placed **after** `{...rest}` (rest no longer contains `onFocus`).

Export `TagFocusReturnReason` from `packages/react/src/index.ts` next to the Tag export.

- [ ] **Step 4: Run `src/Tag`, `src/Combobox`, `src/internal` tests, expect PASS.**
- [ ] **Step 5: Commit** `feat(Tag): hand focus on after a dismiss, in D136's order, with onFocusReturn (D153)`.

---

### Task 5: Text struck

**Files:**
- Modify: `packages/react/src/Text/Text.tsx`
- Test: `packages/react/src/Text/Text.test.tsx`

**Interfaces:**
- Consumes: class `psi-struck` (Task 1).
- Produces: `TextProps.struck?: boolean`, `TextProps.struckLabel?: string | null`.

- [ ] **Step 1: Failing tests**, appended:

```tsx
describe("Text struck (D153)", () => {
  it("strikes the element and starts with a hidden word", () => {
    const { container } = render(<Text struck>Meeting on Monday.</Text>);
    const p = container.querySelector("p")!;
    expect(p).toHaveClass("psi-struck");
    expect(p.firstElementChild).toHaveClass("psi-sr-only");
    expect(p.firstElementChild).toHaveTextContent("No longer current:");
  });

  it("struckLabel replaces the word, and null drops it", () => {
    const { container, rerender } = render(<Text struck struckLabel="Moved:">Monday</Text>);
    expect(container.querySelector(".psi-sr-only")).toHaveTextContent("Moved:");
    rerender(<Text struck struckLabel={null}>Monday</Text>);
    expect(container.querySelector(".psi-sr-only")).toBeNull();
  });

  it("is not struck by default", () => {
    const { container } = render(<Text struckLabel="Moved:">Monday</Text>);
    expect(container.querySelector("p")).not.toHaveClass("psi-struck");
    expect(container.querySelector(".psi-sr-only")).toBeNull();
  });
});
```

- [ ] **Step 2: Run, expect FAIL**: `pnpm --filter @handamade/psi-react exec vitest run src/Text`
- [ ] **Step 3: Implement.** Props:

```tsx
  /** The sentence is no longer current: strikes it with `.psi-struck` and
   * starts it with a visually hidden word, because a line is not announced
   * (D153). Keeps `tone`; add `tone="secondary"` to quieten it too.
   * @default false */
  struck?: boolean;
  /** The hidden word a struck Text starts with. A string replaces it; null
   * drops it, when the sentence already says so. @default "No longer current:" */
  struckLabel?: string | null;
```

Destructure `struck = false, struckLabel = "No longer current:"`; add `struck && "psi-struck"` to `cls`; render:

```tsx
    <Tag ref={ref as Ref<never>} className={cls} {...rest}>
      {struck && struckLabel != null && <span className="psi-sr-only">{struckLabel}</span>}
      {children}
    </Tag>
```

- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(Text): struck state with a hidden word (D153)`.

---

### Task 6: Stories, real-browser spec, examples, axe

**Files:**
- Modify: `packages/react/src/Tag/Tag.stories.tsx`, `packages/react/src/Text/Text.stories.tsx`
- Create: `apps/storybook/vr/tag.interaction.spec.ts`
- Create: `packages/docs/examples/tag/struck.tsx`, `packages/docs/examples/tag/filters.tsx`, `packages/docs/examples/text/struck.tsx`
- Modify: `packages/react/src/a11y.axe.test.tsx` (rows near line 77)

- [ ] **Step 1: Stories.** `Tag.stories.tsx` (add `import { useState } from "react";`):

```tsx
export const Struck: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-8)" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--psi-space-8)" }}>
        {(["neutral", "accent", "success", "warning", "danger"] as const).map((v) => (
          <Tag key={v} variant={v} struck>{v}</Tag>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--psi-space-8)" }}>
        {(["neutral", "accent", "success", "warning", "danger"] as const).map((v) => (
          <Tag key={v} variant={v} subtle struck onDismiss={() => {}}>{v}</Tag>
        ))}
      </div>
    </div>
  ),
};

function FilterGroupDemo() {
  const [tags, setTags] = useState(["Berlin", "Paris", "Rome"]);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--psi-space-8)", alignItems: "center" }}>
      <button type="button" onClick={() => setTags(["Berlin", "Paris", "Rome"])}>Reset</button>
      {tags.map((t) => (
        <Tag key={t} onDismiss={() => setTags((a) => a.filter((x) => x !== t))}>{t}</Tag>
      ))}
    </div>
  );
}

export const FilterGroup: Story = { render: () => <FilterGroupDemo /> };
```

`Text.stories.tsx`:

```tsx
export const Struck: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "var(--psi-space-8)" }}>
      <Text struck>The meeting is on Monday.</Text>
      <Text struck tone="secondary" size={12}>Updated 12 February</Text>
    </div>
  ),
};
```

(Match the existing `Story` type name in `Text.stories.tsx`.)

- [ ] **Step 2: Real-browser spec** `apps/storybook/vr/tag.interaction.spec.ts`:

```ts
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D153 — Tag's dismiss button in a real browser: its computed accessible
 * name, where focus goes after a keyboard dismissal, and the 24px hit area.
 * No screenshots, so it passes on macOS as well as CI. */

const STORY = "/iframe.html?id=components-tag--filter-group&globals=theme:light";

async function axName(page: Page, selector: string): Promise<string> {
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  const { nodes } = await cdp.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
  return String(nodes[0]?.name?.value ?? "");
}

test("the dismiss button's computed name is Remove plus the tag's text @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  expect(await axName(page, "[data-psi-tag]:nth-of-type(1) [data-psi-tag-dismiss]")).toBe("Remove Berlin");
});

test("Enter on a focused dismiss moves focus to the tag now in its place @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  await page.locator("[data-psi-tag-dismiss]").nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-psi-tag]")).toHaveCount(2);
  await expect(page.locator("[data-psi-tag-dismiss]").nth(1)).toBeFocused();
  expect(await page.evaluate(() => document.activeElement?.closest("[data-psi-tag]")?.textContent)).toBe("Rome");
});

test("a click 10px from the icon's centre still reaches the button @interaction", async ({ page }) => {
  await page.goto(STORY, { waitUntil: "networkidle" });
  const box = (await page.locator("[data-psi-tag-dismiss]").first().boundingBox())!;
  expect(box.width).toBe(12);
  const hit = await page.evaluate(
    ([x, y]) => (document.elementFromPoint(x, y) as HTMLElement | null)?.hasAttribute("data-psi-tag-dismiss") ?? false,
    [box.x + box.width / 2 + 10, box.y + box.height / 2] as const,
  );
  expect(hit).toBe(true);
});
```

Before relying on the first selector, confirm the tags' DOM order in the story (`nth-of-type` counts `span`s among siblings; if the `Reset` button shifts it, use `page.locator("[data-psi-tag-dismiss]").first()` and resolve a unique selector such as `[data-psi-tag]:has-text("Berlin") [data-psi-tag-dismiss]` — CDP's `DOM.querySelector` does not take `:has-text`, so in that case add `data-testid` to nothing and instead read the id: `await page.locator(...).first().getAttribute("id")` and query `#${CSS.escape(id)}`).

Run: `pnpm build` (builds storybook-static), then `pnpm test:e2e -- tag.interaction` — expect 3 PASS.

- [ ] **Step 3: Examples.** `packages/docs/examples/tag/struck.tsx`:

```tsx
import { Tag } from "@handamade/psi-react";

export default function TagStruck() {
  return (
    <div className="psi-gap-8" style={{ display: "flex", flexWrap: "wrap" }}>
      <Tag variant="success">Paid</Tag>
      <Tag variant="warning" subtle struck>
        Overdue
      </Tag>
    </div>
  );
}
```

`packages/docs/examples/tag/filters.tsx`:

```tsx
import { useState } from "react";
import { Tag } from "@handamade/psi-react";

export default function TagFilters() {
  const [cities, setCities] = useState(["Berlin", "Paris", "Rome"]);
  return (
    <div className="psi-gap-8" style={{ display: "flex", flexWrap: "wrap" }}>
      {cities.map((city) => (
        <Tag key={city} onDismiss={() => setCities((all) => all.filter((c) => c !== city))}>
          {city}
        </Tag>
      ))}
    </div>
  );
}
```

`packages/docs/examples/text/struck.tsx`:

```tsx
import { Stack, Text } from "@handamade/psi-react";

export default function TextStruck() {
  return (
    <Stack gap={8}>
      <Text struck>The review is on Monday.</Text>
      <Text>The review moved to Tuesday.</Text>
    </Stack>
  );
}
```

(`basic.tsx` already uses `style={{ display: "flex" … }}`; if the examples test's no-own-CSS rule rejects it for new files, read the test for the exemption `basic.tsx` relies on and match it.)

- [ ] **Step 4: axe rows** in `a11y.axe.test.tsx`, beside the existing Tag rows:

```tsx
  ["Tag struck", <Tag variant="success" struck>Paid</Tag>],
  ["Tag struck dismissible", <Tag variant="neutral" subtle struck onDismiss={() => {}}>Berlin</Tag>],
  ["Text struck", <Text struck>The review is on Monday.</Text>],
```

- [ ] **Step 5: Run** `pnpm --filter @handamade/psi-react exec vitest run src/a11y.axe.test.tsx` and `pnpm --filter @handamade/psi-docs test` (check the docs package name in `packages/docs/package.json`) — PASS.
- [ ] **Step 6: Commit** `test(Tag, Text): struck and filter-group stories, real-browser spec, examples (D153)`.

---

### Task 7: Docs, changeset, gates

**Files:**
- Modify: `packages/react/src/a11y-meta.ts` (`Tag`, `Text` entries)
- Modify: `packages/docs/guides/focus.mdx` (hand-backs table, after the `ToastRegion` row)
- Modify: `packages/react/llms.txt` (line ~106 and nearby)
- Create: `.changeset/d153-tag-text-struck.md`

- [ ] **Step 1: `a11y-meta.ts`.** `Tag.notes`:

```ts
    notes:
      "Passive label otherwise; not in the tab order without onDismiss. The dismiss button is named \"Remove\" followed by the tag's text (aria-labelledby, D153); dismissLabel replaces the whole name. Its target is 24px (a pseudo-element) around a 12px icon. When a tag that holds focus is removed, focus moves to the dismiss button of the tag now in its place, else to where focus came from; onFocusReturn sees or redirects the move (D147). struck strikes the label and starts the tag with a visually hidden \"No longer current:\" (struckLabel replaces or drops it), because a line is not announced.",
```

`Text.notes`: append ` struck strikes the text and starts it with a visually hidden "No longer current:" (struckLabel replaces or drops it), because a line is not announced (D153).`

- [ ] **Step 2: Focus guide row:**

```md
| `Tag` | The tag that held focus is removed | The dismiss button of the tag now in its place, in the same parent or list; else the element focused before the tag; else nowhere, so `onFocusReturn` gets `target: null` | `"tag-removed"` |
```

- [ ] **Step 3: `llms.txt`.** Replace the `dismissLabel` line with:

```
- `<Tag onDismiss>` names its button "Remove" plus the tag's text ("Remove Berlin", D153); `dismissLabel` replaces the whole name (it was "Dismiss" before 0.41.0). The target is 24px. When the focused tag goes, focus moves to the tag now in its place, else back where it came from; `onFocusReturn` takes part (D147).
- `<Tag struck>` / `<Text struck>`: a value no longer current — struck with `.psi-struck`, plus a hidden "No longer current:" (`struckLabel` replaces it, `null` drops it). Colours unchanged.
- Tag's stable hooks: `data-psi-tag`, `data-variant`, `data-subtle`, `data-struck`, and `data-psi-tag-dismiss` on the button. Class names are private.
```

- [ ] **Step 4: Changeset** `.changeset/d153-tag-text-struck.md`:

```md
---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

Tag and Text show values that are no longer current (D153).

**Breaking:** a dismissible `Tag`'s button is now named "Remove" followed by the tag's text ("Remove Berlin"), not "Dismiss". A test that finds it by the name "Dismiss" no longer does; pass `dismissLabel="Dismiss"` to keep the old name.

- `struck` on `Tag` and `Text` strikes the text and starts it with a visually hidden "No longer current:", because a line is not announced. `struckLabel` replaces the word, or drops it with `null`.
- `.psi-struck` in `utilities.css` strikes any text; add the meaning in words yourself.
- `Tag` carries `data-psi-tag`, `data-variant`, and `data-subtle` / `data-struck` when set; its dismiss button carries `data-psi-tag-dismiss`. Use these, not class names, in tests and selectors.
- When a tag that holds focus is removed, focus moves to the tag now in its place, else back where it came from. `onFocusReturn` sees, redirects or declines the move.
- The dismiss button's target is 24px; the tag looks the same.
```

- [ ] **Step 5: Gates.** `node -v` (24), then:

```bash
pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
```

Fix any drift the checker names (component counts do not change; it may flag stated defaults such as "Dismiss" in prose). `pnpm build` regenerates `packages/react/docs/*.md` from JSDoc — commit them if they are tracked.

- [ ] **Step 6: Commit** `docs(Tag, Text): D153 docs, focus guide row, changeset`.
