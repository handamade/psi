---
"@handamade/psi-react": patch
---

`Field`: an error that comes when a control is left no longer takes the click from the button below it. A press on the button took the focus from the control, the error added a line, and the button moved away before the press ended, so the form was not sent. The message line now waits until the press ends. An app has nothing to change.

**Upgrade notes:**

- `Field`: when a mouse press or a tap takes the focus from a control in a `Field`, an error that comes, changes or goes because of it shows, and is announced, once that press ends, just after its click. Before, it showed while the button was still down. A click handler that looks for the new error's text on the page does not find it yet, though a submit handler does; the control's `aria-invalid` is there for both. With the keyboard, and in a test that makes its own events, such as one in jsdom, nothing changes.
