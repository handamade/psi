# Dialog: closing, focus and two patterns (D177)

Date: 2026-12-22. Status: **Implemented** on branch `claude/d177-dialog-89013e`.

Provenance: requests against `Dialog` collected from consumer apps, an eval run
and the follow-up lists of D101, D117, D147, D149, D152 and D157. Each claim was
read again in the source at `03b3de83` (0.45.0 plus D170 to D172).

D177 was free on 2026-12-22: no spec, branch or changeset names it, on `main`
or any remote branch. **Check it again when the PR opens.**

## What's wrong today

**Closing**

1. An Escape from a node that the DOM, not React, put inside the dialog (an
   editor or a widget that moves its element there) is missed. The dialog's
   `onKeyDown` follows the React tree, and the document listener acts only for
   `<body>` and `<html>`. The browser then makes its own close request.
   Psi answers that through `cancel`, but cannot always stop it, so a dialog with
   `closeOnEscape` off can be closed.
2. A press that starts inside and ends on the backdrop counts as a backdrop
   click: the browser fires that `click` on the common ancestor, which is the
   `<dialog>`. Selecting text in a field can close the dialog.
3. Psi counts its own `close()` calls and takes one off the count for each
   `close` event. Where `close()` fires no event, as in some test stand-ins,
   the count never goes down and the next real outside close is swallowed.
4. Nested dialogs that open in one commit, or come back together from Suspense
   or `<Activity>`, open inner first, because React runs a child's effects
   first. The outer one ends on top. The reverse also goes wrong: React runs
   the parent's cleanup first, so an outer dialog closes while the inner one
   still makes the page inert, and focus never gets back to the opener.

**Focus**

5. The focus rescue (D152) reports to nobody, so an app that has a better
   place for focus cannot take part.
6. It waits one microtask. A widget or an app that moves focus from an effect
   runs later and finds focus already moved.
7. A focused control that is re-ordered stops being watched. React focuses it
   again after the move, but the `focusout` handler's microtask then forgets
   it without checking that. If it is removed later, focus drops to `<body>`.
8. `onFocusReturn`'s `"unmount"` also fires when Suspense or `<Activity>` hides
   a dialog that will come back, and the docs do not say so.
9. The docs do not say where focus returns when a `Menu` item opens a `Dialog`.

**Labels, forms, size, patterns**

10. The close button's name ("Close dialog") and `Banner`'s ("Dismiss") are
    fixed English.
11. The docs do not say how a footer button submits a form in the body, and
    `initialFocus` takes a ref only.
12. A centred `Dialog` and the `Checkbox` box are content-box, so both grow
    with `--psi-border-width`. A `width={400}` dialog is 402px wide.
13. No pattern shows a value once and never again. `destructive-confirm` has
    no place for a reason, an acknowledgement or a refusal.

## This reopens two decisions

- **D147** kept rescues free of props: "A hook on the rescues. Reopen it if a
  consumer shows a case Psi's choice cannot serve." A consumer has: after a
  refused submission it moves focus to the form's first field, and the
  dialog's rescue gets there first. D177 reopens it **for `Dialog` only**. The
  rescues of `Menu`, `Pagination` and `CursorPagination` still take no handler:
  they move focus inside a widget Psi draws, while a dialog's content is the
  app's.
- **D152** repeated that ("Reporting the rescue through a prop. D147 keeps
  rescues prop-free") and deferred the rescue by one microtask. D177 replaces
  both. D152's rule stays: the rescue acts only when focus is still lost.

## Decisions

### D177: `Dialog` closes only on the presses and keys meant for it, reports its focus rescue, keeps nested dialogs in order, and gains two patterns

**1. Escape.** The document listener D149 added also acts when the event's
target is inside the dialog in the DOM. The other checks stay: Escape only, not
already prevented, not composing, this dialog topmost, no open native popover.

- It is the **same document listener**, not a native one on the `<dialog>`. That
  would run before React's handlers, so an Escape meant for an open `Menu` or
  `Combobox` would close the dialog too.
- It skips an event whose propagation was stopped (`event.cancelBubble`). With
  React rendered into `document` itself, React's listener sits on the same node
  as Psi's, and `stopPropagation()` does not stop a second listener there.

**2. Backdrop.** A native capture listener records where the last press began.
A click on the `<dialog>` reports `"backdrop"` only when that press began on the
`<dialog>` as well. A click with no press before it (a script, a test's
`fireEvent.click`) reports as before.

**3. Own closes.** The count moves to `modalStack.ts`, one record per `close()`.
A record is dropped when its `close` event arrives or, when none came, after two
animation frames, each followed by one task.

- **Why two frames.** Chromium delivers `close` at the start of a frame, before
  its animation-frame callbacks. A `close()` made there, by Psi reopening a
  nested dialog or by StrictMode's second effect run, has its own event in the
  frame after, while this frame's callbacks are still to come. One frame dropped
  the record too early, and the dialog was reported `"external"` and
  disappeared. The code review found this. The nested case is a Chromium test; StrictMode
  cannot be one, because Storybook builds production React.

- **Why not a plain timer.** Measured in Chromium 149, `close` is delivered with
  the next animation frame, and a `setTimeout(0)` set after `close()` can run
  before it. Dropping the record then would report Psi's own close as
  `"external"`.
- **Why not on show.** A late event from the previous close would then read as
  an outside close.
- An environment whose `close()` fires no event still swallows an outside close
  made within that time.

**4. Nested dialogs.**

- When a dialog opens and already contains open Psi dialogs, Psi closes those
  (topmost first), opens the outer one and its `initialFocus`, then opens the
  inner ones again with theirs. Nothing is reported for the inner ones. Closing
  them first lets each one remember the right element to return focus to.
- When a dialog is removed or hidden while open, it closes the open Psi dialogs
  inside it first, topmost first, so focus goes back step by step to the opener.
  Each still reports its own `"unmount"`.
- One of those inner dialogs may be rendered elsewhere in React and only placed
  inside the outer one in the DOM. Nothing runs its effects again, so the stack
  remembers it and reopens it when a dialog around it opens: the same one shown
  again, or a new one mounted in its place.

**5. The focus rescue.**

- It is reported through `onFocusReturn` with reason `"rescue"`.
  `event.target` is where Psi is about to put focus. Focusing another element
  in the handler takes over, and `preventDefault()` leaves focus alone. Unlike
  the other two reasons, this one runs before the move.
- It waits one animation frame and one task, then checks again that focus is
  still lost. An effect in the app or in a widget goes first.
- Only the topmost open dialog rescues or reports. If another one is on top when
  the wait ends, the rescue looks again once a dialog has gone.
- A control that is enabled again within the wait, and still has focus, keeps it.
- If the dialog closes during that wait, `onFocusReturn` still reports the
  close: focus was in the dialog when it was lost.
- **Changed in 0.46.0:** a handler typed for `"close" | "unmount"`, or an
  exhaustive switch, needs the new case. A handler that ignores `reason` now
  also runs for a rescue.

**6. A re-ordered control stays watched.** The `focusout` microtask forgets the
control only when it does not hold focus at that point. A control moved by code
outside React, which nothing focuses again, still looks like a blur and is not
rescued.

**7. `initialFocus` also takes a function** returning the element or null. It is
called on each open and at each rescue, so it can answer differently as the body
changes. It also serves an app that passes a ref through context, where lint
rules object to reading `.current` in render. **Changed in 0.46.0:** code that
reads `.current` from `DialogProps["initialFocus"]` must handle the function.

**8. Footer buttons and forms.** No new prop. The platform's `form` attribute
already does this: `<Button type="submit" form="rename-form">` in `footer`
submits `<form id="rename-form">` in the body, and Enter in a field uses it. It
is documented on `footer`, shown in a docs example and tested.

**9. `dismissLabel`** on `Dialog` (default `"Close dialog"`) and `Banner`
(default `"Dismiss"`), the name `Toast` uses (D117). On `Dialog` it names the
icon button; `closeLabel` replaces that button with a text one, and
`dismissLabel` is then unused.

**10. `border-box`** on `.dialog` and on `Checkbox`'s box. A centred dialog is
now exactly `width` px, 2px less than before. The `Checkbox` box is written as
18px, its real size today, so its pixels do not change. An app with its own
`border-box` reset had a 16px box and now gets the same 18px as everyone.

**11. Docs.** `"unmount"` also covers a hide by Suspense or `<Activity>`: React
runs the same cleanup for both and does not say which. The Focus guide gains "A
menu item that opens a dialog": `Menu` hands focus back to its trigger before
the dialog opens, so the trigger is the opener and focus returns there.

**12. Patterns.**

- **`reveal-once`** (new): a `Dialog` with no close button, no backdrop and no
  Escape, whose `description` warns that the value is shown once; a
  `DescriptionList` with the value and a `CopyButton`; one button to finish.
  Focus starts on the value. The result of the copy shows next to the button in
  a `role="status"` text.
- **`destructive-confirm`** wires `initialFocus` to Cancel, points
  `aria-describedby` at the consequence, so a screen reader hears it with focus
  on Cancel, and gains three optional parts in the body: an `InlineAlert` for a refusal that belongs to no
  field, a reason `Field` with a `Textarea`, and an acknowledgement `Checkbox`
  with its error.
- Both recipes announce **inside** the dialog. `showModal()` makes the rest of
  the page inert, and Chromium drops an inert live region from the accessibility
  tree, so an app-level `ToastRegion` is silent while a dialog is open. The
  refusal's `InlineAlert` takes `role="alert"` for that reason, although
  `InlineAlert` is otherwise not a live region (D86).
- `DescriptionItem` gains Psi's focus ring (`--psi-description-list-focus-ring`):
  `reveal-once` focuses one, and the browser drew its own ring there.
  The consequence stays in the body, at full size and colour. `description` would
  announce it too, but small and grey, and it is the sentence that matters most.
- A result that repeats changes nothing in a live region, so nothing is
  announced. Both recipes say when the caller must reset the value.
- The recipe format needs five additions for this:
  - `refs`: a ref the preset declares, bound as `{ref:key}`.
  - `ids`: an element id the preset generates with `useId`, bound as `{id:key}`
    on one node's `id` and on an `aria-*` prop. A fixed id would repeat when a
    page holds one confirmation per row.
  - `optional` on a node: a sentence saying when to add it. `preset` leaves such
    nodes out, so the plain confirmation stays short. A second preset,
    `presetWithOptional`, includes them.
  - `when` on a node: the name of a boolean input. The preset renders the node
    only when it is true.
  - `{input:key}` as text in a body slot, for a string input. The secret is a
    prop of the preset, not copy to paste in twice.
  - A recipe with optional parts is validated twice, with and without them.

### Release

One changeset, `"@handamade/psi-react": minor`, with `psi-tokens` minor for the
one new component variable and `psi-mcp` minor for the second preset on pattern
pages.

## Testing

Written first. Of the jsdom tests, those for new behaviour were seen to fail on
`main`; the rest are guards that pass on both:

- **jsdom** (`DialogClosing.test.tsx`): Escape from a node moved in by the DOM,
  in a control that stops it, and under a React root on `document`; press inside
  and release on the backdrop; an own close whose event never comes; the rescue's
  report, redirect and decline, and an effect that goes first; a control that
  lost and regained focus and is then removed; the function form of
  `initialFocus`; nested dialogs opened in one commit; `dismissLabel`.
- **Chromium** (`dialog-closing.interaction.spec.ts`), against a new harness
  story: the same Escape and drag with real input, focus return for nested
  dialogs, for a dialog opened from a menu, and for the footer button that
  submits a body form.
- Existing Dialog tests pass with no edits.

Gates: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`. `vr` runs in CI only; its baselines change for every centred `Dialog` story (2px narrower) and are added for the new stories.

## Not in scope

- A dialog portalled out of its outer one. Nesting is read from the DOM, so
  when one render opens both, the outer one lands on top, as before. `Dialog`
  needs no portal.
- A prop on the rescues of `Menu` and the paginations. See above.
- A press on the backdrop released inside the dialog. It still counts as a
  backdrop click.
- Two dialogs where the outer is told to close and the inner is left open. The
  app holds both `open` props.
- A popover open inside an inner dialog at the moment its outer dialog opens
  ends up under the inner one.
