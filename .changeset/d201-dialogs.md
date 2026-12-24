---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

Dialogs whose title and actions stay in place, two more widths, and a closing animation (D201).

- **Only the body of a `Dialog` scrolls**, in a centred dialog and in a drawer. The title, the close button and the `footer` stay in view, and a line shows at an edge with more content beyond it. The body can be scrolled with the keyboard. In a very low window, as at 400% zoom, the whole dialog scrolls, as before.
- **`width={960}` and `width={1200}`**, for a table or two columns. The dialog keeps 16px free on each side of the window, and the description and each `<p>` directly in the body stop at 640px (`--psi-dialog-text-max-width`).
- **A closing animation**: a centred dialog fades out and a drawer slides out. `onClose`, the return of focus and the page do not wait for it, and it is gone under reduced motion. It shows in Chrome and Edge 135 and later; other browsers close the dialog at once, as before.
- A drawer slides from and to its own edge in right-to-left pages too.

**Upgrade notes:**

- `Dialog`: a long centred dialog no longer scrolls as a whole, and a long drawer no longer scrolls its title and footer away.
- `Dialog`: `children` are inside three more `<div>` elements. A DOM snapshot changes, and so does a selector that expects them directly in the panel.
- `Dialog`: a body that scrolls is a tab stop, with `role="group"` and the dialog's name.
- `Dialog`: with focus on the close button or in the footer, the arrow keys no longer scroll a long dialog. Tab to the body first.
- `Dialog`: what does not fit side by side in the footer takes a second line. Text beside a button used to get narrower first, and the dialog then scrolled sideways.
- `Dialog`: in Chrome, a long drawer puts the first focus on its first control. It was on the drawer's panel.
- `Dialog`: an element with `position: absolute` in the body is placed against the body, not against the dialog.
- `Dialog`: in a body that scrolls, a popup that is not on the browser's top layer, such as another library's date list, is cut at the body's edge. Psi's own popups are not.
- `Dialog`: the dialog element and a drawer's panel no longer scroll, so `scrollTo()` on the ref does nothing and `onScroll` does not run. The body that scrolls is `ref.current.querySelector("[data-psi-dialog-body]")`.
- `Dialog`: in Chrome and Edge a dialog stays visible for 200ms after `open={false}`. It is inert, and focus is back at once. A browser test that checks right after closing must wait until the dialog is hidden.
- `Dialog`: in a right-to-left page a drawer slides in from its own edge. It came across the page.
