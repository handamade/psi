---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
"@handamade/psi-mcp": minor
---

Known faults fixed: contrast, forced colours, the app frame, long notifications and narrow layouts (D207).

- **A solid neutral `Tag` and `StatusTag` can be seen everywhere.** They had the colour of a hovered table row, and vanished on one.
- **A key that goes to the notifications.** F8, while there is one. `focusKey` on `ToastProvider` or `ToastRegion` is another key, such as `"Alt+T"`, or `null` for none.
- **A stack of long notifications scrolls** when it is taller than the window, whatever their number.
- **F6 says where it landed**: "Header" and "Sidebar", or your words in `words.AppShell.headerLabel` and `sidebarLabel`.
- **`Split`**: `groupLabel` names the whole split. A `minSize` that is no whole number from 0 to 50 warns in development, with the one that is used.
- **Fixed, contrast:** the label of an `accent-subtle` button reads at 4.5:1 when hovered and pressed. Links and errors in an alert do in every generated theme, and the build now checks both, with a pressed `danger` menu item. In forced colours every `Tag` has an edge, the menu item under the pointer stands out, and a disabled `Select` is not faded twice.
- **Fixed, app frame:** under another library's native dialog in a shadow root, F6 does nothing, and Escape closes the dialog and not the sidebar that lies over the page. An icon rail hides its names inside a dialog or a popover.
- **Fixed, layout:** a `NavBar` in a narrow part of a wide window wraps. A `RadioGroup` in a scrolling box no longer makes the page longer. `--psi-space-0` works inside `calc()`. A chart of a fixed width that a server drew does not move when React takes over.

**Upgrade notes:**

- `Tag`, `StatusTag`: the background of the solid `neutral` variant is a stronger grey, `--psi-fill-tint-neutral-strong`, and lets what is behind it through. It was `--psi-fill-neutral3`. An app that set `--psi-tag-neutral-bg` keeps its colour.
- Theme files: build them again. A dark one built with an earlier release takes the new grey from the light theme, and its solid neutral tag cannot be seen.
- `Button`, `IconButton`: the text of `accent-subtle` is a little stronger while hovered and pressed: darker in a light theme, lighter in a dark one. A theme that sets `button-accent-subtle-fg` keeps its label in every state. An app that sets `--psi-button-accent-subtle-fg` in CSS of its own sets `-fg-hover` and `-fg-active` as well.
- Themes built from a definition or a brand prompt: links and errors can be a little stronger in a generated theme. A theme you keep in a file builds as before, and may give new warnings about text in alerts and about neutral tags.
- `ToastRegion`, `ToastProvider`: F8 puts focus on the stack while it holds a toast. An app that uses F8 itself passes `focusKey`.
- `ToastRegion`: it can have the attribute `data-psi-tall`, and scrolls then.
- `AppShell`: the wrapper of the header or the sidebar has `role="group"` and an `aria-label` while F6 has focus on it.
- `NavBar`: under 320px of its own width it wraps its actions and grows, in any window. It then has the attribute `data-psi-small`.
- `Tag`: in forced colours it has an outline. `MenuItem` is in the system's highlight colour under the pointer, and so is the item of an open submenu.
- `Radio`: its `<label>` is `position: relative`.
- `--psi-space-0` is `0px`. It was `0`. Used as a plain number, for `flex-grow`, `order` or `z-index`, it no longer works: write `0`.
- `LineChart`, `BarChart`: HTML from a server for a chart with a fixed `width`, in compact density or with layout tokens of your own, stays blank until React runs, for 4 seconds at most.
- `Split`: a `minSize` that is a fraction or `NaN` warns in development. The size it uses is the same.
