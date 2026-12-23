# Toasts that wait for the reader (D190)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d190-toasts-396035`.

Seven small requests about toasts, the end of a row, and what is heard over another library's dialog. The owner
approved the scope and the first default below. D190 was checked free on `main` and every remote branch at spec time.

## What was there

1. **An error left after 5 seconds, and a toast with an action after 10.** Both are things to read and act on, and
   both left on a timer the reader could not turn off (WCAG 2.2.1). There was no time per toast and no way to say
   "never": `Infinity` handed to `setTimeout` fires at once.
2. **One flag paused the timers for the pointer and for the keyboard.** Moving the pointer off the stack started them
   again while the keyboard was still in a toast.
3. **A tap on a toast's plain text** focuses the region, which has `tabindex="-1"` (D136), and focus paused the timers.
   They stayed paused until the user tapped elsewhere. With a mouse the pointer's leaving hid this: it started the
   timers again, because of 2. **A toast dismissed with the mouse** left every timer paused for good: the browser does
   not report that the pointer left an element that is gone.
4. **A burst pushed toasts out unseen.** A consumer app raised 20 in a second: 3 stayed, 17 went, errors included.
5. **The docs said the region "is not focusable"** in one place and that it can take focus in another.
6. **`Dialog`'s text "Close" button, and a filled action at the end of a toast with no X,** ended 12px before the
   padding. D176 moved the X and the ghost action only.
7. **Another library's native modal over a Psi `Dialog`** made that dialog inert, and the announcer went on writing
   there. So did a `<PsiProvider announce>` inside that modal, which is the way D180 gives for being heard there.

## Decisions

### D190: a toast that needs an answer waits for it

#### 1. How long a toast stays

| Toast | Default | Set it for all | Before |
| --- | --- | --- | --- |
| Plain: neutral, success, warning | 5 seconds | `duration` | the same |
| With an action | until dismissed | `actionDuration` | 10 seconds |
| `danger` | until dismissed | `dangerDuration` (new) | 5 seconds |
| `danger` with an action | the longer of the two | both | 10 seconds |

- **`show({ duration })` sets it for one toast,** and wins over everything.
- **`null` means no timer,** on `show()` and on all three props. A number longer than a browser can time (2^31 - 1 ms),
  `Infinity` included, means the same. It used to remove the toast at once.
- **The old times:** `<ToastProvider actionDuration={10000} dangerDuration={5000}>`.
- **An `action` that renders nothing** (`canUndo && <Button>` with `canUndo` false) is no action.
- **There is always a way out.** Every toast from `show()` has a dismiss button, and no option removes it.
- **Psi does not remove a toast when its action is pressed.** It cannot tell "Undo", which is over at once, from "Retry",
  which may fail again, or a link. The handler calls `dismiss(id)`. This matters more now that no timer clears it.
- `warning` keeps its timer: it reports something that went through. An app that disagrees passes `duration: null`.

#### 2. What pauses the timers

- **The pointer over a toast, and keyboard focus in the stack, each by itself.** Timers run when both are gone, with
  the time that was left.
- **Keyboard focus is what the browser would draw a ring for** (`:focus-visible`), or any focus in the stack once a
  key is pressed there. A click on text or on a button is not that: the pointer already pauses while it is there.
- **A removed toast cannot leave a pause behind.** The browser need not report that the pointer or focus left a node
  that is gone. The pointer is therefore followed on the page while it is in the stack, and focus is read again after
  each change to it.
- **A menu that a toast has put elsewhere in the page** belongs to the stack, for the pointer and for focus.
- Switching to another window does not end the keyboard's pause: focus is still in the stack.

#### 3. A burst

- **`show({ key })` replaces the toast on screen with the same key,** where it stands: new text, variant, action and
  options, and its timer starts again. It returns the same id. With no such toast, it shows a new one. Nothing carries
  over from the old options.
- A replacement whose politeness differs (progress that turns into an error) moves to the other half of the stack, as
  D64 groups it.
- **The limit pushes out only toasts with a timer,** oldest first, and never the one just shown.
- **Toasts that stay are all shown, past the limit if need be.** Two other answers were weighed. Dropping the oldest
  loses an error nobody has read. Holding new ones back until there is room hides an error while the screen looks as if
  there were none, and a "3 more" line is the start of an inbox, which is out of scope. A tall stack is plain to see,
  and `key` is how the app avoids it.
- **A stack taller than the window scrolls.** The region is as high as the window at most. This is on from the fourth
  toast, and in any window up to 480px high, which is also what a zoomed page looks like. Otherwise the region clips
  nothing, so the shadow of a short stack is as before. Three toasts of many lines each can still pass a taller window.
- **A new toast is brought into view** in such a stack, unless the pointer or keyboard focus is in it: an error off the
  screen would be as hidden as one held back. Someone reading the stack is not moved.
- **Guidance**, on the `useToast` page and in the live data guide: a toast is for what the user just did; a stream of
  events belongs in a list or a log on the page; merge a burst under one key, with the total in the text.
- **Speech:** a merged toast is said again when its text changes. Under a `PsiProvider` a new line from one toast
  replaces the one that waits (D180). Without one the browser queues each change, so merge before showing.

#### 4. The end of a row

- **`Dialog closeLabel`:** the label ends where the padding starts. The button's box reaches 12px at most into the
  padding, as a ghost action's does (D176). Without a title it is at the end, not the start, as the X is. Its height
  and its distance from the top do not change.
- **A filled action at the end of a toast with no X** ends at the padding, by its box. It was 12px before it, beside an
  empty column. Only a toast composed by hand can have no X.

#### 5. The announcer over another library's modal

- **While a Psi `Dialog` is open, the lines go to the modal that is really on top.** When that is another library's
  native `<dialog>`, a hidden pair of regions goes at its end, in an element of Psi's own.
- **A provider inside that modal speaks where it stands,** as D180 meant.
- **Which one is on top:** everything under a modal is inert and cannot hold focus, so the modal that holds focus is it.
  With focus nowhere, a modal that was already open when the Psi dialog opened is under it, and any other is over it.
- Nothing tells Psi that another library's modal opened or closed. It looks when a line is due. If the place has changed, the
  regions move and the line waits its 100ms again, so it is written about 200ms after it was asked for. Psi's
  hidden element stays in that modal until the next line finds another on top, or Psi's dialog closes.
- **Not covered, and documented:** a `<dialog>` inside a shadow root, which the page cannot see; and another library's
  modal with no Psi `Dialog` under it, where D180's answer stands: a `<PsiProvider announce>` inside it.

#### 6. The docs

The region is "not a Tab stop". It can take focus from script, as the last place for a removed toast's focus (D136).

## Out of scope

A history or an inbox, positions, new variants, a key that moves focus to the stack, a cap on what a burst says without a
`PsiProvider`, and right-to-left work.

## Verification

- Unit: each default and override, `null`, `Infinity`, the two pauses, keys, the limit; which modal is on top.
- In a browser (`toast-timers.interaction.spec.ts`), with the page's clock held: a click on text and on a button,
  the pointer leaving while the keyboard stays, a toast removed under the pointer, a burst of 20 with an error in it, a
  stack taller than the window. `close-button.interaction.spec.ts`: both ends, in both directions.
  `announcer.interaction.spec.ts`: Chromium's accessibility tree with another modal over a Psi dialog.
- `vr`: `Dialog`'s text close button changes; one story is new, `Toast` with a filled action.
