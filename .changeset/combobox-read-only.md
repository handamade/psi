---
"@handamade/psi-react": minor
---

`Combobox`: `readOnly` holds the value. The list does not open, the chevron is off, and there is no clear button and no remove button on a Tag. The text can be focused, selected and copied, the Tags' too, and a form still submits the value. Before, `readOnly` stopped only typing, and everything else still changed the value.

**Upgrade notes:**

- `Combobox`: one that already has `readOnly` no longer opens its list, its chevron button is disabled, and its clear button and its Tags' remove buttons are gone, so each Tag is narrower. No key and no blur changes the value or the text. Enter submits a form, and Escape reaches a parent such as a `Dialog`.
- `Combobox`: one made `readOnly` while its list is open closes it and calls `onOpenChange(false)`, and an unfinished edit goes back to the picked label.
