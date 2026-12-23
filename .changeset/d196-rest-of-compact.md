---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
"@handamade/psi-mcp": minor
---

The rest of compact density, and a guide for keeping a person's theme and density (D196).

- **Every part of Psi with a size or padding of its own now follows `data-psi-density="compact"`**: `FieldStack`, `Grid`, `Tag`, `StatusTag`, `Combobox`, `Dialog`, `Menu`, `Banner`, `InlineAlert`, `Toast`, `NavTree`'s inline padding with the icon rail, and the charts. A dense screen no longer passes `size={20}` to each tag. A `size` or a `gap` you pass still wins, and everything a person presses still answers to 24 by 24 pixels.
- **`Combobox` is 24px in compact**, with `multiple` too, beside the inputs that were already 24.
- **Charts in compact** have a 12px title, less room for the axes and 24px table rows. The chart keeps the height you give it, so the plot is larger.
- **New guide, Remember theme and density**: the script that sets both before the first paint, one module that stores a change and follows the app's other windows, and a control with a "System" choice. It is code to copy; Psi still stores nothing.

**Upgrade notes:**

- Outside compact density nothing changes size. The notes below up to `Chart tables` are for screens with `data-psi-density="compact"`.
- `FieldStack` with no `gap`: 16px between fields, not 24.
- `Grid` with no `gap`: 12px, not 16.
- `Tag`: 20px tall with 6px at each side, not 24 and 8.
- `StatusTag` with no `size`: 20px tall, not 24.
- `Combobox` with no `size`: 24px tall with 12px text, not 32 and 14. Its list has 12px text and 28px options. With a `size`, its Tags are 20px.
- `Dialog`: 16px padding, a 14px title and less space between its parts; its close button is 24px.
- `Menu`: items are 28px tall with 12px text, not 36 and 14.
- `Banner`, `InlineAlert`, `Toast`: 8 by 12 padding, not 12 by 16; the close button is 24px. A toast follows the density where its region stands, so set the density on `<html>`.
- `NavTree`: 8px beside an entry's label, not 12. An `AppShell` icon rail is 44px wide, not 52, and a `NavBar` with `brandAlign="sidebar"` lines up with it.
- Charts: the title is 12px, a `Stat`'s figure is 18px, the axes and gaps take less room.
- Chart tables: `data-size` on a chart's table reads `default`, not `32`, in both densities. Its rows are 32px, or 24px in compact.
- `BarChart`, `LineChart`: two more hidden, empty `<span>` elements in the plot, one with `data-psi-chart-layout`. A DOM snapshot changes.
- `Combobox`, `StatusTag`, `FieldStack`, `Grid`: the generated class name differs when the prop is left out. `Combobox`'s `data-size` still reads `32` then.
- Tokens: `--psi-dialog-title-font`, `--psi-chart-title-font` and `--psi-nav-tree-item-padding-inline` are now set again at an element with `data-psi-density`. A value of your own above that element stops there: set it on the element, or inside it.
- `@handamade/psi-charts` needs `@handamade/psi-tokens` 0.47.0 or later.
