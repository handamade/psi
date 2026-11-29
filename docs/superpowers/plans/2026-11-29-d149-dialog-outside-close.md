# D149 Dialog Outside Close Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `Dialog` handles Escape on keydown. A close it did not make is reported as `onClose("form" | "external")`, after which the dialog re-syncs to `open`. It gains a `description` wired to `aria-describedby`, and warns in development when it has no accessible name.

**Architecture:** All behaviour lives in `packages/react/src/Dialog/Dialog.tsx`. Native `submit` and `close` listeners are attached in one effect. A `resync` counter re-runs the open effect after an outside close. The test stand-in in `packages/react/vitest.setup.ts` is taught what browsers do and jsdom 29 does not: fire `close` on a later task, and close a dialog on a dialog-method submit.

**Tech Stack:** React 19, TypeScript, Vitest with jsdom 29 and Testing Library, CSS modules, the Psi token build.

Spec: `docs/superpowers/specs/2026-11-29-d149-dialog-outside-close-design.md`, including its amendments.

## Global Constraints

- `onClose` reason union: `"esc" | "backdrop" | "close-button" | "form" | "external"`, named `DialogCloseReason` and exported from `packages/react/src/index.ts`.
- The warning text, verbatim: `Dialog: no accessible name. Pass a title, or aria-label when the dialog has no visible heading.`
- New token: `"description-fg": "var(--psi-fg-secondary)"` in `packages/tokens/src/components/dialog.ts`.
- Description style: `font: var(--psi-text-14-20-regular)`; `color: var(--psi-dialog-description-fg)`; `margin: 0`. The heading wrapper: `display: grid; gap: var(--psi-space-4)`.
- A dialog without `description` renders exactly today's DOM, so no existing VR baseline changes.
- Existing `Dialog.test.tsx` and `DialogFocusReturn.test.tsx` cases pass **with no edits**. If one needs editing, stop and report it.
- No hardcoded colours in component CSS: bind `var(--psi-*)` (stylelint enforces this).
- Changeset: `"@handamade/psi-react": minor` and `"@handamade/psi-tokens": minor`. It must say that the widened `onClose` type breaks an exhaustive `switch`.
- Nothing in the repo names the private register, a request id or a consumer.
- Node 24 (`node -v`; otherwise `nvm use`). Never run `pnpm vr` locally.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Five gates from the repo root: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`.

## File map

| File | Responsibility |
| --- | --- |
| `packages/react/vitest.setup.ts` | `close()` fires `close` later and keeps `returnValue`; a document `submit` listener closes a dialog on a dialog-method submit |
| `packages/react/src/Dialog/Dialog.tsx` | keydown Escape; the outside-close listeners and re-sync; `description`; the name warning; `DialogCloseReason` |
| `packages/react/src/Dialog/DialogOutsideClose.test.tsx` (new) | Escape, outside close and re-sync tests |
| `packages/react/src/Dialog/Dialog.test.tsx` | description, `aria-describedby` merge and warning tests (appended) |
| `packages/react/src/Dialog/dialog.module.css` | `.heading`, `.description` |
| `packages/tokens/src/components/dialog.ts` | `description-fg` |
| `packages/react/src/index.ts` | export `DialogCloseReason` |
| `packages/react/src/a11y-meta.ts` | Dialog's Esc row and notes |
| `packages/docs/guides/focus.mdx` | one sentence on outside closes |
| `packages/react/src/Dialog/Dialog.stories.tsx` | `WithDescription` |
| `.changeset/d149-dialog-close.md` | the changeset |

---

### Task 1: the test stand-in behaves like a browser on close

**Files:**
- Modify: `packages/react/vitest.setup.ts` (the `close` stand-in; add a `submit` listener after it)

**Interfaces:**
- Produces, for Tasks 3–4:
  - `dialog.close(returnValue?)` removes `open`, sets `returnValue` when given, and dispatches a non-bubbling `close` event via `setTimeout(…, 0)`. It does nothing when already closed.
  - A click on a submit button in a `<form method="dialog">`, or on a submitter with `formMethod="dialog"`, inside an open dialog closes that dialog with the submitter's `value`, unless the submit was prevented.

- [ ] **Step 1: Replace the `close` stand-in**

In `packages/react/vitest.setup.ts`, replace:

```ts
if (!HTMLDialogElement.prototype.close) {
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
}
```

with:

```ts
// D149: as in browsers, close() fires `close` on a later task (never inside
// the call) and keeps the return value. jsdom 29 has no dialog methods at all.
if (!HTMLDialogElement.prototype.close) {
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement, returnValue?: string) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    if (returnValue !== undefined) this.returnValue = returnValue;
    setTimeout(() => this.dispatchEvent(new Event("close")), 0);
  };
}

// D149: a browser closes the nearest open <dialog> after an uncancelled
// dialog-method submit, with the submitter's value. jsdom fires `submit`
// (with `submitter`) but closes nothing. Registered on the document, so it
// runs after React's root listeners and sees a consumer's preventDefault().
document.addEventListener("submit", (event) => {
  if (event.defaultPrevented) return;
  const form = event.target as HTMLFormElement;
  const submitter = (event as SubmitEvent).submitter as HTMLButtonElement | null;
  const method = (submitter?.getAttribute("formmethod") ?? form.method ?? "").toLowerCase();
  if (method !== "dialog") return;
  event.preventDefault(); // jsdom would otherwise log "Form submission not implemented"
  const dialog = form.closest("dialog");
  if (dialog?.open) dialog.close(submitter?.value ?? "");
});
```

- [ ] **Step 2: Run the existing Dialog tests unchanged**

Run: `pnpm --dir packages/react vitest run src/Dialog`
Expected: PASS. Every existing case in `Dialog.test.tsx` and `DialogFocusReturn.test.tsx` passes, with no test file edited.

- [ ] **Step 3: Run the whole react suite**

Run: `pnpm --dir packages/react vitest run`
Expected: PASS. If any test outside `Dialog/` fails, read it before going on: a component that closes a `<dialog>` and asserts synchronously on something the new `close` event changes is a finding to report.

- [ ] **Step 4: Commit**

```bash
git add packages/react/vitest.setup.ts
git commit -m "test(react): the dialog stand-in fires close later and closes on a dialog-method submit, as browsers do (D149)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Escape is handled on keydown

**Files:**
- Create: `packages/react/src/Dialog/DialogOutsideClose.test.tsx`
- Modify: `packages/react/src/Dialog/Dialog.tsx`

**Interfaces:**
- Consumes: Task 1's stand-in (not used by these tests).
- Produces: `DialogCloseReason` (exported type), used by Task 3; `onKeyDown` is destructured from `DialogProps`.

- [ ] **Step 1: Write the failing tests**

Create `packages/react/src/Dialog/DialogOutsideClose.test.tsx`:

```tsx
// packages/react/src/Dialog/DialogOutsideClose.test.tsx
// D149: Escape is handled on keydown, so the browser never makes a close
// request of its own; a close Dialog did not make is reported and re-synced.
import type { KeyboardEvent } from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Dialog } from "./Dialog.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";

afterEach(() => vi.restoreAllMocks());

describe("Dialog: Escape on keydown (D149)", () => {
  it("reports esc once and prevents the keydown", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    const notPrevented = fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(notPrevented).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("esc");
  });

  it("prevents Escape and reports nothing when dismissible={false} without closeOnEscape", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T" dismissible={false}>Body</Dialog>);
    const notPrevented = fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(notPrevented).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closeOnEscape gives Escape back to a non-dismissible dialog", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T" dismissible={false} closeOnEscape>Body</Dialog>);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledWith("esc");
  });

  it("leaves alone an Escape that a control inside already prevented", () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <input aria-label="Inner" onKeyDown={(e) => e.key === "Escape" && e.preventDefault()} />
      </Dialog>,
    );
    fireEvent.keyDown(screen.getByLabelText("Inner"), { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves the Escape to an open Menu inside it", () => {
    const onDialogClose = vi.fn();
    const onMenuClose = vi.fn();
    render(
      <Dialog open onClose={onDialogClose} title="T">
        <Menu open onClose={onMenuClose} trigger={<button>Actions</button>} aria-label="Actions menu">
          <MenuItem onSelect={() => {}}>Edit</MenuItem>
        </Menu>
      </Dialog>,
    );
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(onMenuClose).toHaveBeenCalledWith("esc");
    expect(onDialogClose).not.toHaveBeenCalled();
  });

  it("runs the consumer's onKeyDown first and honours its preventDefault", () => {
    const onClose = vi.fn();
    const onKeyDown = vi.fn((e: KeyboardEvent) => e.preventDefault());
    render(<Dialog open onClose={onClose} title="T" onKeyDown={onKeyDown}>Body</Dialog>);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("ignores keys other than Escape", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    expect(fireEvent.keyDown(screen.getByRole("dialog"), { key: "Enter" })).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --dir packages/react vitest run src/Dialog/DialogOutsideClose.test.tsx`
Expected: FAIL. Escape keydown is not prevented and `onClose` is not called: today Dialog reacts only to `cancel`. The Menu case and the non-Escape case may already pass.

- [ ] **Step 3: Implement**

In `packages/react/src/Dialog/Dialog.tsx`:

1. Change the React type import to:

```ts
import type {
  DialogHTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent,
  ReactNode,
  Ref,
  RefObject,
  SyntheticEvent,
} from "react";
```

2. After the `DialogFocusReturnReason` type, add:

```ts
/** Why Dialog asks to close (D149 adds "form" and "external"): Escape, a
 * backdrop click, the close button, a `<form method="dialog">` submit inside
 * it, or any other close it did not make itself, such as code calling the
 * element's close(). */
export type DialogCloseReason = "esc" | "backdrop" | "close-button" | "form" | "external";
```

3. Change the `onClose` prop declaration to:

```ts
  /** Called on every dismissal attempt with its source; the consumer flips `open`.
   * `"form"` and `"external"` report a close Dialog did not make (D149): the
   * element is already closed, and if `open` stays true, Dialog reopens it.
   * After `"form"`, the submitter's value is on the ref's `returnValue`. */
  onClose: (reason: DialogCloseReason) => void;
```

4. Change the `closeOnEscape` JSDoc to:

```ts
  /** Whether Escape reports onClose("esc"), separately from the close button
   * and the backdrop (D101). Escape is handled on keydown and always
   * prevented, so the browser never closes the dialog on its own (D149); an
   * Escape a control inside already prevented, such as an open Menu's, is
   * left alone. A consequential confirmation is
   * `dismissible={false} closeOnEscape`: no close button, no backdrop
   * dismissal, and Escape cancels. @default dismissible */
```

5. In the destructured props of `Dialog`, add `onKeyDown,` after `closeLabel,`.

6. After `handleClick`, add:

```ts
  // D149: cancelling the Escape keydown stops the browser from making a close
  // request at all, so neither `cancel` nor its forced close can follow. A key
  // something inside already handled (an open Menu prevents it) is left alone.
  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDialogElement>) => {
    onKeyDown?.(e);
    if (e.key !== "Escape" || e.defaultPrevented) return;
    e.preventDefault();
    if (closeOnEscape ?? dismissible) onClose("esc");
  };
```

7. On the `<dialog>` element, add `onKeyDown={handleKeyDown}` after `onClick={handleClick}`.

8. In `packages/react/src/index.ts`, change line 37 to:

```ts
export type { DialogProps, DialogCloseReason, DialogFocusReturnReason } from "./Dialog/Dialog.js";
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --dir packages/react vitest run src/Dialog`
Expected: PASS, both the new file and the unedited existing files.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Dialog/Dialog.tsx packages/react/src/Dialog/DialogOutsideClose.test.tsx packages/react/src/index.ts
git commit -m "feat(react): Dialog handles Escape on keydown, so the browser never closes it on its own (D149)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: a close Dialog did not make is reported, then re-synced

**Files:**
- Modify: `packages/react/src/Dialog/DialogOutsideClose.test.tsx` (append a `describe`)
- Modify: `packages/react/src/Dialog/Dialog.tsx`

**Interfaces:**
- Consumes: Task 1's stand-in; `DialogCloseReason` from Task 2; `useLatestRef(value): RefObject<T>` from `../internal/focus/focusReturn.js` (already imported).
- Produces: nothing new for later tasks.

- [ ] **Step 1: Write the failing tests**

First, replace the import block at the top of `packages/react/src/Dialog/DialogOutsideClose.test.tsx` (everything above `afterEach`) with:

```tsx
import { createRef, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dialog } from "./Dialog.js";
import type { DialogCloseReason } from "./Dialog.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
```

Then add, after `afterEach(() => vi.restoreAllMocks());`:

```tsx
/** Lets the stand-in's setTimeout(…, 0) `close` event, and Dialog's own timer, run. */
const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
```

Then append to the end of the file:

```tsx
function Controlled({
  onClose,
  ignore = false,
  children,
}: {
  onClose: (reason: DialogCloseReason) => void;
  ignore?: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const ref = useRef<HTMLDialogElement>(null);
  const focusMe = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      ref={ref}
      open={open}
      title="T"
      initialFocus={focusMe}
      onClose={(reason) => {
        onClose(reason);
        if (!ignore) setOpen(false);
      }}
    >
      <button ref={focusMe}>Focus me</button>
      {children}
    </Dialog>
  );
}

const dialogEl = () => document.querySelector("dialog")!;

describe("Dialog: a close it did not make (D149)", () => {
  it("reports a <form method=dialog> submit as form, with returnValue on the ref", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const ref = createRef<HTMLDialogElement>();
    render(
      <Dialog ref={ref} open onClose={onClose} title="T">
        <form method="dialog">
          <button value="confirm">Confirm</button>
        </form>
      </Dialog>,
    );
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await nextTask();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("form");
    expect(ref.current!.returnValue).toBe("confirm");
  });

  it("reports a formMethod=dialog submitter in a post form as form", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <form method="post">
          <button formMethod="dialog" value="later">Later</button>
        </form>
      </Dialog>,
    );
    await user.click(screen.getByRole("button", { name: "Later" }));
    await nextTask();
    expect(onClose).toHaveBeenCalledWith("form");
  });

  it("does not count a cancelled dialog-method submit, so a later close() is external", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const ref = createRef<HTMLDialogElement>();
    render(
      <Dialog ref={ref} open onClose={onClose} title="T">
        <form method="dialog" onSubmit={(e) => e.preventDefault()}>
          <button>Stay</button>
        </form>
      </Dialog>,
    );
    await user.click(screen.getByRole("button", { name: "Stay" }));
    await nextTask();
    expect(onClose).not.toHaveBeenCalled();
    act(() => ref.current!.close());
    await nextTask();
    expect(onClose).toHaveBeenCalledWith("external");
  });

  it("reports code calling close() as external", async () => {
    const onClose = vi.fn();
    const ref = createRef<HTMLDialogElement>();
    render(<Dialog ref={ref} open onClose={onClose} title="T">Body</Dialog>);
    act(() => ref.current!.close());
    await nextTask();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("external");
  });

  it("reopens, with initialFocus, when the consumer keeps open={true}", async () => {
    const onClose = vi.fn();
    render(<Controlled onClose={onClose} ignore />);
    act(() => dialogEl().close());
    await nextTask();
    await waitFor(() => expect(dialogEl().open).toBe(true));
    expect(onClose).toHaveBeenCalledWith("external");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Focus me" }));
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("stays closed, and unlocks the page, when the consumer flips open", async () => {
    const onClose = vi.fn();
    render(<Controlled onClose={onClose} />);
    act(() => dialogEl().close());
    await nextTask();
    await nextTask();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialogEl().open).toBe(false);
    expect(document.body.style.overflow).toBe("");
  });

  it("stays quiet on its own controlled close", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<Dialog open onClose={onClose} title="T">Body</Dialog>);
    rerender(<Dialog open={false} onClose={onClose} title="T">Body</Dialog>);
    await nextTask();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays quiet when removed while open (D136)", async () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <div>
        <Dialog open onClose={onClose} title="T">Body</Dialog>
      </div>,
    );
    rerender(<div />);
    await nextTask();
    expect(onClose).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --dir packages/react vitest run src/Dialog/DialogOutsideClose.test.tsx`
Expected: the new `describe` FAILS, because `onClose` is never called for an outside close and the dialog never reopens. Its two "stays quiet" cases may already pass. Task 2's cases still pass.

- [ ] **Step 3: Implement**

In `packages/react/src/Dialog/Dialog.tsx`:

1. Change the first import line to:

```ts
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
```

2. After `const onFocusReturnRef = useLatestRef(onFocusReturn);`, add:

```ts
  const openRef = useLatestRef(open);
  const onCloseRef = useLatestRef(onClose);
  // D149: bumped after a close Dialog did not make, so the open effect runs
  // again and reopens the element when `open` is still true.
  const [resync, setResync] = useState(0);
```

3. Change the open effect's dependency array from `[open]` to `[open, resync]`. Replace its trailing comment with:

```ts
    // Keyed on `open` and on `resync` (D149), never on initialFocus: it is a
    // ref, read once per open, so a new ref object on a re-render never
    // refocuses an open dialog. A re-sync after an outside close is an open.
  }, [open, resync]);
```

4. After the D136 `useLayoutEffect` block, add:

```ts
  // D149: a close Dialog did not make — a <form method="dialog"> submit, code
  // calling close(), or a close request it could not intercept — is reported
  // through onClose("form" | "external"), and then `open` wins: if it is still
  // true, the open effect reopens the element. Psi's own closes need no flag:
  // Psi calls close() only once `open` is false, or while unmounting (D136),
  // when this listener is gone; and `close` fires on a later task anyway.
  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    let formClose = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onSubmit = (event: Event) => {
      const form = event.target as HTMLFormElement;
      const submitter = (event as SubmitEvent).submitter;
      const method = (submitter?.getAttribute("formmethod") ?? form.method ?? "").toLowerCase();
      if (method !== "dialog") return;
      formClose = true;
      // A consumer's handler can still cancel this submit, and React's
      // handlers run after this listener. A microtask would run before the
      // browser closes the dialog, so a later task checks: a real
      // dialog-method submit has closed the element by then.
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (el.open) formClose = false;
      }, 0);
    };

    const onNativeClose = () => {
      const reason: DialogCloseReason = formClose ? "form" : "external";
      formClose = false;
      if (!openRef.current) return; // Psi's own close: `open` is already false
      onCloseRef.current(reason);
      setResync((n) => n + 1);
    };

    el.addEventListener("submit", onSubmit);
    el.addEventListener("close", onNativeClose);
    return () => {
      clearTimeout(timer);
      el.removeEventListener("submit", onSubmit);
      el.removeEventListener("close", onNativeClose);
    };
  }, []);
```

5. Change the `onFocusReturn` JSDoc's last sentence, `See the Focus guide.`, to: `A close Dialog did not make (onClose "form" or "external") is not reported here, because it gives no warning to check focus beforehand (D149). See the Focus guide.`

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --dir packages/react vitest run src/Dialog`
Expected: PASS, all three files, with the existing two unedited.

Run: `pnpm --dir packages/react exec tsc --noEmit -p .`
Expected: no errors. If the package has no `tsconfig.json` at that path, use the command `pnpm build` runs for react's types instead.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Dialog/Dialog.tsx packages/react/src/Dialog/DialogOutsideClose.test.tsx
git commit -m "feat(react): Dialog reports a close it did not make as onClose(\"form\" | \"external\"), then re-syncs to open (D149)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: `description`, the merged `aria-describedby`, and the name warning

**Files:**
- Modify: `packages/react/src/Dialog/Dialog.test.tsx` (append a `describe` at the end of the file)
- Modify: `packages/react/src/Dialog/Dialog.tsx`
- Modify: `packages/react/src/Dialog/dialog.module.css` (after `.title`)
- Modify: `packages/tokens/src/components/dialog.ts` (after `"title-fg"`)

**Interfaces:**
- Produces: the `description?: ReactNode` prop, documented in Task 5.

- [ ] **Step 1: Write the failing tests**

Append to `packages/react/src/Dialog/Dialog.test.tsx`. Keep the existing imports, and add `afterEach` to the `vitest` import if it is not there:

```tsx
describe("Dialog: description and name (D149)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("wires description to aria-describedby, under the title", () => {
    render(
      <Dialog open onClose={() => {}} title="Delete account?" description="This cannot be undone.">
        Body
      </Dialog>,
    );
    const dialog = screen.getByRole("dialog");
    const text = screen.getByText("This cannot be undone.");
    expect(text.tagName).toBe("P");
    expect(dialog).toHaveAttribute("aria-describedby", text.id);
    expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
    // Under the title: the heading and the description share a wrapper.
    expect(text.parentElement).toBe(screen.getByRole("heading", { name: "Delete account?" }).parentElement);
  });

  it("keeps a consumer's aria-describedby after its own id", () => {
    render(
      <>
        <p id="extra">Extra context.</p>
        <Dialog open onClose={() => {}} title="T" description="Own text." aria-describedby="extra">
          Body
        </Dialog>
      </>,
    );
    const own = screen.getByText("Own text.");
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-describedby", `${own.id} extra`);
  });

  it("passes a consumer's aria-describedby alone when there is no description", () => {
    render(
      <Dialog open onClose={() => {}} title="T" aria-describedby="extra">
        Body
      </Dialog>,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-describedby", "extra");
  });

  it("sets no aria-describedby and no wrapper without either", () => {
    render(<Dialog open onClose={() => {}} title="T">Body</Dialog>);
    const dialog = screen.getByRole("dialog");
    expect(dialog).not.toHaveAttribute("aria-describedby");
    // Today's DOM: the h2 sits directly in the header.
    expect(screen.getByRole("heading", { name: "T" }).parentElement!.className).toContain("header");
  });

  it("warns once in development when the dialog has no name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<Dialog open onClose={() => {}}>Body</Dialog>);
    rerender(<Dialog open onClose={() => {}}>Body again</Dialog>);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "Dialog: no accessible name. Pass a title, or aria-label when the dialog has no visible heading.",
    );
  });

  it.each([
    ["a title", { title: "T" }],
    ["aria-label", { "aria-label": "Quick action" }],
    ["aria-labelledby", { "aria-labelledby": "elsewhere" }],
  ])("does not warn with %s", (_name, props) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Dialog open onClose={() => {}} {...props}>
        Body
      </Dialog>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it("does not warn in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Dialog open onClose={() => {}}>Body</Dialog>);
    expect(warn).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --dir packages/react vitest run src/Dialog/Dialog.test.tsx`
Expected: the new `describe` FAILS (no `description` prop, no warning). The "passes a consumer's aria-describedby alone" case may already pass. The existing cases pass.

- [ ] **Step 3: Implement the token**

In `packages/tokens/src/components/dialog.ts`, after the `"title-fg": "var(--psi-fg-primary)",` line, add:

```ts
  // D149 — the description under the title, in the secondary text colour.
  "description-fg": "var(--psi-fg-secondary)",
```

- [ ] **Step 4: Implement the styles**

In `packages/react/src/Dialog/dialog.module.css`, directly after the `.title { … }` rule, add:

```css
/* D149: rendered only when `description` is set, so a dialog without one
   keeps its DOM and its VR baselines. */
.heading {
  display: grid;
  gap: var(--psi-space-4);
}

.description {
  margin: 0;
  font: var(--psi-text-14-20-regular);
  color: var(--psi-dialog-description-fg);
}
```

- [ ] **Step 5: Implement the component**

In `packages/react/src/Dialog/Dialog.tsx`:

1. In `DialogProps`, after `title?: ReactNode;` and its comment, add:

```ts
  /** Supporting text under the title, wired to aria-describedby (D149). An
   * `aria-describedby` you pass is kept after it, never replaced. */
  description?: ReactNode;
```

2. Change the `title` JSDoc to: `/** Heading; renders an <h2> wired to aria-labelledby. Without it, pass aria-label; a dialog with neither warns in development (D149). */`

3. In the destructured props, add `description,` after `title,`, and `"aria-describedby": ariaDescribedBy,` after `onKeyDown,`.

4. After `const titleId = useId();`, add `const descriptionId = useId();`.

5. Before `const handleCancel`, add:

```ts
  // D149: a dialog with no name is announced as just "dialog".
  const hasName = title != null || rest["aria-label"] != null || rest["aria-labelledby"] != null;
  useEffect(() => {
    if (hasName || process.env.NODE_ENV === "production") return;
    console.warn("Dialog: no accessible name. Pass a title, or aria-label when the dialog has no visible heading.");
    // Once per mount: the name is a static property of the dialog.
  }, []);

  // D149: the description's id first, then any the consumer passes. Taken
  // out of the rest props, which are spread after this and would replace it.
  const describedBy = [description != null ? descriptionId : null, ariaDescribedBy].filter(Boolean).join(" ") || undefined;
```

6. On the `<dialog>` element, add `aria-describedby={describedBy}` after `aria-labelledby={…}`.

7. Replace the header block:

```tsx
        {(title != null || dismissible) && (
          <div className={styles.header}>
            {title != null && (
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
            )}
```

with:

```tsx
        {(title != null || description != null || dismissible) && (
          <div className={styles.header}>
            {description != null ? (
              <div className={styles.heading}>
                {heading}
                <p id={descriptionId} className={styles.description}>
                  {description}
                </p>
              </div>
            ) : (
              heading
            )}
```

and, just before `return (`, add:

```tsx
  const heading =
    title != null ? (
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
    ) : null;
```

The `{dismissible && …}` close-button part of the header and everything after it stay as they are.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `pnpm --dir packages/react vitest run src/Dialog`
Expected: PASS, all three files.

Run: `pnpm build`
Expected: the token build passes its contrast gate, and `--psi-dialog-description-fg` appears in `packages/tokens/dist/components.css`: `grep -c "dialog-description-fg" packages/tokens/dist/components.css` prints at least 1.

- [ ] **Step 7: Commit**

```bash
git add packages/react/src/Dialog/Dialog.tsx packages/react/src/Dialog/Dialog.test.tsx packages/react/src/Dialog/dialog.module.css packages/tokens/src/components/dialog.ts
git commit -m "feat(react): Dialog takes a description wired to aria-describedby, and warns when it has no name (D149)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: docs, story, changeset

**Files:**
- Modify: `packages/react/src/a11y-meta.ts` (the `Dialog` block)
- Modify: `packages/docs/guides/focus.mdx` (after the "Dialog reports after the fact" paragraph)
- Modify: `packages/react/src/Dialog/Dialog.stories.tsx` (after `NoTitle`)
- Create: `.changeset/d149-dialog-close.md`

- [ ] **Step 1: a11y-meta**

In `packages/react/src/a11y-meta.ts`, in the `Dialog` block, replace the Esc row with:

```ts
      { keys: "Esc", behavior: "Handled on keydown and always prevented, so the browser never closes the dialog itself (D149). Dismisses via onClose('esc') when closeOnEscape (default: dismissible). An Escape a control inside already prevented, such as an open Menu's, is left to it." },
```

and append this text to the end of the `notes` string, inside its closing quote, after `(D147).`:

```
 A close Dialog did not make is reported through onClose: "form" after a <form method="dialog"> submit inside it (the submitter's value is on the element's returnValue), "external" for any other, such as code calling close(). If open stays true, Dialog reopens, so open is the only source of truth (D149). description renders supporting text under the title and wires it to aria-describedby, keeping any aria-describedby passed in. A dialog with no title, aria-label or aria-labelledby warns in development.
```

- [ ] **Step 2: The Focus guide**

In `packages/docs/guides/focus.mdx`, add this paragraph directly after the paragraph that begins `**\`Dialog\` reports after the fact.**`:

```mdx
A close `Dialog` did not make, such as a `<form method="dialog">` submit or code calling the element's `close()`, comes through `onClose` as `"form"` or `"external"`, not through `onFocusReturn`. It gives no warning, so `Dialog` cannot check beforehand whether focus was inside. The browser still returns focus to the opener.
```

- [ ] **Step 3: The story**

In `packages/react/src/Dialog/Dialog.stories.tsx`, after the `NoTitle` story, add:

```tsx
export const WithDescription: Story = {
  render: () => (
    <Dialog
      open
      onClose={() => {}}
      title="Archive project?"
      description="Archived projects are read-only. You can restore one at any time."
      width={400}
      footer={
        <>
          <Button variant="neutral" size={40}>Cancel</Button>
          <Button variant="accent" size={40}>Archive</Button>
        </>
      }
    >
      Members keep access to the files.
    </Dialog>
  ),
};
```

- [ ] **Step 4: The changeset**

Create `.changeset/d149-dialog-close.md`:

```markdown
---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

D149: `Dialog` now notices when something else closes it. A `<form method="dialog">` submit inside it calls `onClose("form")`, with the submitter's value on the element's `returnValue`. Any other close it did not make, such as your code calling the element's `close()`, calls `onClose("external")`. If you leave `open` true, the dialog reopens, so `open` stays the only source of truth. Before, the dialog closed silently, `open` stayed true and the page stayed scroll-locked. Escape is now handled on keydown and always prevented, so a second Escape no longer closes a dialog that has `closeOnEscape` off. An Escape an open `Menu` inside the dialog handles is left to the menu. New: a `description` prop renders supporting text under the title and wires it to `aria-describedby`, keeping any `aria-describedby` you pass. A dialog with no `title`, `aria-label` or `aria-labelledby` warns in development. New type `DialogCloseReason`, and the token `--psi-dialog-description-fg`. **Breaking:** `onClose`'s reason gains `"form"` and `"external"`, so an exhaustive `switch` on it needs two more cases.
```

- [ ] **Step 5: Build, check the generated docs, run the tests**

Run: `pnpm build && node tools/check-docs-drift.mjs`
Expected: both pass. `packages/react/docs/Dialog.md` is regenerated: `grep -n "description\|external" packages/react/docs/Dialog.md` shows the new prop and the reasons.

Run: `pnpm test`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/react/src/a11y-meta.ts packages/docs/guides/focus.mdx packages/react/src/Dialog/Dialog.stories.tsx .changeset/d149-dialog-close.md
git add -A packages/react/docs
git commit -m "docs: Dialog's outside close, Escape on keydown and description, in the docs, a story and the changeset (D149)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

If `packages/react/docs` is generated and git-ignored, `git add -A packages/react/docs` adds nothing, and that is fine.

---

### Task 6: gates, PR, auto-merge

- [ ] **Step 1: Re-check the decision number**

```bash
git fetch origin
git grep -nE '^### D149\b' origin/main -- docs/superpowers/specs
gh pr list --state open --json number,title,headRefName
```

Expected: no `### D149` on `origin/main`, and no open PR claiming D149. If either shows up, stop and report.

- [ ] **Step 2: Mark the spec implemented**

In `docs/superpowers/specs/2026-11-29-d149-dialog-outside-close-design.md`, replace `Status: **Designed**, on branch \`d149-dialog-close\`.` with `Status: **Implemented** on branch \`d149-dialog-close\`.` Also update CLAUDE.md's `(decision log **D1–D148** in the specs)` to `D1–D149`. Commit both:

```bash
git add docs/superpowers/specs/2026-11-29-d149-dialog-outside-close-design.md CLAUDE.md
git commit -m "docs: D149 implemented; the decision range is D1–D149

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 3: Rebase and run the five gates**

```bash
node -v   # v24.x, otherwise: nvm use
git rebase origin/main
pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
pnpm release:status
```

Expected: all pass. `release:status` lists `d149-dialog-close.md` (minor) with the other pending changesets.

- [ ] **Step 4: Push, open the PR, arm auto-merge**

```bash
git push -u origin HEAD:d149-dialog-close
gh pr create --base main --head d149-dialog-close \
  --title "Dialog reports a close it did not make, keeps Escape to itself, and gains a description (D149)" \
  --body "$(cat <<'EOF'
D149, part of the 0.40.0 milestone.

- **Escape on keydown.** Always prevented, so the browser never closes the dialog on its own; a second Escape with `closeOnEscape` off no longer leaks. An Escape an inner control already prevented (an open `Menu`) is left alone.
- **Outside close.** A `<form method="dialog">` submit reports `onClose("form")`; any other close Dialog did not make reports `onClose("external")`. If `open` stays true, Dialog reopens. New type `DialogCloseReason`. Breaking for an exhaustive `switch` on the reason.
- **`description`** under the title, wired to `aria-describedby`, merged with a consumer's own. New token `--psi-dialog-description-fg`.
- **Development warning** for a dialog with no accessible name.
- The test stand-in fires `close` on a later task and closes a dialog on a dialog-method submit, as browsers do; existing Dialog tests pass unedited.

VR: one new story, `WithDescription`; no existing baseline should change. If CI's `vr` fails only on the new story's missing baseline, commit CI's render from the `vr-baselines` artifact as its baseline.

Spec: `docs/superpowers/specs/2026-11-29-d149-dialog-outside-close-design.md`. Plan: `docs/superpowers/plans/2026-11-29-d149-dialog-outside-close.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
gh pr merge <n> --auto --squash
gh pr view <n> --json autoMergeRequest
```

Expected: `autoMergeRequest.mergeMethod` is `SQUASH`. If it reads `null`, run:

```bash
gh api graphql -f query='mutation($id: ID!) { enablePullRequestAutoMerge(input: {pullRequestId: $id, mergeMethod: SQUASH}) { clientMutationId } }' -f id="$(gh pr view <n> --json id -q .id)"
```

and read it back again.

- [ ] **Step 5: Handle VR**

If CI's `vr` job fails, download the `vr-baselines` artifact. Commit **only** the `WithDescription` story's `*-actual.png` as its new baseline, at the path the job reports. If any other story's pixels differ, stop and report it: no existing story should change. Never commit a `*-darwin.png`.
