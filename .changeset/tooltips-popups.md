---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Tooltips are no longer cut off (D186). `Tooltip` is in the top layer, so a scrolling or clipping box around its trigger does not hide it. It opens on the opposite side when there is no room, slides to stay in the window, and wraps text wider than the new `--psi-tooltip-max-width` (280px). `placement` also takes `"start"` and `"end"`, which mirror in right-to-left; `"left"` and `"right"` stay where they are.

Escape closes a `Tooltip` or a `PointTooltip` and not the `Dialog` around it. A `Tooltip` adds to its trigger's `aria-describedby` instead of replacing it, and around a `Menu`'s trigger it no longer drops `aria-haspopup`, `aria-expanded` and `aria-controls`. `PointTooltip` stays inside its plot when the plot changes size.

**Upgrade notes:**

- `Tooltip`: the hint opens on the opposite side of its trigger, or slid along it, where it used to run out of the window.
- `Tooltip`: text wider than 280px, padding included, wraps. It was one line of any length.
- `Tooltip`: the `role="tooltip"` element is a `popover="manual"` in the top layer, 4px larger than the bubble on every side, and the bubble is a `<span tabindex="-1">` inside it. An ancestor's `z-index`, `overflow` and `transform` no longer reach it. In a jsdom test that polyfills the Popover API, find it with `{ hidden: true }`.
- `Tooltip`: a press outside the hint hides it, also when focus stays on the trigger.
- `Tooltip`: Escape while a hint shows reaches no other handler on the page, so a `Dialog` around it closes on the next Escape. On the trigger of an open menu the key still reaches the menu.
- `Tooltip`: `aria-describedby` on the trigger keeps the trigger's own ids, with the tooltip's added while it shows.
- `Tooltip`: any `aria-*` given to it goes to its trigger, so a `Menu` whose `trigger` is a `Tooltip` now has `aria-haspopup`, `aria-expanded` and `aria-controls` on the button.
- `PointTooltip`: Escape while it is open with `onDismiss` reaches no other handler on the page. Close it in `onDismiss`.
- `PointTooltip`: the bubble moves when the plot changes size, without a render.
