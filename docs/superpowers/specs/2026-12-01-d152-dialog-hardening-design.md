# Dialog hardening: Escape for native popovers, closes that survive Activity and Suspense, a shared scroll lock, composed handlers, and a focus rescue (D152)

Date: 2026-12-01. Status: **Implemented** on branch `d152-dialog-hardening`.

Provenance: the reviews of D149 (#212, released in 0.40.0) found seven edge
cases in `Dialog` and left them open. Two predate D149. All seven are in
`packages/react/src/Dialog/Dialog.tsx`, read at `56ca0500` (0.40.0).

D152 was free on 2026-12-01: the highest `### D…` entry in a spec is D150,
D151 is taken by the MCP SDK v2 work in another session, and no branch or open
PR names D152. **Check the number again when the PR opens.**

**Ordering.** Implementation starts after the real-browser Dialog spec (a
sibling of `apps/storybook/vr/dialog-focus.interaction.spec.ts`, written in
another session) has merged. This branch then rebases and adds its
real-browser cases to that spec.

## What's wrong today

1. **A native popover inside a Dialog loses Escape.** The dialog's
   `onKeyDown` prevents every Escape it sees and reports `"esc"`. A consumer's
   `<div popover>` (`popover="auto"`) inside the dialog closes on Escape only
   through the browser's close request, and a cancelled keydown makes none. So
   Escape leaves the popover open and asks to close the whole dialog. Psi's
   own `Menu` and `Combobox` are not affected: each prevents or stops the key
   itself, and Dialog already leaves a prevented Escape alone.
2. **`<Activity mode="hidden">` leaks the close count.** Hiding runs the
   layout cleanup, which closes the dialog (D136) and bumps `ownCloses`. It
   also runs the passive cleanup, which removes the `close` listener before the
   queued `close` event arrives. The count stays at 1. Once the Activity is
   visible again, the next genuine outside close is swallowed as if Psi had
   made it: `onClose` is not called and `open` stays `true`, the state D149
   exists to prevent.
3. **A closed dialog blocks Escape for one render.** The body-Escape listener
   acts only for the last entry of `openModals`. After the topmost dialog is
   closed from outside, it stays the last entry until its passive effect
   re-runs, and it skips the key because it is closed. The dialog below is not
   last, so it skips it too. Nobody prevents the key, and the browser makes
   its own close request.
4. **A Suspense re-suspend closes an open dialog for good.** Pre-existing
   (D136). When a shown boundary suspends again, React hides its content and
   runs layout cleanups only. The D136 cleanup closes the dialog. On reveal the
   layout effect runs again, but only the passive open effect calls
   `showModal()`, and it did not re-run. The dialog stays closed with
   `open={true}`.
5. **Nested dialogs unmounted together leave the page scroll-locked.**
   Pre-existing. Each Dialog saves `body.style.overflow` and restores what it
   saved. The outer one saved `""`, and the inner one saved `"hidden"`. Removed
   in one commit, the outer cleanup runs first and restores `""`, and then the
   inner one restores `"hidden"`.
6. **A consumer's `onClick` or `onCancel` replaces Psi's.** `{...rest}` comes
   last on the `<dialog>`. Passing `onClick` turns off backdrop dismissal.
   Passing `onCancel` drops Psi's `preventDefault()`, so a close request with
   no keydown (Android's back gesture) closes the element natively, and D149
   then reports it as `"external"`. D149 composed `onKeyDown` only.
7. **A removed control drops focus to `<body>`.** When the focused control in
   an open dialog is removed or disabled, focus falls to `<body>`. A screen
   reader loses its place, and `initialFocus` runs only on open. D147's rule
   says Psi moves focus exactly when it is lost, and the Focus guide lists
   rescues for `Menu` and the paginations, but not for `Dialog`.

## Decisions

### D152: Dialog lets an open native popover take Escape, keeps its own-close count and its top-of-stack accurate through Activity and Suspense, reopens after a Suspense reveal, shares one counted scroll lock, composes `onClick` and `onCancel`, and rescues focus to `initialFocus` or the dialog when the focused control goes

**1. An open light-dismiss popover inside the dialog takes Escape.**

- Both Escape paths (the dialog's `onKeyDown` and the document listener for
  an Escape aimed at `<body>`) check one helper before they prevent anything:

  ```ts
  /** D152: an open popover that the browser closes on Escape (auto or hint),
   * inside this dialog. Such a popover was shown after the dialog, because
   * showModal() hides open auto popovers, so it is above the dialog and the
   * browser's close request goes to it. */
  function hasOpenLightDismissPopover(dialog: HTMLDialogElement): boolean;
  ```

  It reads `dialog.querySelectorAll(":popover-open")`, and counts an element
  whose `popover` attribute, lowercased, is `""`, `"auto"` or `"hint"`. Where
  the engine does not know `:popover-open`, `querySelectorAll` throws, and the
  helper returns `false`, which is today's behaviour.
- When it returns `true`, the handler returns without preventing the key and
  without reporting `"esc"`. The browser's close request then closes the
  popover, and the dialog stays open. The next Escape, with no popover open,
  reaches the dialog as usual.
- The order of checks stays as in D149: an Escape that is already prevented,
  or that ends an IME composition, returns first. An open `Menu` prevents its
  Escape, so it never reaches the new check. `Combobox` uses a manual popover
  and stops the key. Neither changes.
- A manual popover is not a light-dismiss popover, and the browser never
  closes it on Escape. It keeps today's behaviour: the dialog takes the key.

**2. The `close` and `submit` listeners live as long as the element.**

- They are attached once per `<dialog>` element and never removed. A ref
  records the element they are on, and the effect that attaches them returns
  no cleanup. The element belongs to this component alone and is garbage
  collected with it, so the listeners cannot outlive anything they read.
- So the `close` event that follows each of Psi's own `close()` calls always
  finds the listener, whether it arrives after an Activity hide, after an
  unmount, or after a reopen. `ownCloses` goes back to 0 every time.
- The checks already in the listener still apply: it reports only when the
  element is connected and the latest `open` is `true`.
- An Activity hide still closes the dialog through the D136 cleanup. A
  hidden modal would leave the page inert. Showing it again reopens it: the
  layout effect does it (part 4), and the passive open effect, which Activity
  also runs again, then finds it open and does nothing.

**3. The open-modal stack follows Psi's `showModal()` and `close()` calls.**

- Two module-level helpers wrap the platform calls: `showModalTracked(el)`
  calls `el.showModal()`, removes `el` from `openModals` and pushes it on top,
  and `closeTracked(el)` removes it and calls `el.close()`. Every
  `showModal()` and `close()` Psi makes goes through them. The `close`
  listener also removes the element, which covers a close Psi did not make.
- The document listener picks the topmost entry that is still open, searching
  from the end of the stack and skipping entries whose `.open` is `false`. A
  dialog closed from outside, whose `close` event has not arrived yet, no
  longer blocks the one below it.
- The effect that keeps the stack today is removed. The document listener
  stays in its own effect, keyed on `[open, resync]` as now, and no longer
  maintains the stack.

**4. A Suspense reveal reopens the dialog.**

- The D136 layout cleanup records, in a ref, that it closed an open dialog.
  The layout effect's setup checks that ref when it runs again: if it is set,
  the latest `open` is `true` and the element is closed, it calls
  `showModalTracked(el)` and applies `initialFocus`, as on any open (D101).
  Then it clears the ref.
- On a real unmount the ref is discarded with the component, so nothing
  changes there. On the first mount the ref is clear, so the passive open
  effect still makes the first `showModal()`, and its timing is unchanged.
- StrictMode's simulated unmount goes through the same path. Its re-mount is
  now reopened by the layout effect, not the passive one. The result is the
  same.

**5. One counted scroll lock for every Dialog.**

- A new internal module, `packages/react/src/internal/scrollLock.ts`:

  ```ts
  /** D152: lock the page's scroll; returns the release. Counted per document:
   * the first lock saves body.style.overflow, the last release restores it,
   * in whatever order the releases come. */
  export function lockScroll(doc: Document): () => void;
  ```

  The returned release runs once: a second call does nothing.
- Dialog takes the lock in a `useLayoutEffect` keyed on `[open]`, so the lock
  is also released while Suspense hides the dialog (part 4) and taken again on
  reveal. It is released at the same time as the D136 close, not one passive
  cleanup later.

**6. `onClick` and `onCancel` are composed, like `onKeyDown`.**

- Both are destructured out of the props, so the rest spread can no longer
  replace Psi's handlers. In each, the consumer's handler runs first.
- `onClick`: when the consumer's handler called `preventDefault()`, Psi does
  not report `"backdrop"`. Otherwise a click whose target is the `<dialog>`
  itself reports it when `dismissible`, as now.
- `onCancel`: Psi always calls `preventDefault()`, so the element stays
  controlled. It reports `"esc"` when Escape is allowed and the consumer's
  handler did not call `preventDefault()` first.
- **This is breaking under D150's rule.** A dialog that passed `onClick` had
  no backdrop dismissal, and now has it. A dialog that passed `onCancel` was
  closed natively by a cancel request, and now stays open until `open`
  changes. The component's JSDoc gets:

  `Changed in 0.41.0: a consumer's onClick and onCancel run before Dialog's own handlers instead of replacing them, so backdrop dismissal and the cancel event keep working. To stop either, call event.preventDefault() in your handler.`

**7. Focus that leaves with a removed or disabled control is rescued.**

- This is a rescue in D147's sense: it keeps focus inside the widget, follows
  the one rule (`isFocusLost`), and takes no prop. A consumer that focuses its
  own element in the same commit has placed focus, so `isFocusLost` is false
  and Psi does nothing.
- **Where focus goes:** to `initialFocus.current`, when it is connected,
  inside the dialog, not disabled, and takes focus; otherwise to the
  `<dialog>` element itself.
  - `initialFocus` is the consumer's own answer to "where does focus start in
    this dialog". It is usually the safe action, such as Cancel.
  - The dialog element is the fallback, not the first focusable control. That
    control is usually the close button, and landing there invites an
    accidental close. On the dialog, a screen reader announces its name
    again, and the next Tab starts from the top.
  - The `<dialog>` gets `tabIndex={-1}` so that it can take focus. A
    consumer's `tabIndex` in the rest props still wins. Its focus ring is
    already styled, because Chromium already lets it take focus in some cases
    (D82). `showModal()` never focuses the dialog itself while it has a
    focusable descendant, so the opening focus is unchanged.
  - A side effect: a click on plain text inside the dialog now focuses the
    dialog instead of `<body>`. That is the D149 "focus is nowhere" case
    becoming rarer, and a mouse focus draws no ring (`:focus-visible` does
    not match it).
- **How it is detected:** the pattern `ToastRegion` uses (D136). While the
  dialog is open, a `focusin` listener records the element that holds focus,
  and a `focusout` to nothing clears it on the next microtask when that
  element is still connected, which marks a blur. A `MutationObserver` on the
  dialog watches `childList` and `subtree`, plus the `disabled`, `hidden` and
  `inert` attributes. When the held element is disconnected, disabled,
  hidden, or inside an `inert` subtree, and `isFocusLost(held)` holds, Dialog
  calls `handBackFocus` with candidates `[initialFocus target, dialog]`, no
  handler, and clears the record.
- **Disabled controls:** Chromium blurs a focused control that becomes
  disabled, and some engines keep it as the active element. `isFocusLost`
  counts both, because the departing element itself is the first case.
- The Focus guide's rescue table gets a `Dialog` row: "A focused control
  inside is removed or disabled | `initialFocus`, else the dialog".
- `InlineAlert`'s dismiss has the same gap. It does not fall out of this
  design, so it stays a follow-up.

### Release

One changeset, `"@handamade/psi-react": minor`: part 6 is breaking under
D150's rule. It names all seven fixes in consumer language, and the breaking
one first.

**Amendment, 2026-12-01 (implementation reviews).**

- The close listener forgets the element only when it is closed
  (`if (!el.open) forgetModal(el)`): a stale `close` event after a reopen must
  not drop the live modal.
- The rescue seeds the held element from the active element when its effect
  starts, because the open effect focuses first.
- The rescue's hand-back is deferred one microtask, so a widget's own rescue
  inside the dialog (`Menu`, a nested `Dialog`) runs first; `handBackFocus`
  then finds focus not lost and does nothing.
- The discriminating scroll-lock test is sibling dialogs removed in one
  commit; nested removal already restored the lock in order.

## What changes

| File | Change |
| --- | --- |
| `packages/react/src/Dialog/Dialog.tsx` | parts 1–7; JSDoc on the component (the `Changed in 0.41.0` sentence and the rescue), `closeOnEscape` (an open popover takes Escape) and `initialFocus` (also the rescue target) |
| `packages/react/src/Dialog/modalStack.ts` | new, part 3 |
| `packages/react/src/Dialog/escape.ts`, `escape.test.ts` | new, part 1 |
| `packages/react/src/Dialog/useFocusRescue.ts` | new, part 7 |
| `packages/react/src/Dialog/Dialog.stories.tsx` | the outside-close harness gains a nested dialog for the real-browser stack case; its closed render is unchanged |
| `packages/react/docs/Dialog.md` | regenerated |
| `packages/react/src/internal/scrollLock.ts` | new, part 5 |
| `packages/react/src/internal/scrollLock.test.ts` | new: counting, out-of-order releases, a release called twice |
| `packages/react/src/a11y-meta.ts` | Dialog's Escape row: an open light-dismiss popover inside takes Escape first; a note on the focus rescue |
| `packages/docs/guides/focus.mdx` | the `Dialog` row in "Rescues inside a widget"; "a `Menu` or `Dialog` focusing its first control on open" stays in "Not covered" |
| `packages/react/src/Dialog/DialogHardening.test.tsx` | new, see Testing |
| `apps/storybook/vr/dialog-*.interaction.spec.ts` | the real-browser spec from the other session gains the cases below |
| `.changeset/d152-dialog-hardening.md` | minor, as above |

No token or CSS changes, and no new stories. No VR baseline changes: the
harness story's closed render is unchanged and no story renders an
open dialog in a state these parts touch, and the focus ring on a focused
`<dialog>` already exists.

## Testing

Every new test is written to fail first on `main`.

**jsdom**, `DialogHardening.test.tsx`, against the D149 stand-in in
`vitest.setup.ts` (its `close` event is a later task, as in browsers):

- **Activity (2):** render open inside `<Activity mode="visible">`, switch to
  `"hidden"`, run timers, switch back to `"visible"`. The dialog is open
  again. Then `ref.current.close()` reports `onClose("external")` once.
- **Stack (3):** two open dialogs. Close the top one with
  `ref.current.close()` and, before its `close` event, dispatch an Escape
  keydown on `<body>`. It is prevented and reports `"esc"` on the lower
  dialog.
- **Suspense (4):** a dialog open inside a shown `<Suspense>` boundary whose
  sibling suspends without a transition. The dialog closes while the fallback
  shows, and the body is not scroll-locked. On resolve, the dialog is open
  again, with `initialFocus` focused.
- **Scroll lock (5):** two nested open dialogs removed in one commit restore
  `body.style.overflow` to `""`. One dialog closing while the other stays open
  keeps it `"hidden"`.
- **Handlers (6):**
  - A consumer `onClick` is called, and a backdrop click still reports
    `"backdrop"`; one that calls `preventDefault()` stops the report.
  - A consumer `onCancel` is called, the `cancel` event is still prevented and
    `"esc"` is reported; one that calls `preventDefault()` stops the report
    but not the prevention.
- **Rescue (7):**
  - Removing the focused button moves focus to `initialFocus`.
  - Without `initialFocus`, focus goes to the dialog.
  - An `initialFocus` that is itself the removed button falls back to the
    dialog.
  - Focusing another element in the same commit is left alone.
  - Disabling the focused button moves focus the same way.
- **Popover (1)** in jsdom covers only the fallback: with no `:popover-open`
  support, Escape behaves as today.

**Real browser**, Chromium, in the Dialog interaction spec, against existing
stories with fixtures injected through `page.evaluate`, so no new stories and
no new baselines:

- **Popover (1):** inject `<div popover>` with a button into the open dialog
  and show it. Escape closes the popover and leaves the dialog open, with no
  `"esc"` reported. A second Escape closes the dialog. With focus on `<body>`,
  the same holds.
- **Rescue (7):** focus a footer button and remove it. Focus lands on the
  dialog, and Escape still reports `"esc"` through the dialog's own handler.
  Disabling the focused button lands focus in the same place.
- **Stack (3):** open the nested pair, close the top one with `close()`, and
  press Escape at once with focus on `<body>`. The lower dialog reports it and
  stays open until it is told to close.

Existing `Dialog`, `DialogFocusReturn` and `DialogOutsideClose` tests must
pass with **no edits**. A test that needs editing is a finding to report, not
something to adjust quietly.

Gates: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`. `pnpm vr` runs in CI only.

## Not in scope

- **A non-Psi modal on top of a Psi dialog.** The body-Escape listener cannot
  see it, because the top layer's order has no API. Nothing asks for it.
- **`Tooltip` inside a Dialog.** Its document listener hides the tooltip on
  Escape without preventing it, so the same Escape also closes the dialog.
  That is `Tooltip`'s behaviour, not `Dialog`'s, and it is tracked elsewhere.
- **`InlineAlert`'s dismiss**, which drops focus the same way part 7 fixes in
  `Dialog`. A follow-up.
- **`form.getAttribute` clobbered by a control named `getAttribute`.** Noted
  by the D149 review; it is not one of the seven, and nothing has hit it.
- **Reporting the rescue through a prop.** D147 keeps rescues prop-free.

## Follow-ups

- `InlineAlert`: rescue focus when its dismiss removes the focused button.
- A focused control that is moved (re-ordered) rather than removed is not
  rescued.
- Nested open dialogs revealed by Suspense/Activity, or mounted open in one
  commit, reopen inner-first, so the outer ends on top.
- A Suspense/Activity hide reports `onFocusReturn` reason "unmount" for a
  dialog that later comes back.
- A widget rescue that runs later than a microtask (for example a Pagination
  page change applied in a transition) loses to the Dialog's rescue.
- The popover check sees only light-DOM descendants of the dialog.
