# D156 Select loading Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `Select` takes `loading`: a "Loading…" option, shown in the closed control, that holds the value until the real options arrive.

**Architecture:** `useLoadingOption` owns which option is selected while loading and hands the value back at the end, through layout effects on the DOM (the options are the caller's children, so they can only be read there). `Select` renders the option, the live region and the announcement.

**Tech Stack:** React 19, CSS modules, vitest + Testing Library (jsdom), Playwright, changesets.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-02-d156-select-loading-design.md`. It wins over this plan.
- Do not touch `packages/react/src/Field/` or `packages/react/src/Combobox/`.
- Without `loading`, the rendered DOM is identical to today's.
- `loading?: boolean`; `loadingMessage?: string` = `"Loading…"`; `loadedMessage?: string` = `"Options loaded"`; `announce?: boolean` = `true`.
- No `aria-busy`. `aria-describedby` is not touched. `onChange` never fires for a swap Psi makes.
- No hardcoded colours in component CSS. New token values go in `packages/tokens/src`, never `dist`.
- Node 24. Never run `pnpm vr`. Nothing may name a private register, its ids or a consumer.
- Commit messages end with `Co-Authored-By: Claude <model> <noreply@anthropic.com>`.

---

### Task 1: The loading option, the value it holds, and the announcement

**Files:**
- Create: `packages/react/src/Select/useLoadingOption.ts`
- Create: `packages/react/src/Select/Select.loading.test.tsx`
- Modify: `packages/react/src/Select/Select.tsx`, `packages/react/src/Select/select.module.css`, `packages/tokens/src/components/select.ts`

**Interfaces:**
- Produces: `SelectProps.loading | loadingMessage | loadedMessage | announce`; `option[data-psi-select-loading]`; `span[data-psi-select-status]` (the live region); `--psi-select-status-fg`.

- [ ] **Step 1: Write the failing tests** in `Select.loading.test.tsx`

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, createRef } from "react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Select } from "./Select.js";
import type { SelectProps } from "./Select.js";
import { Field } from "../Field/Field.js";

const choose = <option value="">Choose…</option>;
const chooseDisabled = <option value="" disabled>Choose…</option>;
const all = <option value="">All</option>;
const ab = (
  <>
    <option value="a">A</option>
    <option value="b">B</option>
  </>
);

const select = () => document.querySelector("select")!;
const row = () => document.querySelector<HTMLOptionElement>("option[data-psi-select-loading]");
const region = () => document.querySelector("[data-psi-select-status]");
const shown = () => select().selectedOptions[0]?.textContent;
const submitted = () => new FormData(document.querySelector("form")!).get("x");

/** Renders the steps one after another in one form, in StrictMode or not. */
function stepper(strict: boolean) {
  const onChange = vi.fn();
  const ui = (props: SelectProps, children: ReactNode) => {
    const form = (
      <form>
        <Select name="x" aria-label="Plan" onChange={onChange} {...props}>{children}</Select>
      </form>
    );
    return strict ? <StrictMode>{form}</StrictMode> : form;
  };
  let view: ReturnType<typeof render> | undefined;
  return {
    onChange,
    step(props: SelectProps, children: ReactNode) {
      if (view) view.rerender(ui(props, children));
      else view = render(ui(props, children));
    },
  };
}

describe("D156 · without loading", () => {
  it("renders the same markup as a plain select", () => {
    const html = renderToStaticMarkup(<Select aria-label="Plan">{ab}</Select>);
    expect(html.replace(/ class="[^"]*"/, "")).toBe(
      '<select aria-label="Plan"><option value="a">A</option><option value="b">B</option></select>',
    );
  });
});

describe.each([false, true])("D156 · the value (StrictMode %s)", (strict) => {
  it.each(["value", "defaultValue"] as const)("holds %s until its option arrives", (prop) => {
    const s = stepper(strict);
    s.step({ loading: true, [prop]: "b" }, choose);
    expect(shown()).toBe("Loading…");
    expect(select()).toHaveValue("b");
    expect(submitted()).toBe("b");
    expect(row()).toBeEnabled();
    s.step({ loading: false, [prop]: "b" }, <>{choose}{ab}</>);
    expect(row()).toBeNull();
    expect(shown()).toBe("B");
    expect(submitted()).toBe("b");
    expect(s.onChange).not.toHaveBeenCalled();
  });

  it.each(["value", "defaultValue"] as const)("takes the real option for %s as soon as it arrives mid-load", (prop) => {
    const s = stepper(strict);
    s.step({ loading: true, [prop]: "b" }, choose);
    s.step({ loading: true, [prop]: "b" }, <>{choose}{ab}</>);
    expect(shown()).toBe("B");
    s.step({ loading: false, [prop]: "b" }, <>{choose}{ab}</>);
    expect(shown()).toBe("B");
  });

  it("makes the real option the default, so form.reset() returns to it", () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, choose);
    s.step({ loading: false, defaultValue: "b" }, <>{choose}{ab}</>);
    fireEvent.change(select(), { target: { value: "a" } });
    document.querySelector("form")!.reset();
    expect(select()).toHaveValue("b");
  });

  it.each(["value", "defaultValue"] as const)("falls back to the placeholder when %s never arrives", (prop) => {
    const s = stepper(strict);
    s.step({ loading: true, [prop]: "gone" }, choose);
    s.step({ loading: false, [prop]: "gone" }, <>{choose}{ab}</>);
    expect(shown()).toBe("Choose…");
  });

  it("returns to a disabled placeholder, not to the first real option", () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "" }, chooseDisabled);
    expect(shown()).toBe("Loading…");
    s.step({ loading: false, defaultValue: "" }, <>{chooseDisabled}{ab}</>);
    expect(shown()).toBe("Choose…");
  });

  it("with no placeholder, ends on the browser's first option", () => {
    const s = stepper(strict);
    s.step({ loading: true }, null);
    expect(shown()).toBe("Loading…");
    s.step({ loading: false }, ab);
    expect(shown()).toBe("A");
  });

  it("with choices and no empty option, shows the first option while loading", () => {
    const s = stepper(strict);
    s.step({ loading: true }, ab);
    expect(shown()).toBe("A");
    expect(submitted()).toBe("a");
  });

  it("keeps a pick made while a held default loads", async () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, <>{choose}<option value="a">A</option></>);
    await userEvent.selectOptions(select(), "a");
    expect(row()).toBeDisabled();
    s.step({ loading: false, defaultValue: "b" }, <>{choose}{ab}</>);
    expect(select()).toHaveValue("a");
  });

  it("drops a held default when the user picks All", async () => {
    const s = stepper(strict);
    s.step({ loading: true, defaultValue: "b" }, all);
    await userEvent.selectOptions(select(), screen.getByRole("option", { name: "All" }));
    expect(s.onChange).toHaveBeenCalledTimes(1);
    expect(shown()).toBe("Loading…");
    expect(submitted()).toBe("");
    s.step({ loading: false, defaultValue: "b" }, <>{all}{ab}</>);
    expect(shown()).toBe("All");
  });

  it("keeps a controlled refetch's value, with the status as a disabled first row", () => {
    const s = stepper(strict);
    s.step({ loading: false, value: "a" }, <>{choose}{ab}</>);
    s.step({ loading: true, value: "a" }, <>{choose}{ab}</>);
    expect(shown()).toBe("A");
    expect(select().options[0]).toBe(row());
    expect(row()).toBeDisabled();
    expect(row()!.value).not.toBe("a");
    s.step({ loading: false, value: "a" }, <>{choose}{ab}</>);
    expect(shown()).toBe("A");
  });

  it("snaps back to the real option when a controlled caller refuses a pick mid-refetch", async () => {
    const s = stepper(strict);
    s.step({ loading: true, value: "a" }, <>{choose}{ab}</>);
    await userEvent.selectOptions(select(), "b");
    expect(shown()).toBe("A");
    expect(submitted()).toBe("a");
  });

  it("keeps an uncontrolled pick through a refetch", async () => {
    const s = stepper(strict);
    s.step({ loading: false }, <>{choose}{ab}</>);
    await userEvent.selectOptions(select(), "b");
    s.step({ loading: true }, <>{choose}{ab}</>);
    expect(shown()).toBe("B");
    s.step({ loading: false }, <>{choose}{ab}</>);
    expect(shown()).toBe("B");
  });
});

describe.each([
  ["controlled", { value: "" }],
  ["uncontrolled", {}],
] as const)("D156 · an empty value, %s", (_name, value) => {
  it("keeps All through a refetch with the options kept", () => {
    const s = stepper(false);
    s.step({ loading: false, ...value }, <>{all}{ab}</>);
    s.step({ loading: true, ...value }, <>{all}{ab}</>);
    expect(shown()).toBe("All");
    expect(submitted()).toBe("");
  });

  it("keeps Choose… through a refetch, disabled or not", () => {
    const s = stepper(false);
    const empty = value.value === undefined ? { defaultValue: "" } : value;
    s.step({ loading: false, ...empty }, <>{chooseDisabled}{ab}</>);
    s.step({ loading: true, ...empty }, <>{chooseDisabled}{ab}</>);
    expect(shown()).toBe("Choose…");
  });

  it.each([["All", all], ["a disabled Choose…", chooseDisabled], ["nothing", null]])(
    "reads Loading… on a first load with only %s",
    (_label, children) => {
      const s = stepper(false);
      s.step({ loading: true, ...value }, children);
      expect(shown()).toBe("Loading…");
    },
  );

  it("reads Loading… when the only other options are disabled", () => {
    const s = stepper(false);
    s.step({ loading: true, ...value }, <>{all}<option value="a" disabled>A</option></>);
    expect(shown()).toBe("Loading…");
  });

  it("reads Loading… when the options are cleared with loading, then All", () => {
    const s = stepper(false);
    s.step({ loading: false, ...value }, <>{all}{ab}</>);
    s.step({ loading: true, ...value }, all);
    expect(shown()).toBe("Loading…");
    s.step({ loading: false, ...value }, <>{all}{ab}</>);
    expect(shown()).toBe("All");
  });

  it("reads Loading… when the options are cleared a render later", () => {
    const s = stepper(false);
    s.step({ loading: true, ...value }, <>{all}{ab}</>);
    expect(shown()).toBe("All");
    s.step({ loading: true, ...value }, all);
    expect(shown()).toBe("Loading…");
  });

  it("returns to All as soon as options arrive mid-load", () => {
    const s = stepper(false);
    s.step({ loading: true, ...value }, all);
    s.step({ loading: true, ...value }, <>{all}{ab}</>);
    expect(shown()).toBe("All");
  });
});

it("D156 · All with a value of its own stays on a first load", () => {
  const s = stepper(false);
  s.step({ loading: true, value: "all" }, <option value="all">All</option>);
  expect(shown()).toBe("All");
});

describe("D156 · the element", () => {
  it("required blocks with no value and passes with a held one", () => {
    const s = stepper(false);
    s.step({ loading: true, required: true, value: "" }, choose);
    expect(select().validity.valueMissing).toBe(true);
    s.step({ loading: true, required: true, value: "b" }, choose);
    expect(select().validity.valueMissing).toBe(false);
  });

  it("keeps the same enabled, focused element and the caller's ref", () => {
    const ref = createRef<HTMLSelectElement>();
    const s = stepper(false);
    s.step({ loading: true, ref }, choose);
    const before = select();
    act(() => before.focus());
    expect(before).toBeEnabled();
    s.step({ loading: false, ref }, <>{choose}{ab}</>);
    s.step({ loading: true, ref }, <>{choose}{ab}</>);
    expect(select()).toBe(before);
    expect(ref.current).toBe(before);
    expect(before).toHaveFocus();
  });

  it("calls a stable callback ref once, and its cleanup on unmount", () => {
    const cleanup = vi.fn();
    const ref = vi.fn(() => cleanup);
    const view = render(<Select ref={ref}>{ab}</Select>);
    view.rerender(<Select ref={ref} loading>{ab}</Select>);
    expect(ref).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("takes a translated loadingMessage", () => {
    const s = stepper(false);
    s.step({ loading: true, loadingMessage: "Lädt…" }, choose);
    expect(shown()).toBe("Lädt…");
  });

  it("is not aria-busy, and leaves a Field's description in place", () => {
    const ui = (loading: boolean) => (
      <Field label="Plan" description="Billed monthly">
        <Select loading={loading}>{loading ? choose : <>{choose}{ab}</>}</Select>
      </Field>
    );
    const view = render(ui(false));
    const described = select().getAttribute("aria-describedby");
    expect(described).toBeTruthy();
    view.rerender(ui(true));
    expect(select()).toHaveAttribute("aria-describedby", described);
    expect(select()).not.toHaveAttribute("aria-busy");
    view.rerender(ui(false));
    expect(select()).toHaveAttribute("aria-describedby", described);
  });
});

describe("D156 · the live region", () => {
  it("says nothing without focus, on mount or after", () => {
    const s = stepper(false);
    s.step({ loading: true }, choose);
    expect(region()).toHaveTextContent("");
    s.step({ loading: false }, <>{choose}{ab}</>);
    expect(region()).toHaveTextContent("");
  });

  it("says the start and the end while focused, and empties on blur", () => {
    const onBlur = vi.fn();
    const s = stepper(false);
    s.step({ loading: false, onBlur }, choose);
    act(() => select().focus());
    s.step({ loading: true, onBlur }, choose);
    expect(region()).toHaveAttribute("aria-live", "polite");
    expect(region()).toHaveTextContent("Loading…");
    s.step({ loading: false, onBlur, loadedMessage: "Geladen" }, <>{choose}{ab}</>);
    expect(region()).toHaveTextContent("Geladen");
    act(() => select().blur());
    expect(region()).toHaveTextContent("");
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["in error", { error: true }, <>{choose}{ab}</>],
    ["without a choice", {}, choose],
  ] as const)("does not say loaded when it ends %s", (_name, props, children) => {
    const s = stepper(false);
    s.step({ loading: true }, choose);
    act(() => select().focus());
    s.step({ loading: false, ...props }, children);
    expect(region()).toHaveTextContent("");
  });

  it("does not say loaded when the Field is in error", () => {
    const ui = (loading: boolean) => (
      <Field label="Plan" error={loading ? undefined : "Plans didn't load."}>
        <Select loading={loading}>{choose}{ab}</Select>
      </Field>
    );
    const view = render(ui(true));
    act(() => select().focus());
    view.rerender(ui(false));
    expect(region()).toHaveTextContent("");
  });

  it("is absent with announce={false}", () => {
    const s = stepper(false);
    s.step({ loading: true, announce: false }, choose);
    expect(region()).toBeNull();
    expect(shown()).toBe("Loading…");
  });
});
```

- [ ] **Step 2: Run, expect assertion failures** (not import errors)

Run: `pnpm vitest run packages/react/src/Select`
Expected: the "without loading" test passes; the others fail.

- [ ] **Step 3: The token.** In `packages/tokens/src/components/select.ts`, after `"chevron-fg"`:

```ts
  // D156: the closed control while its value is the "Loading…" option.
  // Same source as --psi-combobox-status-fg; fgSecondary is gated at 4.5 on
  // every surface (contrast-matrix).
  "status-fg": "var(--psi-fg-secondary)",
```

- [ ] **Step 4: `useLoadingOption.ts`**

```ts
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { SelectHTMLAttributes } from "react";

/** The loading option's value while it is a status row and holds nothing. Not
 * the selected value, so a lookup by value never finds the row first. */
const PARKED = "psi-select-loading";

/** An option the user can pick that stands for something (D156). */
const isChoice = (option: HTMLOptionElement) => option.value !== "" && !option.disabled;

/** Whether the list offers a choice; a lone "Choose…" or "All" is none. */
export function offersChoice(select: HTMLSelectElement): boolean {
  return Array.from(select.options).some(isChoice);
}

/** Keeps a Select's value while its options load (D156). Select renders one
 * option of its own, first in the list, with `optionRef` and `value={held}`.
 * The caller's options are children, so what they hold can only be read from
 * the DOM: after each render while loading, this either leaves the value to a
 * real option and turns ours into a disabled row, or selects ours and has it
 * carry the value, so a form still submits it. */
export function useLoadingOption(
  loading: boolean,
  value: SelectHTMLAttributes<HTMLSelectElement>["value"],
  defaultValue: SelectHTMLAttributes<HTMLSelectElement>["defaultValue"],
) {
  const controlled = value != null;
  const selectRef = useRef<HTMLSelectElement>(null);
  const option = useRef<HTMLOptionElement | null>(null);
  /** What our option held when it left the list selected; null otherwise. */
  const released = useRef<string | null>(null);

  // An uncontrolled default waits here through the first load only.
  const [pending, setPending] = useState(() => (loading ? String(defaultValue ?? "") : ""));
  if (!loading && pending !== "") setPending("");
  const held = controlled ? String(value) : pending;

  // React detaches a ref before it removes the element, so this is the last
  // moment to see whether our option was the selected one.
  const optionRef = useCallback((node: HTMLOptionElement | null) => {
    const leaving = option.current;
    released.current = node === null && leaving?.selected ? leaving.value : null;
    option.current = node;
  }, []);

  const choose = (target: HTMLOptionElement) => {
    // form.reset() goes back to the caller's default, not to our option.
    if (defaultValue != null && target.value === String(defaultValue)) target.defaultSelected = true;
    target.selected = true;
  };

  const place = (current: string) => {
    const select = selectRef.current;
    const ours = option.current;
    if (!select || !ours) return;
    const others = Array.from(select.options).filter((o) => o !== ours);
    const match = others.find((o) => o.value === current);
    const real =
      current !== ""
        ? match
        : others.some(isChoice)
          ? (match ?? others.find((o) => !o.disabled))
          : undefined;
    if (real) {
      choose(real);
      ours.value = PARKED;
      ours.disabled = true;
    } else {
      ours.value = current;
      ours.disabled = false;
      ours.selected = true;
    }
  };

  useLayoutEffect(() => {
    if (loading) place(controlled ? held : (selectRef.current?.value ?? ""));
  });

  // The end of a load. A controlled select needs nothing: React selects the
  // option that matches `value` on every render.
  useLayoutEffect(() => {
    if (loading) return;
    const current = released.current;
    released.current = null;
    if (current === null || controlled || !selectRef.current) return;
    const real = Array.from(selectRef.current.options).find((o) => o.value === current);
    if (real) choose(real);
  }, [loading]);

  /** After the caller's onChange: an uncontrolled pick drops a held default. */
  const handlePick = () => {
    if (!loading || controlled || !selectRef.current) return;
    place(selectRef.current.value);
    setPending("");
  };

  return { selectRef, optionRef, held, handlePick };
}
```

- [ ] **Step 5: `Select.tsx`.** Add to `SelectProps` after `error`:

```tsx
  /** The options are being read (D156). The closed control shows
   * `loadingMessage` while the value's option isn't there yet, or while the
   * value is empty and the list offers nothing to choose; the form still
   * submits the value, and its option is selected when it arrives. A value
   * among the options keeps showing, so on a refetch keep passing the last
   * ones. The control stays enabled. When the read fails, set `loading` to
   * false and give the Field an `error`; a saved value then needs an `<option>`
   * of its own, or the select falls back to its placeholder. @default false */
  loading?: boolean;
  /** Shown as an option while loading, and said by the live region. A string,
   * because an `<option>` holds only text. @default "Loading…" */
  loadingMessage?: string;
  /** Said by the live region when loading ends with something to choose and no
   * error. @default "Options loaded" */
  loadedMessage?: string;
  /** When false, the Select has no live region of its own, as with Combobox's
   * and Field's announce. The region speaks only while the select has focus,
   * and is rendered only when `loading` is passed, so pass `loading={false}`
   * rather than leaving it out between reads. @default true */
  announce?: boolean;
```

Extend the component's JSDoc with: ` * While its options load, pass \`loading\` (D156).` Replace the component body:

```tsx
export function Select({
  size = 32,
  error = false,
  loading,
  loadingMessage = "Loading…",
  loadedMessage = "Options loaded",
  announce = true,
  className,
  ref,
  children,
  onChange,
  onBlur,
  ...rest
}: SelectProps) {
  const field = useContext(FieldContext);
  const wiring = useFieldWiring("Select", rest);
  const invalid = error || (field?.invalid ?? false);
  const busy = loading === true;
  const { selectRef, optionRef, held, handlePick } = useLoadingOption(busy, rest.value, rest.defaultValue);

  // Stable while the caller's ref is, so a callback ref isn't called per render.
  const setRef = useCallback(
    (node: HTMLSelectElement | null) => {
      selectRef.current = node;
      if (typeof ref === "function") return ref(node);
      if (ref) ref.current = node;
    },
    [ref, selectRef],
  );

  // D156: said only to a user who is on the select when loading starts or
  // ends. Anyone arriving later hears its value, "Loading…" or the real one.
  const [status, setStatus] = useState("");
  const wasBusy = useRef(busy);
  useEffect(() => {
    if (wasBusy.current === busy) return;
    wasBusy.current = busy;
    const select = selectRef.current;
    if (!select?.matches(":focus")) return;
    if (busy) setStatus(loadingMessage);
    else setStatus(!invalid && offersChoice(select) ? loadedMessage : "");
    // The change of `busy` is the trigger; the rest is read as it stands then.
  }, [busy]);

  const cls = [
    styles.select,
    sizeClass[size],
    invalid && styles.error,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <select
        ref={setRef}
        className={cls}
        {...rest}
        {...wiring}
        onChange={(event) => {
          onChange?.(event);
          handlePick();
        }}
        onBlur={(event) => {
          onBlur?.(event);
          setStatus("");
        }}
      >
        {busy && (
          <option ref={optionRef} value={held} data-psi-select-loading>
            {loadingMessage}
          </option>
        )}
        {children}
      </select>
      {loading !== undefined && announce && (
        <span className="psi-sr-only" aria-live="polite" aria-atomic="true" data-psi-select-status>
          {status}
        </span>
      )}
    </>
  );
}
```

Imports: `useCallback, useContext, useEffect, useRef, useState` from react; `offersChoice, useLoadingOption` from `./useLoadingOption.js`.

- [ ] **Step 6: CSS.** In `select.module.css`, after `.select:disabled`:

```css
/* D156: "Loading…" is a status, not a picked value. */
.select:has(> option[data-psi-select-loading]:checked) {
  color: var(--psi-select-status-fg);
}
```

- [ ] **Step 7: Run** `pnpm vitest run packages/react/src packages/tokens` and `pnpm lint`. Expected: pass. If a test and the implementation disagree, read the spec to see which is wrong, fix that one, and report it.

- [ ] **Step 8: Commit** `feat(Select): a loading state that holds the value until the options arrive (D156)`

### Task 2: Stories, browser spec, docs, changeset

**Files:**
- Modify: `packages/react/src/Select/Select.stories.tsx`, `packages/react/src/a11y-meta.ts` (Select only), `packages/react/src/a11y.axe.test.tsx`, `packages/react/llms.txt`, `packages/tokens/src/guidance.ts`
- Create: `apps/storybook/vr/select-loading.interaction.spec.ts`, `packages/docs/examples/select/loading.tsx`, `.changeset/d156-select-loading.md`
- Regenerated by `pnpm build`: `packages/react/docs/*.md`

- [ ] **Step 1: Stories.** Append (import `Field` from `../Field/Field.js` and `useState` from react):

```tsx
/** First load: nothing to choose yet, so the closed control says so. */
export const Loading: Story = {
  render: () => (
    <Select aria-label="Plan" loading defaultValue="">
      <option value="" disabled>Choose a plan</option>
    </Select>
  ),
};

/** A refetch: the last options are kept, and the value keeps showing. */
export const Refetching: Story = {
  render: () => (
    <Select aria-label="Plan" loading defaultValue="pro">
      <option value="">All plans</option>
      <option value="free">Free</option>
      <option value="pro">Pro</option>
    </Select>
  ),
};

export const LoadingInAField: Story = {
  render: () => (
    <Field label="Plan" description="Billed monthly" controlWidth={240}>
      <Select loading defaultValue="">
        <option value="" disabled>Choose a plan</option>
      </Select>
    </Field>
  ),
};

/** The saved plan is held, and submitted, while its option loads. The button
 * stands in for the request. */
function HeldValueDemo() {
  const [loading, setLoading] = useState(true);
  return (
    <form style={{ display: "flex", flexDirection: "column", gap: "var(--psi-space-12)", maxWidth: 320 }}>
      <Select name="plan" aria-label="Plan" loading={loading} defaultValue="pro">
        <option value="">Choose a plan</option>
        {!loading && (
          <>
            <option value="free">Free</option>
            <option value="pro">Pro</option>
          </>
        )}
      </Select>
      <button type="button" onClick={() => setLoading((now) => !now)}>Toggle loading</button>
    </form>
  );
}

export const LoadingWithAHeldValue: Story = { render: () => <HeldValueDemo /> };
```

- [ ] **Step 2: Browser spec** `apps/storybook/vr/select-loading.interaction.spec.ts`

```ts
import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** D156 — Select's loading option in a real browser: jsdom's select is not the
 * platform's. No screenshots, so it passes on macOS as well as CI. */

const story = (id: string) => `/iframe.html?id=components-select--${id}&globals=theme:light`;

const read = (page: Page) =>
  page.locator("select").evaluate((select: HTMLSelectElement) => ({
    shown: select.selectedOptions[0]?.text,
    value: select.value,
    submitted: select.form ? new FormData(select.form).get(select.name) : null,
  }));

test("an uncontrolled default is submitted while its option loads, then selected @interaction", async ({ page }) => {
  await page.goto(story("loading-with-a-held-value"), { waitUntil: "networkidle" });
  expect(await read(page)).toEqual({ shown: "Loading…", value: "pro", submitted: "pro" });
  await page.getByRole("button", { name: "Toggle loading" }).click();
  expect(await read(page)).toEqual({ shown: "Pro", value: "pro", submitted: "pro" });
});

test("a first load reads Loading… with an empty value, enabled, in the status colour @interaction", async ({ page }) => {
  await page.goto(story("loading"), { waitUntil: "networkidle" });
  const select = page.locator("select");
  expect(await read(page)).toMatchObject({ shown: "Loading…", value: "" });
  await expect(select).toBeEnabled();
  const [color, status] = await select.evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.color = "var(--psi-select-status-fg)";
    el.parentElement!.append(probe);
    const colors = [getComputedStyle(el).color, getComputedStyle(probe).color];
    probe.remove();
    return colors;
  });
  expect(color).toBe(status);
});

test("a refetch keeps the value, above a disabled Loading… row @interaction", async ({ page }) => {
  await page.goto(story("refetching"), { waitUntil: "networkidle" });
  expect(await read(page)).toMatchObject({ shown: "Pro", value: "pro" });
  const first = page.locator("option").first();
  await expect(first).toHaveText("Loading…");
  await expect(first).toBeDisabled();
});

test("the live region takes no room in a Field @interaction", async ({ page }) => {
  await page.goto(story("loading-in-a-field"), { waitUntil: "networkidle" });
  const heights = await page.locator("[data-psi-field]").evaluate((field) => {
    const before = field.getBoundingClientRect().height;
    field.querySelector("[data-psi-select-status]")!.remove();
    return [before, field.getBoundingClientRect().height];
  });
  expect(heights[0]).toBe(heights[1]);
});
```

Run after `pnpm build`: `pnpm exec playwright test -c apps/storybook/vr --grep @interaction select-loading`. Expected: 4 passed.

- [ ] **Step 3: Axe.** After the `["Select", …]` row in `a11y.axe.test.tsx`:

```tsx
  ["Select loading (D156)", <Field label="Plan" description="Billed monthly"><Select loading defaultValue=""><option value="" disabled>Choose a plan</option></Select></Field>],
```

- [ ] **Step 4: a11y-meta.** Append to the `Select` notes string:

` While loading (D156) the value reads loadingMessage, as a native option Psi adds; on a refetch that option is a disabled first row and the value stays. A polite, visually hidden live region says loadingMessage and loadedMessage only while the select has focus, and loadedMessage not at all in error or with nothing to choose; announce={false} removes it. No aria-busy: it would sit on the focused control, where assistive tech may hold back its content. aria-describedby is untouched. In a hand-written <label> around the Select, the region's text joins the name; use Field or <label for>. Translatable: loadingMessage, loadedMessage.`

- [ ] **Step 5: llms.txt.** In `packages/react/llms.txt`, before `## Combobox (D130, D134)`:

```md
## Select while its options load (D156)
- `<Select loading={isLoading} value onChange>`: pass `loading` as a boolean at all times, not only while true. While the value's option isn't there, the closed control reads `loadingMessage` ("Loading…", a string) and the form still submits the value, controlled or `defaultValue`; the real option is selected when it arrives, without `onChange`. Don't disable the Select while it loads: that drops focus and the value.
- A value among the options keeps showing on a refetch, so keep passing the last options. An empty value ("All", "Choose…") keeps showing while the list has an enabled option with a non-empty value, and reads "Loading…" while it has none.
- Failure: `loading={false}` and an `error` on the `Field`. Render an `<option>` for a saved value, or the select falls back to its placeholder and submits that.
- `loadedMessage` ("Options loaded") and `announce` (default true) drive a polite live region that speaks only while the select has focus. Test hook: `option[data-psi-select-loading]`.
```

- [ ] **Step 6: guidance.** In `packages/tokens/src/guidance.ts`, append to the rule starting `"Select for a short fixed list;`: ` While a Select's options load, pass loading, never disabled: it keeps focus and the value (D156).`

- [ ] **Step 7: Example** `packages/docs/examples/select/loading.tsx`: follow `basic.tsx`'s shape:

```tsx
import { Field, Select } from "@handamade/psi-react";

export default function Example() {
  return (
    <Field label="Plan" description="Billed monthly">
      <Select loading defaultValue="">
        <option value="" disabled>Choose a plan</option>
      </Select>
    </Field>
  );
}
```

- [ ] **Step 8: Changeset** `.changeset/d156-select-loading.md`

```md
---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

`Select` says when its options are loading (D156).

- `loading` shows "Loading…" in the closed control while the value's option isn't there yet, or while there is nothing to choose. The control stays enabled and focusable.
- The value is kept meanwhile, for `value` and `defaultValue`: a form submits it, and its option is selected when it arrives. Without `loading`, a `defaultValue` whose option arrives later is lost.
- On a refetch, keep passing the last options: the value, or an "All" with an empty value, keeps showing.
- `loadingMessage` and `loadedMessage` translate the two messages; a polite live region says them while the select has focus. `announce={false}` removes it.
- New token: `--psi-select-status-fg`.
```

- [ ] **Step 9: Gates** (in the background; they take minutes)

`pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`

- [ ] **Step 10: Commit** everything including the regenerated `packages/react/docs/*.md`: `docs(Select): stories, browser spec, docs and changeset for loading (D156)`
