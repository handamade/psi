# Dialog reports a close it did not make, keeps Escape to itself, and gains a description (D149)

Date: 2026-11-29. Status: **Implemented** on branch `d149-dialog-close`.

Provenance: three gaps in `Dialog`, read in the 0.39.0 source.

1. **A close Psi does not make is invisible.** `Dialog` syncs `showModal()` and
   `close()` to `open`, and listens only to `cancel`. Three things close the
   native element without going through `open`:
   - a `<form method="dialog">` inside it being submitted;
   - code calling the element's `close()`;
   - the browser itself. When `cancel` was prevented without a fresh user
     activation, the next close request closes the dialog without firing
     `cancel` at all. This is the anti-abuse rule of the HTML close-watcher
     algorithm, and it is why a second Escape closes a dialog that has
     `closeOnEscape` off.

   After any of these, `onClose` is never called and `open` stays `true`. The
   body stays scroll-locked, and the dialog cannot be reopened, because the
   `[open]` effect sees no change. The docs claim the opposite:
   `a11y-meta.ts` says Escape is "swallowed otherwise (D101)", and
   `closeOnEscape`'s JSDoc says the same.
2. **There is no description slot.** A dialog's explanatory text cannot be
   wired to `aria-describedby` except by hand: the consumer passes the
   attribute through the rest props and owns the id.
3. **A dialog with no name renders silently.** With no `title` and no
   `aria-label`, the dialog has no accessible name, and nothing warns.

D149 was free on 2026-11-29: no `### D149` on `origin/main`. The open PR,
#211, is an eval run that claims no decision. **Check the number again when
the PR opens.**

## Decisions

### D149: `Dialog` handles Escape on keydown, reports a close it did not make as `onClose("form" | "external")` and then re-syncs to `open`, takes a `description` wired to `aria-describedby`, and warns in development when it has no name

**1. Escape is handled on `keydown`.** The `<dialog>` gets an `onKeyDown`:

```ts
const handleKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
  onKeyDown?.(e); // the consumer's own handler, destructured from the props
  if (e.key !== "Escape" || e.defaultPrevented) return;
  e.preventDefault();
  if (closeOnEscape ?? dismissible) onClose("esc");
};
```

- **Cancelling the keydown stops the browser from making a close request at
  all.** The close-watcher algorithm runs only on an Escape keydown that was
  not cancelled. So neither `cancel` nor the forced close can follow. That
  removes the second-Escape leak and makes "swallowed otherwise" true.
- **An Escape that an inner control has already handled is left alone.** For
  example, an open `Combobox` list or a `Menu` inside the dialog calls
  `preventDefault()`, or stops propagation so the dialog's handler never runs.
  Either way, the dialog does not report `"esc"` for a key that something else
  consumed.
- **The consumer's own `onKeyDown` runs first**, so it can prevent Escape
  itself. It is destructured out of the props, because the rest spread comes
  after Psi's handlers on the `<dialog>` and would otherwise replace this one.
- **`onCancel` stays**, unchanged: it calls `preventDefault()`, then
  `onClose("esc")` when allowed. It covers close requests that come from no
  keydown, such as Android's back gesture or a `CloseWatcher` the platform
  raises. A forced close on that path is caught by part 2.

**2. A close Psi did not make is reported, and then `open` wins.** A native
`close` listener runs on the element.

- **Telling the closes apart needs no flag.** Psi calls `close()` only after
  `open` has become `false` (the controlled close), or while the component is
  unmounting (D136), when the listener is already gone.
  - So the listener reads the latest `open` through a ref. When `open` is
    still `true` and the element is closed, something else closed it.
  - This also holds because a browser dispatches `close` on a later task, not
    inside `close()`. A synchronous flag set around Psi's own `close()` would
    already be cleared by then.
- **The reason names the closer:**
  - **`"form"`** when the close follows a dialog-method submit inside the
    dialog.
    - A `submit` listener on the element records one when
      `(event.submitter?.getAttribute("formmethod") ?? form.method)`,
      lowercased, is `"dialog"`.
    - A consumer's handler can still cancel that submit, and React's handlers
      run after a listener on the element. So the listener schedules a
      `setTimeout(…, 0)`, and the timer clears the record if the element is
      still open.
      - A microtask would be too early. After a user's click, microtasks run
        between event listeners, before the form-submission algorithm closes
        the dialog.
      - The timer runs on a later task, so a real dialog-method submit has
        closed the element by then, and a cancelled one has not.
      - The order of the timer and the `close` event does not matter. If the
        `close` event runs first, it reads a record that is still set. If the
        timer runs first, it finds the element closed and keeps the record.
    - The `close` listener reads the record and clears it.
    The submitted value is on `ref.current.returnValue`, as on the native
    element, and Psi does not copy it anywhere.
  - **`"external"`** for any other close: code calling `close()`, or a close
    request Psi could not intercept.
- **Re-sync.** After calling `onClose`, the listener increments an internal
  state counter, `resync`.
  - The open effect is keyed on `[open, resync]`: when `open` is `true` and the
    element is closed, it calls `showModal()` and applies `initialFocus` again,
    as on any open.
  - A consumer that sets `open={false}` in `onClose` commits in the same batch,
    so the effect sees `false` and does nothing.
  - A consumer that ignores the reason gets its dialog back. `open` stays the
    only source of truth, and a `dismissible={false}` confirmation cannot be
    closed behind the consumer's back.
  - The scroll lock is keyed on `open`, so it stays correct throughout.
- **`onClose`'s type widens** to
  `(reason: "esc" | "backdrop" | "close-button" | "form" | "external") => void`.
  A consumer with an exhaustive `switch` on the reason gets a type error. The
  changeset says so, and the release is a minor, which is how Psi ships
  breaking changes before 1.0. The reason union gets a name,
  `DialogCloseReason`, exported from the package index next to
  `DialogFocusReturnReason`.
- **`onFocusReturn` does not report an outside close.** D147 reports a return
  after a close Psi makes, because only then can it check, before `close()`,
  whether focus was inside. An outside close gives no warning. The browser
  still returns focus to the opener as it always does; Psi just does not
  report it. The JSDoc and the Focus guide say this in one sentence.

**3. A `description` prop.** It takes `ReactNode`.
- When set, `Dialog` renders `<p id={descriptionId} className={styles.description}>`
  under the title, inside the header.
  - The title and the description are wrapped in
    `<div className={styles.heading}>` (`display: grid; gap: var(--psi-space-4)`).
    The wrapper renders only when `description` is set, so a dialog without
    one keeps today's DOM and its VR baselines.
  - Without a `title`, the wrapper holds only the description.
  - The id comes from a second `useId()`.
  - The style is `font: var(--psi-text-14-20-regular)` and
    `color: var(--psi-dialog-description-fg)`. The new component token
    `"description-fg": "var(--psi-fg-secondary)"` goes in
    `packages/tokens/src/components/dialog.ts`, next to `title-fg`. The
    `p` has `margin: 0`.
- **`aria-describedby` merges, it is never replaced.** `aria-describedby` is
  destructured out of the props and joined after the description's id,
  `[descriptionId, ariaDescribedBy].filter(Boolean).join(" ")`. The result is
  `undefined` when both are empty. This matters because the rest spread comes
  after Psi's own attributes and would otherwise overwrite them.
- A `description` alongside a `title` reads in the order a screen reader
  announces the dialog: its name, then its description.

**4. A development warning for a dialog with no name.** One effect warns once
when all of these are missing: `title`, `aria-label` and `aria-labelledby`.
- It uses the package's existing pattern: an early return when
  `process.env.NODE_ENV === "production"`, then `console.warn`. `NavItem` and
  `useRovingStop` do the same.
- The text is: `Dialog: no accessible name. Pass a title, or aria-label when
  the dialog has no visible heading.`

**Amendment, 2026-11-29 (review of the implementation).** Two corrections to
the close listener. Psi's own closes are counted, not inferred from `open` or
from the listener being gone: the `close` event is a queued task, so a passive
cleanup on unmount can run after it, and a reopen in a second commit can land
before it, and either would report a close Psi made as `"external"`. Dialog
bumps a counter before each `close()` it makes on an open element and swallows
that many `close` events. The method is read with `getAttribute("method")`,
not `form.method`, because a control named `method` clobbers the property.

**Amendment, 2026-11-29 (final review).** An Escape pressed while focus is
nowhere — on `<body>`, after a click on plain text inside the dialog, or after
the focused control was disabled or removed — targets `<body>`, so it never
reaches the dialog's own `onKeyDown`, and the browser makes its own close
request; a second one force-closes the dialog even with `closeOnEscape` off.
While open, Dialog therefore also listens for `keydown` on its
`ownerDocument`, and acts only when the target is `document.body` or
`document.documentElement`, the key is Escape, it is not already prevented and
not composing. It then does what `onKeyDown` does: prevents it, and reports
`"esc"` when `closeOnEscape ?? dismissible`, read through a latest ref. A
target inside the dialog stays with `onKeyDown`, which also covers nested
dialogs, and a target elsewhere in the page is never touched. Only the topmost
open Psi modal acts: a module-level stack holds the open Dialog elements in the
order Psi called `showModal()` on them, maintained by an effect keyed like the
open effect (`[open, resync]`), so an outside close, a reopen, a controlled
close and the D136 unmount all leave it right. Both Escape paths also skip an
Escape with `isComposing`, which ends an IME composition. The no-name warning
is guarded by a ref, so StrictMode's second effect run does not print it again.

## What changes

| File | Change |
| --- | --- |
| `packages/react/src/Dialog/Dialog.tsx` | `onKeyDown`; the `close` and `submit` listeners on the element (bubble phase, so they run before React's root listeners); the document `keydown` listener and the open-modal stack; `resync` state, with the open effect keyed on `[open, resync]`; `description` and the merged `aria-describedby`; the name warning; `DialogCloseReason`; JSDoc for `onClose`, `closeOnEscape`, `description`, `onFocusReturn` |
| `packages/react/src/Dialog/dialog.module.css` | `.description` |
| `packages/tokens/src/components/dialog.ts` | `"description-fg": "var(--psi-fg-secondary)"` |
| `packages/react/src/index.ts` | export `DialogCloseReason` |
| `packages/react/src/a11y-meta.ts` | Dialog's Esc row (keydown; an inner control's Escape is left alone); a note on outside closes, the re-sync, and `description` |
| `packages/react/vitest.setup.ts` | The `close()` stand-in takes `returnValue` and dispatches `close` on a later task (`setTimeout(…, 0)`), as browsers do. A document-level `submit` listener closes the nearest open dialog after an uncancelled dialog-method submit, with the submitter's `value`: the browser does this, and jsdom 29 does not. `showModal()` is unchanged |
| `packages/react/src/Dialog/DialogOutsideClose.test.tsx` | New, see Testing |
| `packages/react/src/Dialog/Dialog.test.tsx` | description, merge and warning cases |
| `packages/react/src/Dialog/Dialog.stories.tsx` | `WithDescription` story |
| `packages/docs/guides/focus.mdx` | one sentence: an outside close is not reported through `onFocusReturn` |
| `.changeset/d149-dialog-close.md` | `"@handamade/psi-react": minor`, `"@handamade/psi-tokens": minor`; it names the widened `onClose` type as breaking |

## Testing

`DialogOutsideClose.test.tsx`, against the updated stand-in:

- **Escape:**
  - Escape with the default props reports `onClose("esc")` once and the
    keydown is prevented.
  - With `dismissible={false}` and no `closeOnEscape`, Escape is prevented and
    reports nothing.
  - An Escape that a child's `onKeyDown` already prevented reports nothing.
- **Outside closes:**
  - A `<form method="dialog">` submit reports `onClose("form")`, with
    `returnValue` readable on the ref.
  - A submitter with `formmethod="dialog"` in a `post` form also reports
    `"form"`.
  - A direct `ref.current.close()` reports `onClose("external")`.
- **Re-sync:**
  - A consumer that ignores `onClose` gets the dialog open again, with
    `initialFocus` applied.
  - A consumer that sets `open={false}` in `onClose` stays closed, and the
    body's overflow is restored.
- **Psi's own closes stay quiet:**
  - The controlled close (`open` → `false`) does not report `"external"`.
  - Unmounting while open (D136) does not report `"external"`.

`Dialog.test.tsx` gains:
- `description` sets `aria-describedby` to its paragraph's id;
- a consumer's own `aria-describedby` is kept after it;
- no `description` and no consumer value means no attribute;
- the warning fires once with neither name source, and not with `title`, with
  `aria-label`, or in production.

Existing `Dialog` and `DialogFocusReturn` tests must pass with **no edits**.
A test that needs editing is a finding to report, not something to adjust
quietly.

**VR:** the new `WithDescription` story adds new baselines from CI's render.
No existing story renders a description, so no existing baseline changes.

## Not in scope

- **A `Dialog.Description` subcomponent.** The prop covers the asked-for case.
  A description placed elsewhere in the body can still be wired by hand
  through `aria-describedby`, which now merges.
- **A bottom-sheet placement, and the other open `Dialog` requests.** They are
  their own milestone items.
- **Reporting focus return for an outside close.** Part 2 explains why.

## Follow-ups

- **A consumer's `onClick` or `onCancel` replaces Psi's.** This is the same
  bug class as part 1's `onKeyDown`, and it is pre-existing. `{...rest}` comes
  last on the `<dialog>`, so passing `onClick` turns off backdrop dismissal,
  and passing `onCancel` lets Escape close the element natively. D149 fixes
  `onKeyDown` only. Composing the other two is a small follow-up.

- If a consumer ever needs the dialog's `returnValue` passed through
  `onClose`, a second argument can be added without breaking anyone. Nothing
  asks for it today.
