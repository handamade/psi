---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

Buttons and shared utilities (D179).

- **A disabled button that keeps focus.** `aria-disabled="true"` on `Button` and `IconButton` now looks like `disabled`, stays in the tab order, and blocks the press by pointer, Enter, Space or a form's submit. With `href`, the link stays in the tab order and leads nowhere. **Changed:** it had no look of its own before, and `onClick`, a submit and an `href` still worked. Move a handler that must run to `onClickCapture`.
- **`.psi-focus-ring` and `.psi-focus-ring-inset`** draw Psi's focus ring, and nothing else, on an element Psi did not write.
- **`.psi-popup`** draws the surface of `Menu` and the `Combobox` popup on a popup of your own. New tokens `--psi-popup-bg`, `-fg`, `-border`, `-radius`, `-padding` and `-shadow` restyle every popup at once, `-fg` being the text of Menu's items and Combobox's options too; `--psi-menu-padding` and `--psi-combobox-popup-padding` are new aliases. Nothing Psi draws changes.
- **`Menu` is named by its trigger** when you pass neither `aria-label` nor `aria-labelledby`, and the MCP's `check` no longer asks for one. `Menu` gives the trigger's element an `id` when it has none.
- In forced colours, `.psi-control-input` and `Combobox` no longer draw a second focus ring inside the control's own.
- The docs say that Enter in a field presses a form's first submit button, and how to stop `Button`'s colour transition on live content: `--psi-motion-feedback-duration: 0s`.

**Upgrade notes:**

- `Button` and `IconButton`: `aria-disabled="true"` looks disabled and blocks the press: no `onClick` on it or on a React parent, no submit, no navigation. With `href`, the link loses its `href` and has `role="link"` and `tabindex="0"`.
- `Menu`: has `aria-labelledby` pointing at its trigger when you give it no name, and the trigger's element gets an `id` when it has none.
- `Menu`: the arrow keys do nothing on an `aria-disabled` trigger.
- `Combobox` and `.psi-control-input`: one focus ring in forced colours. There were two.
- MCP `check`: no longer asks for a name on `Menu`.
