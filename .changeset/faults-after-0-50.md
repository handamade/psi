---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
---

Small faults left from 0.50.0 (D239).

- **`Tabs`**: a list keeps its tab stop when the disabled tab that had it goes away, or is a router's link that comes back to life. The *Tab* key passed such a list by until the selection moved.
- **`Tabs`**: `--psi-tabs-gap` is the space between two tabs, 4px as before.
- **`useGridKeys`**: with `tile`, the box around one tile, *Tab* goes from a field to the buttons of the same tile. A new guide, "Arrow keys between tiles", has the whole of it.
- **`Table`**: `lastColumnFills` gives the last column the width that is left beside `resizableColumns`, where it would stay empty.
- **`Table`**: `--psi-table-row-bg` is a colour that a transition can fade, pinned cells included.
- **`Table`**: the guide shows widths that follow the density in a table whose columns people resize.
- **`Price`**: in a buy or a sell button the two large digits are in the page's text colour, so that they stand out. `pipColor="price"` keeps them in the label's colour, and `pipColor="text"` does the same for a price anywhere. The tokens are `--psi-price-buy-pip-fg`, `--psi-price-sell-pip-fg` and `--psi-price-pip-fg`.
- **`CandlestickChart`** takes `labels`, as the other charts do. `LineChart` and `BarChart` use the one for `x` too, over the first column of their table.
- **`AppShell`**: a development warning when the theme sets the frame's tokens under the names this shell does not read.
- **`Skeleton`**: `data-psi-skeleton` is a name to rely on, and `data-lines` says how many lines it draws.
- **`IconBanknote`**, for money and payments.
- **The `app-shell` pattern** keeps the sidebar's state with `useAppShellSidebar`, so it starts closed on a phone.
- **`NavBar`**'s page says which focus rings `data-psi-theme` on the bar does not reach.
- **Themes of your own**: the gate holds the success, warning and danger text on the frame's main surface, `--psi-app-shell-frame-main-bg`.

**Upgrade notes:**

- `Tabs`: a list whose disabled tab held the tab stop gives it back to the selected tab when that tab goes away or turns into a link again. It had none.
- `Table`: `--psi-table-row-bg` takes a colour only. A gradient or an image, which showed on cells that are not pinned, is ignored. Put it on the cells' own `background`.
- `LineChart`, `BarChart`: a `labels` entry for the `x` column now heads the first column of the Table view. It was ignored.
- `Price`: in a `buy` or a `sell` `Button` the two large digits change from the label's colour to the page's text colour, and have a `<span>` of their own. Pass `pipColor="price"` to keep the colour. A theme made with `buildThemeCss` that sets `button-buy-fg` or `button-sell-fg` keeps its label's colour on that side. An app that gives the button a strong fill in its own CSS sets `--psi-price-buy-pip-fg` and `--psi-price-sell-pip-fg` to `currentColor` beside it.
- `Skeleton`: a text skeleton has `data-lines`.
- `AppShell`: a warning in development when a theme sets `--psi-app-shell-main-bg` and its two partners for a shell with `frameTheme`, or the `-frame-` ones for a shell without. It changes nothing on the page.
- Themes of your own: `buildThemeCss` can return a new `contrast` warning, when a status colour misses 4.5:1 on `--psi-app-shell-frame-main-bg`. The build still passes.
