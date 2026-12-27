---
"@handamade/psi-react": minor
---

Small faults (D227).

- **`Dialog`**: *Escape* that closes a native `popover` of your own inside it no longer closes the dialog too, in WebKit on Linux when the page is busy.
- **`Dialog`**: a key pressed just after it closed goes to the page. In Safari's engine the closed dialog could still take *Escape* and call `onClose` again.
- **Typing Japanese, Chinese or Korean in Safari**: the *Escape* that drops a word no longer closes the `Dialog`, the `Popover`, the tooltip or the sidebar around the field.
- **`Menu`**: a router's link that turns disabled keeps the focus, also when an item above it goes away at the same moment.
- **`Tab`**: a router's link that has the focus and stops being disabled is still the tab stop of its list. The list had none.
- **`Count`**: an `attention` count keeps its height in a row that stretches its items.
- **`TableCell` and `DescriptionItem`**: in a struck one with several tags the line no longer runs through the spaces between them.
- **`Tooltip`**: new versions of Chrome no longer log a warning about an outdated CSS value on every page.

**Upgrade notes:**

- `Count`: with `tone="attention"`, in a flex row or a grid of your own that stretches its items, it is 16px tall and at the start of the row. It was as tall as the row. Set `block-size: auto` on it to get that back.
- `TableCell`, `DescriptionItem`: a struck one that holds only `Tag`, `StatusTag` and `Count` has `text-decoration-line: none` in its `style`. The parts keep their lines, and it keeps the class `psi-struck`.
- `Dialog`: a key pressed after it closed, while the browser still has the focus in it, is no longer prevented and does not call `onClose`. A test of yours that replaces `showModal` with a function that does not set `open` gets no `onClose` for *Escape*: set `open` in it.
- `MenuItem`: a router's link in it always gets a `ref`. It got one only when you gave one.
- `Dialog`, `Popover`, `Tooltip`, `PointTooltip`, `AppShell`, `Toast`: a key with `keyCode` 229 belongs to the input method and is left alone. A test of yours that sends *Escape*, F6 or F8 with that code gets no reaction.
