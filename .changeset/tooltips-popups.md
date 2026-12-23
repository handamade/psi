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
- `Tooltip`: the `role="tooltip"` element is a `popover="manual"` in the top layer, 4px larger than the bubble on every side, and the bubble is a `<span>` inside it. That edge takes presses. An ancestor's `z-index`, `overflow` and `transform` no longer reach it. In a jsdom test that polyfills the Popover API, find it with `{ hidden: true }`.
- `Tooltip`: a press outside the hint hides it, also when focus stays on the trigger.
- `Tooltip`: the hint closes when its trigger scrolls out of view.
- `Tooltip`: the Escape that hides a hint has its default prevented when your handlers get it, so a `Dialog` around it closes on the next Escape. A handler of yours that closes something on Escape should skip a prevented key. An open `Combobox`, or `Menu` with focus in it, still closes on the same Escape.
- `Tooltip`: what the browser does on Escape waits for the next one too, while a hint shows: closing a native `<dialog>` or a `popover="auto"` of yours, or clearing a search input.
- `Tooltip` on a `Menu`'s trigger inside a `Dialog`: after Escape closes the menu, focus returns to the trigger and its hint shows, so the `Dialog` closes one Escape later than before.
- `Tooltip`: the wrapper around the trigger gets an inline `anchor-name` while the hint shows.
- `Tooltip`: `aria-describedby` on the trigger keeps the trigger's own ids, with the tooltip's added while it shows.
- `Tooltip`: any `aria-*` given to it goes to its trigger, so a `Menu` whose `trigger` is a `Tooltip` now has `aria-haspopup`, `aria-expanded` and `aria-controls` on the button.
- `PointTooltip`: the Escape that calls `onDismiss` has its default prevented when your handlers get it, so a `Dialog` around the plot closes on the next one. Close the tooltip in `onDismiss`. `BarChart` and `LineChart` pass it: while a category is active, a `Dialog` around the chart closes on the second Escape.
- `PointTooltip`: the bubble moves when the plot changes size, without a render.
- `Menu`, `Combobox`: the popup has one more class. Nothing looks or behaves differently.
