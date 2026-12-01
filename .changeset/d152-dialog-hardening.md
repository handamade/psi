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
