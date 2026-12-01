# D152 Dialog hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the seven `Dialog` edge cases in the D152 spec (`docs/superpowers/specs/2026-12-01-d152-dialog-hardening-design.md`).

**Architecture:** `Dialog.tsx` keeps its effects but moves three concerns into small modules: a counted scroll lock (`internal/scrollLock.ts`), the open-modal stack (`Dialog/modalStack.ts`), and the focus rescue (`Dialog/useFocusRescue.ts`), plus a one-function popover check (`Dialog/escape.ts`). Every task appends one `describe` block to a new test file, `Dialog/DialogHardening.test.tsx`.

**Tech Stack:** React 19.2 (`Activity`, `use`, `Suspense`), TypeScript, Vitest + jsdom + Testing Library, Playwright (real-browser interaction specs).

## Global Constraints

- Node 24: run `node -v` first; if it is not 24, run `nvm use` in the shell.
- Work only in the worktree `/Users/dmytrokurkin/Projects/dku/ds/.claude/worktrees/d152-dialog-hardening`, branch `d152-dialog-hardening`. Never switch branches, stash or reset.
- Unit tests: `pnpm exec vitest run packages/react/src/<path>` from the worktree root.
- Existing `Dialog.test.tsx`, `DialogFocusReturn.test.tsx` and `DialogOutsideClose.test.tsx` must pass with **no edits**. If one fails, stop and report it; do not adjust it.
- Never hardcode colors; no CSS or token changes are planned.
- Comments cite the decision: `// D152: …`.
- Do not run `pnpm vr`.
- Nothing in code, commits or docs names a private register, its ids, or a consumer.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- The `Changed in 0.41.0` sentence is exactly: `Changed in 0.41.0: a consumer's onClick and onCancel run before Dialog's own handlers instead of replacing them, so backdrop dismissal and the cancel event keep working. To stop either, call event.preventDefault() in your handler.`

---

### Task 1: Counted scroll lock (spec part 5)

**Files:**
- Create: `packages/react/src/internal/scrollLock.ts`
- Create: `packages/react/src/internal/scrollLock.test.ts`
- Create: `packages/react/src/Dialog/DialogHardening.test.tsx`
- Modify: `packages/react/src/Dialog/Dialog.tsx` (the `document.body.style.overflow` effect, ~lines 299–306)

**Interfaces:**
- Produces: `lockScroll(doc: Document): () => void` from `../internal/scrollLock.js`.

- [ ] **Step 1: Write the failing unit tests**

`packages/react/src/internal/scrollLock.test.ts`:

```ts
import { afterEach, describe, it, expect } from "vitest";
import { lockScroll } from "./scrollLock.js";

afterEach(() => {
  document.body.style.overflow = "";
});

describe("lockScroll (D152)", () => {
  it("locks, and the release restores what was there", () => {
    document.body.style.overflow = "auto";
    const release = lockScroll(document);
    expect(document.body.style.overflow).toBe("hidden");
    release();
    expect(document.body.style.overflow).toBe("auto");
  });

  it("restores only when the last lock is released, in any order", () => {
    const outer = lockScroll(document);
    const inner = lockScroll(document);
    outer();
    expect(document.body.style.overflow).toBe("hidden");
    inner();
    expect(document.body.style.overflow).toBe("");
  });

  it("a release called twice counts once", () => {
    const a = lockScroll(document);
    const b = lockScroll(document);
    a();
    a();
    expect(document.body.style.overflow).toBe("hidden");
    b();
    expect(document.body.style.overflow).toBe("");
  });
});
```

`packages/react/src/Dialog/DialogHardening.test.tsx` (the file header plus the first block; later tasks append blocks and extend the imports):

```tsx
// packages/react/src/Dialog/DialogHardening.test.tsx
// D152: Dialog edge cases found by D149's reviews.
import { afterEach, describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { Dialog } from "./Dialog.js";

afterEach(() => vi.restoreAllMocks());

const noop = () => {};

describe("Dialog: one counted scroll lock (D152)", () => {
  it("nested dialogs removed in one commit restore the page's scroll", () => {
    const { rerender } = render(
      <Dialog open onClose={noop} title="Outer">
        <Dialog open onClose={noop} title="Inner">
          Body
        </Dialog>
      </Dialog>,
    );
    expect(document.body.style.overflow).toBe("hidden");
    rerender(<></>);
    expect(document.body.style.overflow).toBe("");
  });

  it("one dialog closing keeps the lock while another is open", () => {
    const { rerender } = render(
      <>
        <Dialog open onClose={noop} title="A">a</Dialog>
        <Dialog open onClose={noop} title="B">b</Dialog>
      </>,
    );
    rerender(
      <>
        <Dialog open={false} onClose={noop} title="A">a</Dialog>
        <Dialog open onClose={noop} title="B">b</Dialog>
      </>,
    );
    expect(document.body.style.overflow).toBe("hidden");
  });
});
```


- [ ] **Step 2: Run, expect failures**

Run: `pnpm exec vitest run packages/react/src/internal/scrollLock.test.ts packages/react/src/Dialog/DialogHardening.test.tsx`
Expected: scrollLock fails on the missing module; the nested-dialog test fails with `expected 'hidden' to be ''`.

- [ ] **Step 3: Implement `scrollLock.ts`**

```ts
// packages/react/src/internal/scrollLock.ts

interface LockState {
  count: number;
  saved: string;
}

const locks = new WeakMap<Document, LockState>();

/** D152: lock the page's scroll; returns the release. Counted per document:
 * the first lock saves body.style.overflow, the last release restores it,
 * in whatever order the releases come. A release called twice counts once. */
export function lockScroll(doc: Document): () => void {
  let state = locks.get(doc);
  if (!state) {
    state = { count: 0, saved: "" };
    locks.set(doc, state);
  }
  if (state.count === 0) {
    state.saved = doc.body.style.overflow;
    doc.body.style.overflow = "hidden";
  }
  state.count += 1;
  const held = state;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    held.count -= 1;
    if (held.count === 0) doc.body.style.overflow = held.saved;
  };
}
```

- [ ] **Step 4: Use it in Dialog**

In `Dialog.tsx`, add the import `import { lockScroll } from "../internal/scrollLock.js";` and replace the overflow effect:

```tsx
  // D152: one counted lock for every Dialog, so nested dialogs removed in one
  // commit restore the page in any order. A layout effect, so a Suspense
  // re-suspend, which runs layout cleanups only, releases it too.
  useLayoutEffect(() => {
    if (!open) return;
    return lockScroll(innerRef.current?.ownerDocument ?? document);
  }, [open]);
```

- [ ] **Step 5: Run the new and existing Dialog tests**

Run: `pnpm exec vitest run packages/react/src/internal/scrollLock.test.ts packages/react/src/Dialog`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/react/src/internal/scrollLock.ts packages/react/src/internal/scrollLock.test.ts packages/react/src/Dialog/Dialog.tsx packages/react/src/Dialog/DialogHardening.test.tsx
git commit -m "fix(Dialog): one counted scroll lock, so nested dialogs removed together unlock the page (D152)"
```

---

### Task 2: The open-modal stack follows Psi's showModal() and close() (spec part 3)

**Files:**
- Create: `packages/react/src/Dialog/modalStack.ts`
- Modify: `packages/react/src/Dialog/Dialog.tsx` (`openModals`, `closeAndReport`, the open effect, the close listener, the document-keydown effect)
- Test: `packages/react/src/Dialog/DialogHardening.test.tsx`

**Interfaces:**
- Produces, from `./modalStack.js`:
  - `showModalTracked(el: HTMLDialogElement): void`
  - `closeTracked(el: HTMLDialogElement): void`
  - `forgetModal(el: HTMLDialogElement): void`
  - `topmostOpenModal(): HTMLDialogElement | null`

- [ ] **Step 1: Write the failing test** (append to `DialogHardening.test.tsx`; add `createRef` from `react`, and `act` and `fireEvent` from Testing Library, to the imports, and this helper under the imports:

```tsx
/** Lets the stand-in's setTimeout(…, 0) `close` event run. */
const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
```
)

```tsx
describe("Dialog: the body-Escape goes to the topmost dialog still open (D152)", () => {
  it("a top dialog closed from outside does not block the one below", async () => {
    const lower = vi.fn();
    const upper = vi.fn();
    const upperRef = createRef<HTMLDialogElement>();
    render(
      <>
        <Dialog open onClose={lower} title="Lower">a</Dialog>
        <Dialog ref={upperRef} open onClose={upper} title="Upper">b</Dialog>
      </>,
    );
    act(() => upperRef.current!.close());
    // Before its `close` event: the closed dialog is still last in the old stack.
    const notPrevented = fireEvent.keyDown(document.body, { key: "Escape" });
    expect(notPrevented).toBe(false);
    expect(lower).toHaveBeenCalledWith("esc");
    await nextTask();
    expect(upper).toHaveBeenCalledWith("external");
  });
});
```

- [ ] **Step 2: Run, expect failure**

Run: `pnpm exec vitest run packages/react/src/Dialog/DialogHardening.test.tsx`
Expected: FAIL, `notPrevented` is `true` and `lower` was not called.

- [ ] **Step 3: Create `modalStack.ts`**

```ts
// packages/react/src/Dialog/modalStack.ts

/** D149, D152: the open Psi modals, in the order Psi called showModal() on
 * them, so the last open one is on top. Kept by the calls themselves, so it
 * never waits for an effect to re-run. */
const openModals: HTMLDialogElement[] = [];

export function forgetModal(el: HTMLDialogElement): void {
  const i = openModals.indexOf(el);
  if (i !== -1) openModals.splice(i, 1);
}

/** showModal(), and put the element on top of the stack. */
export function showModalTracked(el: HTMLDialogElement): void {
  el.showModal();
  forgetModal(el);
  openModals.push(el);
}

/** Take the element off the stack, then close() it. */
export function closeTracked(el: HTMLDialogElement): void {
  forgetModal(el);
  el.close();
}

/** The topmost Psi modal that is still open. One closed from outside whose
 * `close` event has not arrived yet is skipped, so it blocks nobody. */
export function topmostOpenModal(): HTMLDialogElement | null {
  for (let i = openModals.length - 1; i >= 0; i -= 1) {
    if (openModals[i].open) return openModals[i];
  }
  return null;
}
```

- [ ] **Step 4: Wire it into Dialog**

1. Delete the module-level `const openModals: HTMLDialogElement[] = [];` and its comment. Import `{ closeTracked, forgetModal, showModalTracked, topmostOpenModal } from "./modalStack.js"`.
2. In `closeAndReport`, replace `el.close();` with `closeTracked(el);`.
3. In the open effect, replace `el.showModal();` with `showModalTracked(el);`.
4. In `onNativeClose`, make the first line `if (!el.open) forgetModal(el);` — a stale `close` event that arrives after a reopen (StrictMode, a quick toggle) must not drop the live modal.
5. Replace the document-keydown effect with:

```tsx
  // D149: an Escape pressed while focus is nowhere (on <body>) never reaches
  // the dialog's onKeyDown, and the browser would make its own close request.
  // A document listener catches that one case, for the topmost Psi modal that
  // is still open (D152: closed ones are skipped, see modalStack.ts).
  useEffect(() => {
    const el = innerRef.current;
    if (!el || !open || !el.open) return;
    const doc = el.ownerDocument;

    const onDocKeyDown = (e: KeyboardEvent) => {
      if (e.target !== doc.body && e.target !== doc.documentElement) return;
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
      if (topmostOpenModal() !== el) return;
      e.preventDefault();
      if (escapeClosesRef.current) onCloseRef.current("esc");
    };

    doc.addEventListener("keydown", onDocKeyDown);
    return () => doc.removeEventListener("keydown", onDocKeyDown);
  }, [open, resync]);
```

- [ ] **Step 5: Run all Dialog tests**

Run: `pnpm exec vitest run packages/react/src/Dialog`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/react/src/Dialog
git commit -m "fix(Dialog): the open-modal stack follows showModal() and close(), so a closed top dialog blocks no Escape (D152)"
```

---

### Task 3: The close and submit listeners live as long as the element (spec part 2)

**Files:**
- Modify: `packages/react/src/Dialog/Dialog.tsx` (the `close`/`submit` listener effect)
- Test: `packages/react/src/Dialog/DialogHardening.test.tsx`

**Interfaces:**
- Consumes: `forgetModal` from Task 2 (already called first in `onNativeClose`, guarded as `if (!el.open) forgetModal(el);`).

- [ ] **Step 1: Write the failing test** (append; add `Activity` from `react` to the imports)

```tsx
describe("Dialog: Activity keeps the own-close count right (D152)", () => {
  it("after hide and show, a genuine outside close is still reported", async () => {
    const onClose = vi.fn();
    const ref = createRef<HTMLDialogElement>();
    const ui = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <Dialog ref={ref} open onClose={onClose} title="T">Body</Dialog>
      </Activity>
    );
    const { rerender } = render(ui("visible"));
    rerender(ui("hidden"));
    await nextTask();
    rerender(ui("visible"));
    await nextTask();
    const el = document.querySelector("dialog")!;
    expect(el.open).toBe(true);
    act(() => el.close());
    await nextTask();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("external");
  });
});
```

- [ ] **Step 2: Run, expect failure**

Run: `pnpm exec vitest run packages/react/src/Dialog/DialogHardening.test.tsx -t Activity`
Expected: FAIL, `onClose` called 0 times.

- [ ] **Step 3: Implement**

In `Dialog.tsx`, add `const listenedOn = useRef<HTMLDialogElement | null>(null);` next to `ownCloses`. Change the listener effect to attach once per element and return no cleanup. Its body (`onSubmit`, `onNativeClose`) is unchanged apart from the guard and the removed cleanup:

```tsx
  // D149: a close Dialog did not make … (keep the existing comment), and
  // D152: the listeners are attached once per element and never removed. The
  // `close` event after each of Psi's own close() calls must find them, or
  // `ownCloses` leaks: an <Activity mode="hidden"> runs this effect's cleanup
  // before that event arrives, and then keeps the component. The element
  // belongs to this component alone and is collected with it.
  useEffect(() => {
    const el = innerRef.current;
    if (!el || listenedOn.current === el) return;
    listenedOn.current = el;
    let formClose = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onSubmit = (event: Event) => {
      /* unchanged */
    };

    const onNativeClose = () => {
      if (!el.open) forgetModal(el);
      /* rest unchanged */
    };

    el.addEventListener("submit", onSubmit);
    el.addEventListener("close", onNativeClose);
  }, []);
```

Keep the existing `onSubmit` and `onNativeClose` bodies verbatim (do not paste the `/* unchanged */` placeholders). `timer` is no longer cleared on cleanup; its callback only resets `formClose` when the element is open, which is harmless after unmount.

- [ ] **Step 4: Run all Dialog tests**

Run: `pnpm exec vitest run packages/react/src/Dialog`
Expected: all PASS, including D149's "unmounting while open does not report external" and the StrictMode test.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Dialog
git commit -m "fix(Dialog): close listeners live with the element, so Activity cannot leak the own-close count (D152)"
```

---

### Task 4: A Suspense reveal reopens the dialog (spec part 4)

**Files:**
- Modify: `packages/react/src/Dialog/Dialog.tsx` (the D136 `useLayoutEffect`)
- Test: `packages/react/src/Dialog/DialogHardening.test.tsx`

**Interfaces:**
- Consumes: `showModalTracked` (Task 2), `useLatestRef` (already imported).

- [ ] **Step 1: Write the failing test** (append; add `Suspense`, `use` from `react`, and `screen` from Testing Library to the imports)

```tsx
describe("Dialog: a Suspense reveal reopens it (D152)", () => {
  function Child({ promise }: { promise: Promise<string> | null }) {
    return <span>{promise ? use(promise) : "ready"}</span>;
  }

  it("closes while the fallback shows, then reopens with initialFocus", async () => {
    const cancel = createRef<HTMLButtonElement>();
    const ui = (promise: Promise<string> | null) => (
      <Suspense fallback={<p>Loading</p>}>
        <Dialog open onClose={noop} title="T" initialFocus={cancel}>
          <button ref={cancel}>Cancel</button>
          <Child promise={promise} />
        </Dialog>
      </Suspense>
    );
    const { rerender } = render(ui(null));
    const el = document.querySelector("dialog")!;
    expect(el.open).toBe(true);

    let resolve!: (v: string) => void;
    const pending = new Promise<string>((r) => {
      resolve = r;
    });
    rerender(ui(pending));
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(el.open).toBe(false);
    expect(document.body.style.overflow).toBe("");

    await act(async () => {
      resolve("done");
      await pending;
    });
    expect(screen.getByText("done")).toBeInTheDocument();
    expect(el.open).toBe(true);
    expect(document.activeElement).toBe(cancel.current);
    expect(document.body.style.overflow).toBe("hidden");
  });
});
```

- [ ] **Step 2: Run, expect failure**

Run: `pnpm exec vitest run packages/react/src/Dialog/DialogHardening.test.tsx -t Suspense`
Expected: FAIL at the final `el.open` (`false`). If it fails earlier (for example the fallback never shows), stop and report: the test setup, not the fix, needs attention.

- [ ] **Step 3: Implement**

Add next to the other refs:

```tsx
  const initialFocusRef = useLatestRef(initialFocus);
  // D152: set when the D136 cleanup closed an open dialog. React keeps the
  // component when Suspense hides it (or Activity does), and runs this
  // layout effect again on reveal, which reopens it.
  const hiddenClose = useRef(false);
```

Replace the D136 layout effect with:

```tsx
  // D136: … (keep the existing comment), and D152: Suspense and Activity run
  // this cleanup when they hide the dialog, and keep the component. A modal
  // that is hidden must close, or the page stays inert; on reveal this effect
  // runs again and reopens it, as on any open. A real unmount discards the ref.
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (el && hiddenClose.current) {
      hiddenClose.current = false;
      if (openRef.current && !el.open) {
        showModalTracked(el);
        initialFocusRef.current?.current?.focus();
      }
    }
    return () => {
      if (el?.open) {
        hiddenClose.current = true;
        ownCloses.current += 1;
        closeAndReport(el, "unmount", onFocusReturnRef.current);
      }
    };
  }, []);
```

`openRef` and `initialFocusRef` must be declared before this effect (their own layout effects run first, in declaration order).

- [ ] **Step 4: Run all Dialog tests**

Run: `pnpm exec vitest run packages/react/src/Dialog`
Expected: all PASS, including the D149 StrictMode test.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Dialog
git commit -m "fix(Dialog): reopen after a Suspense reveal (D152)"
```

---

### Task 5: An open light-dismiss popover inside takes Escape (spec part 1)

**Files:**
- Create: `packages/react/src/Dialog/escape.ts`
- Create: `packages/react/src/Dialog/escape.test.ts`
- Modify: `packages/react/src/Dialog/Dialog.tsx` (`handleKeyDown`, the document-keydown listener, `closeOnEscape` JSDoc)
- Test: `packages/react/src/Dialog/DialogHardening.test.tsx`

**Interfaces:**
- Produces: `hasOpenLightDismissPopover(dialog: HTMLDialogElement): boolean` from `./escape.js`.

- [ ] **Step 1: Write the failing tests**

`packages/react/src/Dialog/escape.test.ts`:

```ts
import { afterEach, describe, it, expect, vi } from "vitest";
import { hasOpenLightDismissPopover } from "./escape.js";

afterEach(() => vi.restoreAllMocks());

function dialogWith(popoverValue: string | null): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  const pop = document.createElement("div");
  if (popoverValue !== null) pop.setAttribute("popover", popoverValue);
  dialog.append(pop);
  vi.spyOn(dialog, "querySelectorAll").mockImplementation(((sel: string) =>
    sel === ":popover-open" ? [pop] : []) as unknown as typeof dialog.querySelectorAll);
  return dialog;
}

describe("hasOpenLightDismissPopover (D152)", () => {
  it.each(["", "auto", "AUTO", "hint"])("counts popover=%j", (v) => {
    expect(hasOpenLightDismissPopover(dialogWith(v))).toBe(true);
  });

  it.each(["manual", "bogus"])("does not count popover=%j", (v) => {
    expect(hasOpenLightDismissPopover(dialogWith(v))).toBe(false);
  });

  it("is false where :popover-open is unknown", () => {
    const dialog = document.createElement("dialog");
    vi.spyOn(dialog, "querySelectorAll").mockImplementation(() => {
      throw new SyntaxError("unknown pseudo-class");
    });
    expect(hasOpenLightDismissPopover(dialog)).toBe(false);
  });
});
```

Append to `DialogHardening.test.tsx` (add `screen` if not yet imported):

```tsx
describe("Dialog: an open native popover inside takes Escape (D152)", () => {
  function fakeOpenPopover() {
    const real = Element.prototype.querySelectorAll;
    vi.spyOn(Element.prototype, "querySelectorAll").mockImplementation(function (this: Element, sel: string) {
      if (sel === ":popover-open") return Array.from(this.querySelectorAll("[popover]")) as never;
      return real.call(this, sel);
    });
  }

  it("leaves Escape on a control inside alone and reports nothing", () => {
    fakeOpenPopover();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <div popover="auto">
          <button>In popover</button>
        </div>
      </Dialog>,
    );
    const notPrevented = fireEvent.keyDown(screen.getByText("In popover"), { key: "Escape" });
    expect(notPrevented).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves an Escape on <body> alone too", () => {
    fakeOpenPopover();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <div popover="">x</div>
      </Dialog>,
    );
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("a manual popover leaves Escape with the dialog", () => {
    fakeOpenPopover();
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="T">
        <div popover="manual">
          <button>In popover</button>
        </div>
      </Dialog>,
    );
    expect(fireEvent.keyDown(screen.getByText("In popover"), { key: "Escape" })).toBe(false);
    expect(onClose).toHaveBeenCalledWith("esc");
  });
});
```

Note: the inner `this.querySelectorAll("[popover]")` call goes through the spy and falls through to `real`, because its selector is not `:popover-open`. If jsdom hides `popover` content from `getByText`, pass `{ hidden: true }`-free queries by using `document.querySelector("[popover] button")` instead.

- [ ] **Step 2: Run, expect failures**

Run: `pnpm exec vitest run packages/react/src/Dialog/escape.test.ts packages/react/src/Dialog/DialogHardening.test.tsx -t popover`
Expected: escape.test fails on the missing module; the first two Dialog tests fail (`notPrevented` is `false`).

- [ ] **Step 3: Create `escape.ts`**

```ts
// packages/react/src/Dialog/escape.ts

/** D152: an open popover inside the dialog that the browser closes on Escape
 * (popover "auto", which "" also means, or "hint"). Such a popover was shown
 * after the dialog, because showModal() hides open auto popovers, so it is
 * above the dialog and the browser's close request goes to it. An invalid
 * value is the manual state, which Escape never closes. Where the engine does
 * not know :popover-open, the query throws and the answer is false. */
export function hasOpenLightDismissPopover(dialog: HTMLDialogElement): boolean {
  let open: ArrayLike<Element>;
  try {
    open = dialog.querySelectorAll(":popover-open");
  } catch {
    return false;
  }
  for (const el of Array.from(open)) {
    const state = (el.getAttribute("popover") ?? "").toLowerCase();
    if (state === "" || state === "auto" || state === "hint") return true;
  }
  return false;
}
```

- [ ] **Step 4: Use it in both Escape paths**

Import `{ hasOpenLightDismissPopover } from "./escape.js"`.

In `handleKeyDown`, after the existing early return:

```tsx
    if (e.key !== "Escape" || e.defaultPrevented || e.nativeEvent.isComposing) return;
    // D152: an open native popover inside takes this Escape; the browser closes it.
    if (innerRef.current && hasOpenLightDismissPopover(innerRef.current)) return;
    e.preventDefault();
```

In `onDocKeyDown`, after `if (topmostOpenModal() !== el) return;`:

```tsx
      if (hasOpenLightDismissPopover(el)) return; // D152
```

Append to `closeOnEscape`'s JSDoc, before `@default`: `An Escape while a native popover="auto" or "hint" inside is open is left to the browser, which closes that popover first (D152).`

- [ ] **Step 5: Run all Dialog tests**

Run: `pnpm exec vitest run packages/react/src/Dialog`
Expected: all PASS (the D149 Menu test still passes: Menu prevents its Escape first).

- [ ] **Step 6: Commit**

```bash
git add packages/react/src/Dialog
git commit -m "fix(Dialog): an open native popover inside takes Escape before the dialog (D152)"
```

---

### Task 6: Compose `onClick` and `onCancel` (spec part 6)

**Files:**
- Modify: `packages/react/src/Dialog/Dialog.tsx` (props destructuring, `handleCancel`, `handleClick`, the component JSDoc)
- Test: `packages/react/src/Dialog/DialogHardening.test.tsx`

- [ ] **Step 1: Write the failing tests** (append)

```tsx
describe("Dialog: a consumer's onClick and onCancel are composed (D152)", () => {
  it("onClick runs, and a backdrop click still reports backdrop", () => {
    const onClose = vi.fn();
    const onClick = vi.fn();
    render(<Dialog open onClose={onClose} onClick={onClick} title="T">Body</Dialog>);
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith("backdrop");
  });

  it("an onClick that prevents the click stops the backdrop report", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} onClick={(e) => e.preventDefault()} title="T">Body</Dialog>);
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("onCancel runs, cancel stays prevented, and esc is reported", () => {
    const onClose = vi.fn();
    const onCancel = vi.fn();
    render(<Dialog open onClose={onClose} onCancel={onCancel} title="T">Body</Dialog>);
    const notPrevented = fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(notPrevented).toBe(false);
    expect(onClose).toHaveBeenCalledWith("esc");
  });

  it("an onCancel that prevents the event stops the report, not the prevention", () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} onCancel={(e) => e.preventDefault()} title="T">Body</Dialog>);
    const notPrevented = fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(notPrevented).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run, expect failures**

Run: `pnpm exec vitest run packages/react/src/Dialog/DialogHardening.test.tsx -t composed`
Expected: the first and third tests FAIL (`onClose` not called / `notPrevented` true).

- [ ] **Step 3: Implement**

Destructure `onClick` and `onCancel` next to `onKeyDown` in the props. Replace the handlers:

```tsx
  // D152: the consumer's onCancel and onClick run first, as onKeyDown does
  // (D149). Destructured out of the rest props, which are spread after these
  // handlers and would otherwise replace them.
  const handleCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    onCancel?.(e);
    const declined = e.defaultPrevented;
    e.preventDefault(); // stay controlled — only onClose may flip `open`
    if (!declined && (closeOnEscape ?? dismissible)) onClose("esc");
  };

  const handleClick = (e: MouseEvent<HTMLDialogElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (dismissible && e.target === innerRef.current) onClose("backdrop");
  };
```

Append to the component's JSDoc (the block above `export function Dialog`), as its last paragraph, the exact sentence from Global Constraints.

- [ ] **Step 4: Run all Dialog tests**

Run: `pnpm exec vitest run packages/react/src/Dialog`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Dialog
git commit -m "fix(Dialog): compose a consumer's onClick and onCancel with Dialog's own (D152)"
```

---

### Task 7: Rescue focus when the focused control goes (spec part 7)

**Files:**
- Create: `packages/react/src/Dialog/useFocusRescue.ts`
- Modify: `packages/react/src/Dialog/Dialog.tsx` (call the hook; `tabIndex={-1}` on the `<dialog>` before `{...rest}`; `initialFocus` JSDoc; component JSDoc)
- Modify: `packages/docs/guides/focus.mdx` (the "Rescues inside a widget" table)
- Test: `packages/react/src/Dialog/DialogHardening.test.tsx`

**Interfaces:**
- Consumes: `handBackFocus` from `../internal/focus/focusReturn.js` (signature: `{ departing, includeNowhere?, candidates, reason, onFocusReturn? }` → `HTMLElement | null`); `initialFocusRef` from Task 4.
- Produces: `useFocusRescue(dialogRef: RefObject<HTMLDialogElement | null>, open: boolean, initialFocusRef: RefObject<RefObject<HTMLElement | null> | undefined>): void`.

- [ ] **Step 1: Write the failing tests** (append; add `useRef`, `useState` from `react` and `waitFor` from Testing Library)

```tsx
describe("Dialog: focus is rescued when the focused control goes (D152)", () => {
  function Harness({ withInitial, initialIsDelete, mode }: {
    withInitial?: boolean;
    initialIsDelete?: boolean;
    mode: "remove" | "disable" | "remove-and-refocus";
  }) {
    const [gone, setGone] = useState(false);
    const cancel = useRef<HTMLButtonElement>(null);
    const del = useRef<HTMLButtonElement>(null);
    const other = useRef<HTMLButtonElement>(null);
    const initial = withInitial ? (initialIsDelete ? del : cancel) : undefined;
    return (
      <Dialog
        open
        onClose={() => {}}
        title="T"
        initialFocus={initial}
        footer={
          <>
            <button ref={other}>Other</button>
            <button ref={cancel}>Cancel</button>
            {!(gone && mode !== "disable") && (
              <button
                ref={del}
                disabled={gone && mode === "disable"}
                onClick={() => {
                  setGone(true);
                  if (mode === "remove-and-refocus") other.current?.focus();
                }}
              >
                Delete
              </button>
            )}
          </>
        }
      >
        Body
      </Dialog>
    );
  }

  const press = (name: string) => {
    const btn = screen.getByText(name);
    act(() => btn.focus());
    fireEvent.click(btn);
  };

  it("removing it moves focus to initialFocus", async () => {
    render(<Harness withInitial mode="remove" />);
    press("Delete");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Cancel")));
  });

  it("without initialFocus, focus goes to the dialog", async () => {
    render(<Harness mode="remove" />);
    press("Delete");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("dialog")));
  });

  it("an initialFocus that was the removed control falls back to the dialog", async () => {
    render(<Harness withInitial initialIsDelete mode="remove" />);
    press("Delete");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("dialog")));
  });

  it("disabling it moves focus the same way", async () => {
    render(<Harness withInitial mode="disable" />);
    press("Delete");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByText("Cancel")));
  });

  it("focus the consumer placed in the same commit is left alone", async () => {
    render(<Harness withInitial mode="remove-and-refocus" />);
    press("Delete");
    await nextTask();
    expect(document.activeElement).toBe(screen.getByText("Other"));
  });

  it("the dialog takes focus only through tabIndex -1, and a consumer's tabIndex wins", () => {
    const { rerender } = render(<Dialog open onClose={() => {}} title="T">Body</Dialog>);
    expect(screen.getByRole("dialog")).toHaveAttribute("tabindex", "-1");
    rerender(<Dialog open onClose={() => {}} title="T" tabIndex={0}>Body</Dialog>);
    expect(screen.getByRole("dialog")).toHaveAttribute("tabindex", "0");
  });
});
```

The last-but-one test passes before the fix too; it guards the rule, so its "fails first" exemption is expected.

- [ ] **Step 2: Run, expect failures**

Run: `pnpm exec vitest run packages/react/src/Dialog/DialogHardening.test.tsx -t rescued`
Expected: the four rescue tests and the tabIndex test FAIL.

- [ ] **Step 3: Create `useFocusRescue.ts`**

```ts
// packages/react/src/Dialog/useFocusRescue.ts
import { useEffect } from "react";
import type { RefObject } from "react";
import { handBackFocus } from "../internal/focus/focusReturn.js";

/** The element can no longer hold focus in this dialog: removed, moved out,
 * disabled, hidden, or inside an inert subtree. */
function departed(el: HTMLElement, dialog: HTMLDialogElement): boolean {
  return (
    !el.isConnected ||
    !dialog.contains(el) ||
    el.matches(":disabled") ||
    el.closest("[hidden], [inert]") !== null
  );
}

/** D152: a rescue in D147's sense. When the control that holds focus in an
 * open dialog is removed or disabled and focus has gone nowhere else, focus
 * goes to `initialFocus` when it can take it, else to the dialog itself. The
 * same pattern as ToastRegion's (D136): focusin records the holder, and a
 * MutationObserver notices it leave. */
export function useFocusRescue(
  dialogRef: RefObject<HTMLDialogElement | null>,
  open: boolean,
  initialFocusRef: RefObject<RefObject<HTMLElement | null> | undefined>,
): void {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    let held: HTMLElement | null = null;

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      held = target instanceof HTMLElement && target !== dialog ? target : null;
    };
    const onFocusOut = (event: FocusEvent) => {
      const to = event.relatedTarget;
      if (to instanceof Node) {
        if (!dialog.contains(to)) held = null;
        return;
      }
      // Focus to nothing: a blur, or (in Chromium) the focused node being
      // removed or disabled, which fires focusout first. By the next microtask
      // a removed node is disconnected; a blurred one is still in place.
      const el = event.target as HTMLElement;
      queueMicrotask(() => {
        if (held === el && !departed(el, dialog)) held = null;
      });
    };

    const observer = new MutationObserver(() => {
      if (!held || !dialog.open || !departed(held, dialog)) return;
      const lost = held;
      held = null;
      const initial = initialFocusRef.current?.current ?? null;
      const usable = initial && initial !== lost && !departed(initial, dialog) ? initial : null;
      handBackFocus({ departing: lost, candidates: [usable, dialog], reason: "rescue" });
    });

    dialog.addEventListener("focusin", onFocusIn);
    dialog.addEventListener("focusout", onFocusOut);
    observer.observe(dialog, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "hidden", "inert"],
    });
    return () => {
      dialog.removeEventListener("focusin", onFocusIn);
      dialog.removeEventListener("focusout", onFocusOut);
      observer.disconnect();
    };
  }, [dialogRef, open, initialFocusRef]);
}
```

- [ ] **Step 4: Wire it into Dialog**

1. Import `{ useFocusRescue } from "./useFocusRescue.js"` and call `useFocusRescue(innerRef, open, initialFocusRef);` after the document-keydown effect.
2. On the `<dialog>`, add `tabIndex={-1}` after `data-placement` and before `{...rest}` (so a consumer's `tabIndex` wins).
3. Append to `initialFocus`'s JSDoc: `It is also where focus goes when the focused control inside is removed or disabled; without it, or when it cannot take focus, the dialog itself takes it (D152).`
4. Add a paragraph to the component JSDoc, before the `Changed in` sentence: `A focused control removed or disabled while the dialog is open hands focus to initialFocus, else to the dialog, which is tabIndex={-1} for this (D152). See the Focus guide.`

- [ ] **Step 5: Add the Focus guide row**

In `packages/docs/guides/focus.mdx`, in the "Rescues inside a widget" table, add after the `Menu` row:

```md
| `Dialog` | A focused control inside is removed or disabled | `initialFocus`, else the dialog |
```

- [ ] **Step 6: Run all react tests**

Run: `pnpm exec vitest run packages/react`
Expected: all PASS. If an axe or snapshot test objects to `tabindex="-1"` on the dialog, stop and report it.

- [ ] **Step 7: Commit**

```bash
git add packages/react/src/Dialog packages/docs/guides/focus.mdx
git commit -m "fix(Dialog): rescue focus to initialFocus or the dialog when the focused control goes (D152)"
```

---

### Task 8: Real-browser cases

**Files:**
- Modify: `packages/react/src/Dialog/Dialog.stories.tsx` (`OutsideCloseHarnessDemo`: a nested dialog)
- Modify: `apps/storybook/vr/dialog-outside-close.interaction.spec.ts` (popover and stack cases)
- Modify: `apps/storybook/vr/dialog-focus.interaction.spec.ts` (rescue cases)

The harness story renders with its dialog closed, so its VR screenshot (closed state) does not change. Do not add stories.

- [ ] **Step 1: Add a nested dialog to the harness**

In `OutsideCloseHarnessDemo`, add `const [innerOpen, setInnerOpen] = useState(false);`, and inside the outer Dialog's children, after the `<form>`:

```tsx
          <Button variant="neutral" size={40} onClick={() => setInnerOpen(true)}>
            Open nested
          </Button>
          <Dialog
            open={innerOpen}
            onClose={(reason) => setReasons((prev) => [...prev, `inner:${reason}` as DialogCloseReason])}
            title="Inner dialog"
            footer={
              <Button variant="neutral" size={40} onClick={() => setInnerOpen(false)}>
                Close inner
              </Button>
            }
          >
            <p>Nested.</p>
          </Dialog>
```

Change the `reasons` state type to `string[]` if the cast reads badly; keep the `<output>` as is.

- [ ] **Step 2: Add the popover and stack cases** to `dialog-outside-close.interaction.spec.ts` (append):

```ts
/** D152: an open popover="auto" inside the dialog, focused or not, takes Escape. */
async function showPopover(page: Page, { focusInside }: { focusInside: boolean }) {
  await page.evaluate((focus) => {
    const dialog = document.querySelector("dialog")!;
    const pop = document.createElement("div");
    pop.id = "d152-pop";
    pop.setAttribute("popover", "auto");
    const btn = document.createElement("button");
    btn.textContent = "In popover";
    pop.append(btn);
    dialog.append(pop);
    pop.showPopover();
    if (focus) btn.focus();
  }, focusInside);
}

const popoverOpen = (page: Page) =>
  page.evaluate(() => document.getElementById("d152-pop")?.matches(":popover-open") ?? null);

test("an open native popover inside takes Escape before the dialog @interaction", async ({ page }) => {
  await open(page);
  await showPopover(page, { focusInside: true });
  await page.keyboard.press("Escape");
  await expect.poll(() => popoverOpen(page)).toBe(false);
  await settle(page);
  await expect(reasons(page)).toHaveText("");
  expect(await dialogOpen(page)).toBe(true);
  // With the popover gone, the next Escape is the dialog's.
  await page.keyboard.press("Escape");
  await expect(reasons(page)).toHaveText("esc");
});

test("with focus on the body, an open popover still takes Escape first @interaction", async ({ page }) => {
  await open(page);
  await showPopover(page, { focusInside: false });
  await blurToBody(page);
  await page.keyboard.press("Escape");
  await expect.poll(() => popoverOpen(page)).toBe(false);
  await settle(page);
  await expect(reasons(page)).toHaveText("");
  expect(await dialogOpen(page)).toBe(true);
});

test("a body Escape right after the top dialog is closed from code goes to the one below @interaction", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Open nested" }).click();
  await expect(page.getByRole("dialog", { name: "Inner dialog" })).toBeVisible();
  // In one task, before the inner dialog's `close` event: close it, drop
  // focus to the body, and press Escape there.
  const prevented = await page.evaluate(() => {
    const inner = document.querySelectorAll("dialog")[1];
    inner.close();
    (document.activeElement as HTMLElement | null)?.blur();
    const e = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.body.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await expect(reasons(page)).toContainText("inner:external");
  // Only the outer dialog's reason is a bare "esc".
  expect((await reasons(page).textContent())?.split(",")).toContain("esc");
});
```

- [ ] **Step 3: Add the rescue cases** to `dialog-focus.interaction.spec.ts` (append):

```ts
/** D152 — a focused control removed or disabled inside an open dialog hands
 * focus to the dialog (the harness passes no initialFocus). */
const HARNESS = "/iframe.html?id=components-dialog--outside-close-harness&globals=theme:light";

async function openHarness(page: Page) {
  await page.goto(HARNESS, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect(page.getByRole("dialog", { name: "Outside close" })).toBeVisible();
  // tabIndex={-1} on the dialog does not change where opening puts focus.
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("DIALOG");
  await page.getByRole("button", { name: "Close", exact: true }).focus();
}

const activeTag = (page: Page) => page.evaluate(() => document.activeElement?.tagName ?? null);

test("removing the focused control moves focus to the dialog @interaction", async ({ page }) => {
  await openHarness(page);
  await page.evaluate(() => (document.activeElement as HTMLElement).remove());
  await expect.poll(() => activeTag(page)).toBe("DIALOG");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("status", { name: "Close reasons" })).toHaveText("esc");
});

test("disabling the focused control moves focus to the dialog @interaction", async ({ page }) => {
  await openHarness(page);
  await page.evaluate(() => (document.activeElement as HTMLButtonElement).setAttribute("disabled", ""));
  await expect.poll(() => activeTag(page)).toBe("DIALOG");
});
```

- [ ] **Step 4: Run the interaction specs locally**

Run: `pnpm build && pnpm test:e2e -- dialog` (they take no screenshots, so they pass on macOS).
Expected: all dialog interaction tests PASS. If the popover case fails because Chromium routes Escape differently than the spec assumes, stop and report the observed behaviour; do not weaken the assertion.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/Dialog/Dialog.stories.tsx apps/storybook/vr/dialog-outside-close.interaction.spec.ts apps/storybook/vr/dialog-focus.interaction.spec.ts
git commit -m "test(Dialog): real-browser cases for the popover Escape, the modal stack and the focus rescue (D152)"
```

---

### Task 9: a11y metadata, changeset, spec status

**Files:**
- Modify: `packages/react/src/a11y-meta.ts` (Dialog's `Esc` row and description, ~lines 72–78)
- Create: `.changeset/d152-dialog-hardening.md`
- Modify: `docs/superpowers/specs/2026-12-01-d152-dialog-hardening-design.md` (Status line)

- [ ] **Step 1: a11y-meta**

Dialog's `Esc` row: append ` An Escape while a native popover="auto" or "hint" inside is open is left to the browser, which closes that popover (D152).`

Dialog's description: append ` A focused control removed or disabled while open hands focus to initialFocus, else to the dialog itself (tabIndex -1) (D152). A consumer's onClick and onCancel run before Dialog's own handlers.`

- [ ] **Step 2: Changeset**

`.changeset/d152-dialog-hardening.md`:

```md
---
"@handamade/psi-react": minor
---

Dialog hardening (D152).

**Breaking:** a `Dialog`'s own `onClick` and `onCancel` props no longer replace Dialog's handlers; yours run first. A dialog that passed `onClick` now also closes on a backdrop click when `dismissible`, and one that passed `onCancel` no longer closes natively on a cancel request. Call `event.preventDefault()` in your handler to stop either.

Fixes:
- An open native `popover="auto"` inside a Dialog now closes on Escape, and the dialog stays open.
- A Dialog inside `<Activity mode="hidden">` that is shown again still reports the next close it did not make.
- Escape on the page body right after the top dialog is closed from code now reaches the dialog below.
- A dialog hidden by a Suspense re-suspend reopens when the content comes back.
- Nested dialogs removed together no longer leave the page unable to scroll.
- When the focused control inside an open dialog is removed or disabled, focus moves to `initialFocus`, or to the dialog itself, instead of the page body. The `<dialog>` element now has `tabindex="-1"`.
```

- [ ] **Step 3: Spec status**

Change the spec's status line to `Status: **Implemented** on branch \`d152-dialog-hardening\`.`

- [ ] **Step 4: Run the five gates**

```bash
pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
```

Expected: all green. Never run `pnpm vr`.

- [ ] **Step 5: Commit**

```bash
git add packages/react/src/a11y-meta.ts .changeset/d152-dialog-hardening.md docs/superpowers/specs/2026-12-01-d152-dialog-hardening-design.md
git commit -m "docs(Dialog): a11y metadata and changeset for D152"
```
