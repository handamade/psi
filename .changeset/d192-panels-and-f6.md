---
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

Panels that come back at the size they had, F6 that goes on from where you are, and hidden parts that stay hidden (D192).

- **`Split`: Enter brings back the pane that is collapsed**, also when both can collapse, and after a drag at the size it had before the drag.
- **`Split`: a drag ends when it should**: when the browser takes the pointer away, or no button is down. The whole page shows the resize cursor and selects no text meanwhile, and `onSizeChange` never gets the same value twice in a row.
- **`valueText` on `Split`** replaces the handle's "55%" and "Collapsed", for another language or to name the pane. `words.Split.valueText` on `PsiProvider` sets it for a whole app.
- **F6 goes to the next region from anywhere in the page**: from a `Split`'s handle to the pane after it. It passes over what is `inert` or not visible, only a modal dialog, or a sidebar lying over the page, stops it, and it finds focus inside a web component.
- **A group in the icon rail says it is closed**, since its entries are not drawn there, and open again when the sidebar opens.
- **A closed part stays closed** when your own CSS sets `display` on it: `AppShell`'s sidebar, a `NavGroup`'s list, `Combobox`, `Menu`, `TabPanel`, `Dialog`, `SegmentedControl`, `Pagination`'s other form, the arrow of a `TabList` that fits, and the hidden input of `FileTrigger`.
- **`Split`'s examples** name each pane by its visible heading, and the one that stores its size loads at that size without a jump.

**Upgrade notes:**

- `Split`: Enter after a drag that collapsed a pane restores the size from before the drag. It restored a size near the pane's minimum.
- `Split`: with both panes `collapsible` and the second collapsed, Enter restores it. It collapsed the first.
- `Split`: a pointer move with no button down ends a drag. A test that drags with events of its own must set `buttons: 1` on its moves.
- `Split`: during a drag `onSizeChange` no longer repeats a value to an app that ignores it.
- `AppShell`: F6 with focus outside every region goes to the next one in the document. It went to the first.
- `AppShell`: F6 passes over a region that is `inert` or not visible, and works while a `<dialog>` that is not modal is open.
- `NavGroup`: in the rail a group with `open` has `aria-expanded="false"` and a `hidden` list. Pressing it there opens the sidebar.
- `AppShell`, `NavGroup`, `Combobox`, `Menu`, `TabPanel`, `TabList`, `Pagination`, `Dialog`, `SegmentedControl`: a `display` in your own CSS no longer shows a closed part.
- `FileTrigger` and `NumberInput`: a hidden element inside them has `style="display: none"`.
