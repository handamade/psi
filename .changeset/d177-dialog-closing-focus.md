---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

`Dialog` closes only on what is meant for it, and tells you when it moves focus. (D177)

**Fixed:**

- The browser can no longer close a dialog with `closeOnEscape` off when Escape is pressed in an element another part of the page moved into it.
- Dragging a text selection out of the panel no longer closes the dialog.
- Dialogs nested in the DOM and opened in one render stack in the right order, and focus goes back one dialog at a time when they close together. (A dialog portalled out of its outer one is not nested in the DOM. `Dialog` needs no portal.)
- The rescue waits for your own effects, so it no longer takes focus from a control you focus after a refused submission, and it still works after React re-orders the focused control.

**New:**

- `dismissLabel` on `Dialog` and `Banner` translates the name of the icon-only close button.
- The `reveal-once` pattern shows a secret one time, with a warning, a copy button and one way out.
- The `destructive-confirm` pattern starts focus on Cancel, links the consequence to the dialog so a screen reader hears it on opening, and has optional parts: a reason, an acknowledgement and a refusal from the server. Its page in the docs MCP has a second preset with all of them.
- A `DescriptionItem` you make focusable draws Psi's focus ring, through the new `--psi-description-list-focus-ring`.
- The docs no longer say that a toast raised while a `Dialog` is open is announced: the open dialog makes everything outside it inert, live regions included. Put a `role="status"` or `role="alert"` element inside the dialog instead.
- The docs show how a footer button submits a form in the dialog's body, and how focus moves when a menu item opens a dialog.

**Upgrade notes:**

- `Dialog`: `onFocusReturn` is also called with `reason: "rescue"`, while the dialog is still open, when the focused control inside was removed or disabled. If your handler should act only when the dialog closes, check `event.reason`. An exhaustive switch over `DialogFocusReturnReason` needs the new case.
- `Dialog`: `initialFocus` may be a function that returns the element, so code that reads `.current` from that prop must handle a function.
- `Dialog`: the rescue moves focus about a frame after the control is gone, so a test must wait for it.
- `Dialog`: `onCancel` no longer runs for an Escape in an element another part of the page moved into the dialog. Use `onClose`.
- `Dialog`: a click on the backdrop closes it only when the press began there.
- `Dialog`: dialogs nested in the DOM that close together return focus one dialog at a time.
- `Dialog`: when dialogs nested in the DOM open in one render, the inner one is on top. The outer one used to cover it.
- `Dialog`: a centred one is exactly `width` px wide. It was 2px wider.
- `Checkbox`: the box is 18px in an app that sets `box-sizing: border-box` on every element. It was 16px there.
- `DescriptionItem`: one you make focusable draws Psi's focus ring.
