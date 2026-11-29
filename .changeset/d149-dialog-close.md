---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

D149: `Dialog` now notices when something else closes it. A `<form method="dialog">` submit inside it calls `onClose("form")`, with the submitter's value on the element's `returnValue`. Any other close it did not make, such as your code calling the element's `close()`, calls `onClose("external")`. If you leave `open` true, the dialog reopens, so `open` stays the only source of truth. Before, the dialog closed silently, `open` stayed true and the page stayed scroll-locked. Escape is now handled on keydown and always prevented, so a second Escape no longer closes a dialog that has `closeOnEscape` off. An Escape an open `Menu` inside the dialog handles is left to the menu. New: a `description` prop renders supporting text under the title and wires it to `aria-describedby`, keeping any `aria-describedby` you pass. A dialog with no `title`, `aria-label` or `aria-labelledby` warns in development. New type `DialogCloseReason`, and the token `--psi-dialog-description-fg`. **Breaking:** `onClose`'s reason gains `"form"` and `"external"`, so an exhaustive `switch` on it needs two more cases.
