# @handamade/psi-mcp

## 0.50.0

### Minor Changes

- 59f1c94: A candlestick chart, and time axes that know trading days and hours (D224).

  - **`CandlestickChart`** draws the open, high, low and close of each step of time. A rise is hollow and a fall is filled, in the colours `data-psi-direction` sets, and an unchanged price is a dash, so nothing rests on colour. It has the same table view, arrow keys, tooltip, live prices and compact size as the other charts. 60 candles fit a tile 300px wide; with less than 4px for each, a candle is drawn as a line.
  - **A daily chart without its weekends:** `spacing="time" closed={[{ days: [6, 0] }]}`. Friday stands beside Monday, and a weekday without a price stays a gap. The axis names days, weeks, months or years, whichever fit.
  - **A weekly timetable for `closed`:** `{ from: "17:00", to: "08:00" }` is every night and `{ days: [6, 0] }` every weekend. The times follow the clock when it changes. A day off is `{ from: "2026-12-25", to: "2026-12-26" }`.
  - **`showTimeZone` in `formatValue` and `useFormat`:** "2 Mar 2026, 14:05 GMT". It was for a chart's column only.

  **Upgrade notes:**

  - `LineChart`, `BarChart`: `spacing="time"` on a column of days now puts each day at its own date, so weekends without rows are gaps. It was evenly spaced, with a warning in development. Leave `spacing` out to keep the days side by side.
  - `useFormat`, `formatValue`: `showTimeZone: true` in a format writes the time zone. It was ignored.
  - `@handamade/psi-charts` needs `@handamade/psi-react` 0.50.0 or later. Upgrade the two together: with the older charts package, a time with `showTimeZone` would name its zone twice.
  - `LineChartProps`, `BarChartProps`: `closed` also takes `WeeklyHours`. Code that reads `closed[0].from` out of the props' type needs to check which kind of entry it has.

- 246c44f: Table columns that people make wider or narrower, and put in another order (D222).

  - `<Table columns={columns} onColumnsChange={setColumns} resizableColumns>` gives each header a handle at its end. Drag it, or use
    Left and Right, with Shift for larger steps; Home and End go to the least and the greatest width, Enter or a double click
    back to the first one. No other column changes with it, and no row renders while it is dragged.
  - `movableColumns` lets a person drag a header to another place, or press Alt with Left or Right. Each move is said to a
    screen reader: "Amount, column 3 of 9". A pinned column stays among the pinned ones, and a column under a grouped header in
    its group.
  - Psi reports the next `columns` and your app keeps them: the list that the `column-settings` pattern edits too.
  - `TableHeaderCell` takes `minWidth` and `maxWidth`, the limits of the handle. `minWidth` also holds in a table without handles:
    it gives a column of text its room beside a long value.
  - `PsiProvider words` takes `Table.resizeLabel`, `Table.columnWidthLabel` and `Table.columnMovedLabel`.
  - The `column-settings` pattern takes a screen's own `width` and `pinned` for each column, so hiding one column no longer
    clears the widths and pins the screen started with.

  **Upgrade notes:** none

- f4c315b: A table to work in with the keyboard, and columns that stay (D220).

  - `Table` takes `grid`: one Tab stop, arrow keys from cell to cell, Home and End, Page Up and Page Down. Enter goes into a
    cell with several controls and Escape comes out. The focus stays on its cell while values change, through a new order, and
    goes to the row that takes its place when its row is removed.
  - `Table` takes `columns`, a list of `{ id, visible, width, pinned }` (`TableColumn`). The first columns with
    `pinned: "start"` stay while the rest scrolls sideways, with a sticky header, the checkbox and the open button, right to
    left too. They take at most 60% of the width and are not pinned on paper.
  - `useGridKeys` gives the same keys to things that are not a table, such as a wall of price tiles in a `Grid`.
  - `TableContainer maxBlockSize="100%"` fits its pane: the border is now part of the size.
  - The `column-settings` pattern edits the same list, so its `pinned` is `"start"` only.

  **Upgrade notes:**

  - `TableContainer`: its size includes its border, and any padding you gave it. With `maxBlockSize` in px the box is 2px less high than before and shows 2px less of its rows; add 2 to keep the old height. A width or height you set on it through `style` or a class is that much smaller too. Nothing changes in an app whose own CSS sets `box-sizing: border-box` on everything.

- f79e484: A table that scrolls through thousands of rows, and rows in groups with subtotals (D221).

  - `Table` takes `rows`, the whole list, and `TableBody` a function that draws one row by its id: `{(id) => <OrderRow id={id} />}`.
    Only the rows in view are drawn. It works with a sticky header, pinned columns, selection, compact density and `grid`. The
    row with the focus stays, "select all" goes by the whole list, and a screen reader hears how many rows there are. Every
    row has one height: measured, or set with `rowHeight`.
  - `TableGroupRow` is a row that opens and closes the rows after it, with the group's name and count and a subtotal in each
    column. `TableRow` takes `level`, which indents a member. Sorting, grouping and adding up stay yours.
  - In a `<Table grid>` with groups the table is a `treegrid`: a screen reader hears each row's level, Enter on a subtotal
    opens the group, and Left on the first cell of a row goes to its group.
  - `PsiProvider words` takes `Table.countLabel`, what a screen reader hears for a group's count.

  **Upgrade notes:**

  - `TableBody`: the type of its `children` can now be a function too. A wrapper of yours that takes `TableBodyProps` and puts `children` somewhere else than in a `TableBody` no longer compiles; type them as `ReactNode`.

- 50d718a: Prices and trading buttons (D223).

  - **`Price`** is new: a market price with the two pip digits large, the last one raised and the rest small, in figures of equal width. It never rounds, follows the locale of `PsiProvider`, and a screen reader hears one plain number. `move` shows the last move, `stale` a price that is out of date, and a missing price is a dash.
  - **`Button`** takes `caption`, a small line over its label. The label under it is never cut, so a price in a button is always whole.
  - **`Button`** has two new variants, `buy` and `sell`, in the market's blue and red. A theme changes them with `--psi-button-buy-*` and `--psi-button-sell-*`.
  - **`Card`** takes `selectedMark={false}`: a chosen card without the check mark and without the room for it. Its edge is thicker instead.

  **Upgrade notes:**

  - `Button`: the type of `variant` has two more names, `buy` and `sell`, for `CopyButton` and `FileTrigger` too. A `Record` of your own with a key for every variant needs them to compile.
  - `psi-theme`: a theme that sets its own market colours, or the surfaces they lie on, can get a new warning, when a buy or sell button would not read under the pointer or pressed. The theme still builds.

### Patch Changes

- Updated dependencies [6682e32]
- Updated dependencies [59f1c94]
- Updated dependencies [246c44f]
- Updated dependencies [f4c315b]
- Updated dependencies [f79e484]
- Updated dependencies [50d718a]
- Updated dependencies [3abb606]
  - @handamade/psi-tokens@0.50.0

## 0.49.0

### Minor Changes

- d29eacd: The MCP server's `search` finds a token by the name CSS uses, such as `--psi-bg-primary` or `var(--psi-bg-primary)`, and `get` takes it too. Any other `--psi-*` name finds the pages about it.

  An empty `search` answers with one row for each kind of page. It names every topic, guide, component, pattern and hook, in fewer characters than before.

  `check` reports a chart prop, such as `x` or `series`, that names a column its data does not have, and a `Split` with one or three panes. It reads a snippet of imports followed by several elements without a wrapper, and prose between two elements.

  The `app-shell` pattern folds its sidebar with an icon button and has an icon on each top-level entry. `empty-state` asks which heading the list is under. `row-actions` names its row in the menu button.

  `PageHeading`'s page says where a description under the title goes.

  **Upgrade notes:**

  - `search` of the MCP server: the answer to an empty query has one row for all patterns (`pattern:*`) and one for all topics (`topic:*`), where it had a row for each. A program that reads those rows finds the names in the row's `summary`, or with `get pattern:*`.
  - `check` of the MCP server: a snippet that passed can have a new finding, `unknown-column`, or a `slot` finding for a `Split` without exactly two panes.
  - `Split`: its slot's `cardinality` in `dist/manifest.json` is `2..2`. It was `1..*`. The component is the same.

### Patch Changes

- 3b9e5bd: `LineChart` and `BarChart` take `spacing="time"`, for a column of times within a day. Each row stands at its own time, so a night, a weekend or an hour without data keeps its real width, and a line breaks there. Without it every chart is drawn as before.

  `closed` lists hours to cut out, such as an exchange's nights and weekends. Each cut is a little wider than one step and is marked on the axis, as long as the marks have room. Hours without rows that are not listed stay as wide as they lasted.

  `showTimeZone` on a time column writes the zone after a time, "2 Mar 2026, 14:05 GMT", in the tooltip, the spoken line and the table.

  Shift with an arrow key moves a twentieth of the chart, five categories at least. A chart of 1,000 rows is 20 presses from end to end.

  **Upgrade notes:**

  - `LineChart`, `BarChart`: Shift with an arrow key takes a larger step. It moved one category before, like the arrow alone.
  - `LineChart`, `BarChart`: the accessible name of a chart with more than 100 rows ends in "Use the arrow keys to read values, with Shift for larger steps." It keeps your own words where `keysLabel` is set, on the chart or in `PsiProvider`.

- 88ef93f: The docs have a page for the icons, `/docs/icons/`, with a search and each icon's import to copy, and the overview lists it. The Motion page says more about the presets: each is two tokens, which tokens it points at, and what a theme may set. A page's summary keeps `*` and `_` where they are part of a name, such as `--psi-chart-*`. The `AppShell` examples start with a `PageHeading`.

  **Upgrade notes:** none

- Updated dependencies [e7c9d7c]
- Updated dependencies [d73bec0]
- Updated dependencies [709eedd]
- Updated dependencies [a0b1ff5]
- Updated dependencies [971dedf]
  - @handamade/psi-tokens@0.49.0

## 0.48.0

### Minor Changes

- 3dd72fc: `Popover` is new (D198): a panel beside its trigger that holds any content and stays open while the reader works in it, such as a filter form, a colour choice or an explanation with a link.

  ```tsx
  <Popover trigger={<Button>Filters</Button>} aria-label="Filters" width={320}>
    …
  </Popover>
  ```

  - It opens and closes by itself, or takes `open`. `onClose` says why it closed: `"esc"`, `"outside"`, `"trigger"` or `"tab"`.
  - The page behind stays usable. A press outside closes it and still reaches what was pressed.
  - Focus moves inside when it opens and back to its trigger when it closes.
  - `Select`, `Combobox`, `Menu`, `Tooltip` and another `Popover` work inside it, and it works inside a `Dialog`.
  - It has the look of Psi's other popups, follows compact density, and has component tokens of its own, `--psi-popover-*`.

  The pattern `filter-popover` is a Filters button with a form behind it. The guide "Choosing an overlay" says when to use `Tooltip`, `Menu`, `Popover` or `Dialog`.

  **Upgrade notes:** none

- 11036ed: Tables whose rows open in place, sorting by several columns, and pagers that say more and wait for a page (D200).

  - **Rows that open in place.** `<Table expandable expanded onExpandedChange>` and `<TableRow detail={…}>`. Psi adds the button, its name and state, the detail across every column, and a button in the header that opens every row. Several rows can be open.
  - **Sorting by several columns** with `sorts` and `onSortsChange`. Each sorted header shows its place in the order and says it. With one sorted column, `onSortClear` gives a way back to unsorted.
  - **A header that sorts one way**: `<TableHeaderCell sortDirections={["asc"]}>` shows one arrow and never asks for the other direction. `<TableSortMark only="asc">` is the mark for a button of your own.
  - **A caption that stays in view** while the table scrolls sideways: `<TableCaption sticky>`.
  - **`Pagination`** can show the range ("1–50 of 1,234", from `itemCount` and `pageSize`), first and last buttons (`firstAndLast`) and a field for a page number (`goToPage`), and takes `size={40}`.
  - **`busy` on `Pagination` and `CursorPagination`** while a page loads: more presses ask for nothing, and the pressed button shows the loader and keeps focus.
  - **Fixed:** checkboxes in a scrolled table no longer make the page longer than it looks. A table in a cell keeps its own size and header. `TableContainer` and `AppShell` print whole, not just the visible part. The label of an `accent-subtle` button passes AA on a selected row.

  **Upgrade notes:**

  - `Pagination`: the page numbers are 32px tall like the arrows, 24px in compact density. They were 2px taller.
  - `Pagination`, `CursorPagination`: their buttons are `type="button"`. In a `<form>` they used to submit it.
  - `Button`, `IconButton`: the text of `accent-subtle` is a little darker in the light themes, `--psi-fg-accent-on-tint`.
  - `Checkbox`: its `<label>` is `position: relative`.
  - `TableContainer`: it is `position: relative`, so an absolutely positioned element in a cell is placed from it and scrolls with it.
  - `TableContainer`, `AppShell`: on paper they are as tall as their content, and a sticky table header prints above the rows of each sheet, not over them.
  - `Table`: a table inside a cell of another keeps its own row height, padding, fonts and edges, starts aligned to the start, and is sticky only when it says so.

- 597d104: Dialogs whose title and actions stay in place, two more widths, and a closing animation (D201).

  - **Only the body of a `Dialog` scrolls**, in a centred dialog and in a drawer. The title, the close button and the `footer` stay in view, and a line shows at an edge with more content beyond it. The body can be scrolled with the keyboard. In a very low window, as at 400% zoom, the whole dialog scrolls, as before.
  - **`width={960}` and `width={1200}`**, for a table or two columns. The dialog keeps 16px free on each side of the window, and the description and each `<p>` directly in the body stop at 640px (`--psi-dialog-text-max-width`).
  - **A closing animation**: a centred dialog fades out and a drawer slides out. `onClose`, the return of focus and the page do not wait for it, and it is gone under reduced motion. It shows in Chrome and Edge 135 and later; other browsers close the dialog at once, as before.
  - A drawer slides from and to its own edge in right-to-left pages too.

  **Upgrade notes:**

  - `Dialog`: a long centred dialog no longer scrolls as a whole, and a long drawer no longer scrolls its title and footer away.
  - `Dialog`: `children` are inside three more `<div>` elements. A DOM snapshot changes, and so does a selector that expects them directly in the panel.
  - `Dialog`: a body that scrolls is a tab stop, with `role="group"` and the dialog's name.
  - `Dialog`: with focus on the close button or in the footer, the arrow keys no longer scroll a long dialog. Tab to the body first.
  - `Dialog`: what does not fit side by side in the footer takes a second line. Text beside a button used to get narrower first, and the dialog then scrolled sideways.
  - `Dialog`: in Chrome, a long drawer puts the first focus on its first control. It was on the drawer's panel.
  - `Dialog`: an element with `position: absolute` in the body is placed against the body, not against the dialog.
  - `Dialog`: in a body that scrolls, a popup that is not on the browser's top layer, such as another library's date list, is cut at the body's edge. Psi's own popups are not.
  - `Dialog`: the dialog element and a drawer's panel no longer scroll, so `scrollTo()` on the ref does nothing and `onScroll` does not run. The body that scrolls is `ref.current.querySelector("[data-psi-dialog-body]")`.
  - `Dialog`: in Chrome and Edge a dialog stays visible for 200ms after `open={false}`. It is inert, and focus is back at once. A browser test that checks right after closing must wait until the dialog is hidden.
  - `Dialog`: in a right-to-left page a drawer slides in from its own edge. It came across the page.

- f6fb6de: Easier upgrades for apps (D202). `npx psi-theme check my-theme.css` says whether a theme file you built is up to date with the installed version. It names each color the file lacks and the command that builds the theme again, and exits with an error, so you can run it in your own checks. `checkThemeCss` in `@handamade/psi-tokens/theme` is the same check as a function. It covers every color a later release adds.

  A toast raised in the step that opens a dialog stands in one live region, not two, when the app moves its `ToastRegion` into that dialog. `InlineAlert` and `Banner` have a hook on their action, `data-psi-message-action`, and `Toast` has `data-psi-toast-body` and `data-psi-toast-action`.

  **Upgrade notes:**

  - Themes: if you build your own, build them again with this version, then run `npx psi-theme check <file.css>`. A file built with an earlier version can lack colors, and a dark theme then shows light-theme ink that is hard to read.
  - `psi-theme`: it now runs when npm installed it. Through npm's link it did nothing and exited 0, so a build script that relied on it can start to write files, or to fail on a theme the contrast gate refuses.
  - `InlineAlert`, `Banner`: the box around the action has the attribute `data-psi-message-action`.
  - `Toast`: the message has the attribute `data-psi-toast-body` and the box around the action `data-psi-toast-action`.
  - `ToastRegion`: without a `PsiProvider`, a toast that is in the topmost dialog 100ms after it was raised, because the app moved the region there, is no longer also written into Psi's hidden live region. A `PsiProvider` says each toast once, with nothing moved.
  - `Tag`, `StatusTag`, `MenuItem`: when no loaded theme sets `--psi-fg-success-on-tint`, `-warning-`, `-danger-` or `-accent-on-tint`, or `--psi-fill-tint-neutral`, a subtle tag and a danger item take the color they had before those existed. They took the page's text color, or no background. In `components.css` those values are now written `var(--psi-fg-danger-on-tint, var(--psi-fg-danger))`.

- 4632b5d: Dates (D203).

  ```tsx
  <Field label="Trade date">
    <DatePicker value={date} onValueChange={setDate} min="2026-12-01" />
  </Field>
  ```

  - `DatePicker`: a field that can be typed into, with a calendar beside it. A value is a plain `YYYY-MM-DD`. It reads the locale's own order, keeps text it cannot read and says so, and never guesses or moves a date.
  - `DateRangePicker`: a first and a last day in one box, with one calendar that shows the days between.
  - `Calendar`: the month alone, always on the page.
  - All three take `min`, `max`, `isDateUnavailable` for days that cannot be chosen, and `marks` for a day the app worked out, such as a settlement date.
  - `PsiProvider`: `formats.dates` sets the `format` and the `firstDayOfWeek` for the whole app, and `words` has the pickers' words.
  - `IconCalendar`.
  - `Input type="date"` is still enough when any day will do, in the browser's own language.

  **Upgrade notes:** none

- 704d1ad: Finding the way (D204): a path to the current page, menus with submenus, menu items and tabs that are real links, and counts in more places.

  ```tsx
  <Breadcrumb>
    <BreadcrumbItem href="/">Home</BreadcrumbItem>
    <BreadcrumbItem href="/cards">Cards</BreadcrumbItem>
    <BreadcrumbItem current>Card 4021</BreadcrumbItem>
  </Breadcrumb>
  ```

  - `Breadcrumb` and `BreadcrumbItem` are new. Without room for the whole path, the levels in the middle go behind a "…" button that opens them as a menu.
  - `MenuSubmenu` is new: an item that opens another menu beside it, by pointer, touch or keyboard.
  - `MenuItem` and `Tab` can be links: with `href`, or with your router's link as the only child. They open in a new browser tab and can be copied. A plain press on such a tab only calls `onValueChange`.
  - `MenuCheckboxItem` and `MenuRadioItem` take `closeOnSelect={false}`, which keeps the menu open for several settings set in one go.
  - `NavGroup`, `Tab` and `TableCaption` take a `count`.
  - `TabPanel` takes `lazy`: its content renders from the first selection on.

  **Upgrade notes:**

  - A `Tab` whose only child is a link (`<Tab value="b"><Link to="/b">B</Link></Tab>`) is now that link, not a button around it, and a plain press no longer follows it: change the address in `onValueChange`.
  - A `MenuItem` whose only child is a link is now that link, not a button around it. A press still follows it and still calls `onSelect`.
  - A `TabPanel` that holds a field, a link or another control is no longer a Tab stop itself (`tabindex="-1"`): Tab goes from the tab straight to the control.
  - In browsers without CSS anchor positioning, a `Menu` with an `-end` or `top-` placement, and any `Menu` in right-to-left, opened at the window's edge. It opens at its trigger.
  - A `Menu`'s `placement` follows the reading direction of the part of the page it is in, not of the page. Nothing changes where the two are the same.

- 98ac6fc: An MCP server that finds more and checks more (D205).

  `check` now reports an `aria-*` or `data-*` attribute on a component that drops it, a label on an icon that is still hidden from screen readers, a chart imported from the wrong Psi package, and a wrong or missing field in a chart's `data`. It reads sibling elements that end in a semicolon. It lists 50 problems at most and says how many are left. It stops after 3 seconds on code the parser cannot finish, and no longer breaks on very deep code. It leaves an element alone when the file has a variable or a parameter with the component's name.

  `search` finds the utility classes, `psi-sr-only` among them, and the guides about compact density. The word "icon" no longer brings up every icon. `get` takes `guide:*` and the like, and lists that kind's ids. Every component page says what happens to an attribute its table does not list.

  `@handamade/psi-mcp/http` also exports `loadIndex`, and loads the JSX parser only when `check` first runs. `@handamade/psi-tokens/generate` exports `ContrastSolveError`, which `deriveTheme` throws for a color that cannot reach WCAG AA. Both manifests have `forwardsRest` for each component, and each utility family in `guidance.json` has a `description`.

  **Upgrade notes:**

  - MCP `check`: the same code can get more findings than before, `unknown-field` among them, a new rule. One answer lists 50 findings at most.
  - MCP `theme`: a name is at most 59 characters. It was 64, but the dark theme's name adds `-dark`.
  - MCP over HTTP: a refused `subscriptions/listen` is no longer written to the log.

- f587909: The label of a `danger-subtle` `Button` reads at 4.5:1 when hovered and pressed, on the page, a Panel, a hovered row and a selected one, in Psi's themes and in generated ones (D207). It grows stronger with its background, as the `accent-subtle` one does. The background and the look at rest are the same.

  **Upgrade notes:**

  - `Button`: the text of `danger-subtle` is stronger while hovered and pressed: darker in a light theme, lighter in a dark one. A theme that sets `button-danger-subtle-fg` keeps its label in every state. An app that sets `--psi-button-danger-subtle-fg` in CSS of its own sets `-fg-hover` and `-fg-active` as well.

- 9386005: Known faults fixed: contrast, forced colours, the app frame, long notifications and narrow layouts (D207).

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
  - `Button`: the text of `accent-subtle` is a little stronger while hovered and pressed: darker in a light theme, lighter in a dark one. A theme that sets `button-accent-subtle-fg` keeps its label in every state. An app that sets `--psi-button-accent-subtle-fg` in CSS of its own sets `-fg-hover` and `-fg-active` as well.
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

- 49e0e78: One name for one thing, and documentation that says what the code does (D208).

  - `Combobox`: `onValueChange`, the name every other component with a value uses. `onChange` still works until 1.0, and says in development that it was renamed.
  - `Chip`: `count` for a number after the label.
  - 15 more components, five of them charts, take a `ref`: each item of a `Menu`, `NavGroup`, both pagers and `PointTooltip` among them.
  - A new guide, _Keyboard shortcuts_: a hook to copy, which goes by the letter on any keyboard layout, stays quiet behind an open dialog and names its keys to a screen reader.
  - The _Focus_ guide says where focus goes when a row's action removes the row, and after an Undo. The _Forms_ guide says where a filter without a visible label shows its error.
  - Each component's page lists the native attributes worth knowing, and which defaults are numbers or booleans.
  - The presets `filter-form` and `filter-toolbar` have options in their selects, `date-range-filter` lines up when one date has an error, and `account-menu` keeps a long name on one line.
  - No test's types are in the published packages any more.

  **Upgrade notes:**

  - `Combobox`: with `onChange`, each one warns in development that it is now `onValueChange`. It is called as before.

### Patch Changes

- Updated dependencies [3dd72fc]
- Updated dependencies [ccf5465]
- Updated dependencies [11036ed]
- Updated dependencies [597d104]
- Updated dependencies [f6fb6de]
- Updated dependencies [4632b5d]
- Updated dependencies [704d1ad]
- Updated dependencies [98ac6fc]
- Updated dependencies [4a0c92f]
- Updated dependencies [f587909]
- Updated dependencies [9386005]
- Updated dependencies [49e0e78]
  - @handamade/psi-tokens@0.48.0

## 0.47.0

### Minor Changes

- 5ed52c0: Busy buttons and a progress indicator (D184).

  - **`busy` on `Button` and `IconButton`**, for an action in flight, with any `type` and with `href`; `FileTrigger` takes it too. A loader takes the icon's place, or the label's when there is no icon. The button keeps its width, its name, its colours and the focus, and a second press, Enter in the form's field or a click on the link does nothing. A screen reader finds "In progress" as its description. It announces nothing: say the outcome yourself. If you drew a loader and blocked presses by hand, this replaces it.
  - **`Spinner`**, for a background task whose length nobody knows: a loader with a text beside it, or a hidden one, on its own, in a sentence or in a `StatusTag`. The text is said to a screen reader once when it appears and when it changes, through the `PsiProvider` or a live region of its own.
  - **`words.busy`** on `PsiProvider` translates "In progress" for both.
  - Under reduced motion the loader stands still, and its shaded spokes still read as a turn.

  - **A link that turns itself off with `aria-disabled` in its own `onClick` opens on that press.** It lost its `href` before the browser followed it, so the press did nothing.
  - The `export-menu` and `table-toolbar` patterns use `busy`.

  **Upgrade notes:**

  - `Button`, `IconButton`: each calls React's `useId`, so generated ids after them on the page shift. A DOM snapshot that holds one changes.
  - `Button`, `IconButton`: with `href`, a link that turns `aria-disabled` loses its `href` one task later than before. A link rendered `aria-disabled` has none from the start, as before.

- eb3c18c: Charts by the hour, one format for every number, and chart fixes (D187)

  **Numbers and dates**

  - `useFormat()` and `formatValue()` write money, counts, rates, percentages and times in a table or a text of your own, as the charts do. They keep the formatters they make, so a live table can call them for every cell.
  - `kind: "rate"` for exchange rates, with set `decimals`. `notation: "short"` for +5.00m and 250k, `"compact"` for the locale's own shorthand, and `decimals` for money in whole units.
  - `<PsiProvider formats>` sets the locale, the time zone and your defaults once, for the charts, `useFormat` and `NumberInput`. Pass `locale` there when you render on a server.

  **Charts**

  - `grain` takes `hour`, `minute` and `second`, and a column takes a `timeZone`. The axis marks round times, and the date where the day changes.
  - `LineChart valueRange="data"` fits the value axis to the data. A line of a `rate` does so unless told otherwise. A bar still starts at zero.
  - `<PsiProvider words={{ charts }}>` sets the charts' own words once.
  - An arrow key in a chart of 120 rows and 4 series costs about 1 ms. It was 18.
  - Series of different kinds or currencies on one axis, two columns with one key, and a time that cannot be read warn in development.

  **MCP**

  - `get TypedTable` returns the shape of a chart's data, with its kinds, grains and formats, and `search` finds it. Each chart's docs page has it too.

  **Upgrade notes:**

  - `formatCell` and every chart: a negative number without `signed` has a true minus (−, U+2212). It was a hyphen in most locales.
  - `formatCell` and every chart: a percentage is written the locale's way, so German has a space before the sign ("12,5 %"). It was "12,5%".
  - `formatCell` and every chart: a value that is not finite, or that its column cannot read, prints "–". It printed "NaN" or "Invalid Date", or threw.
  - `BarChart`, `LineChart`: the plot starts further in when the value labels are wider than 48px, such as "100.000 €". They ran past the edge.
  - `BarChart`, `LineChart`: the labels of a percentage axis have the decimals that tell them apart. They could repeat.
  - `LineChart`: the labels at the line ends get the room their text takes, so the plot can be a few px narrower, and a label close to the limit moves to the legend.
  - `BarChart`, `LineChart`: a number written as a string is drawn at its value, and a text that is no number is a gap. Both were drawn at 0.
  - Every chart, in development: a warning for series of different kinds or currencies on one axis, two columns with one key, or a time that cannot be read. A test that fails on `console.warn` can find one.
  - `BarChart`: the first and last bars answer the pointer up to the plot's edges.
  - `BarChart`: a stacked slice of 2px or less stays visible, bars in a very narrow band no longer spill past it, and an outline too thin to have an inside is filled.
  - `BarChart`: bars no longer carry `data-y` and `data-h`.
  - `LineChart`: a comparison is dotted, not dashed, at an incomplete row.
  - `LineChart`: lines that end at different rows get the legend instead of labels at the line ends.
  - `BarChart`, `LineChart`: only a key press is spoken. New data under a chosen point was spoken too.
  - `BarChart`, `LineChart`: a point past the last row is cleared, and does not come back when the rows do.
  - `BarChart`, `LineChart`: the table in the hidden view is not updated until it is shown.
  - `BarChart`, `LineChart`: the legend has `role="list"`.
  - `Stat`: it is a `role="group"` named by its label.
  - `Sparkline`: its name adds "no value yet for …" when the current period is empty.
  - Every chart: a key such as `lastYear` is headed "Last year" when `labels` does not name it. It was "LastYear".
  - Every chart, with forced colours: the zero line and the crosshair are `CanvasText`, and the grid is `GrayText`.
  - `ColumnKind` has `rate`, and `Column["grain"]` has `hour`, `minute` and `second`: a `switch` or a `Record` over all of them needs the new ones.
  - `Meter`: the default text prints "–" for a value or `max` that is not finite. A `warnAt` out of range no longer warns with `kind="goal"`, which does not use it.

- 91fba50: An icon rail, a sidebar over the page on a phone, and names to find the shell's parts by (D188).

  - **`sidebarCollapse="rail"` on `AppShell`**: a closed sidebar stays as a 56px column of icons. Each name shows beside its icon on hover and on focus, and a screen reader still reads it. Pressing a group opens the sidebar there.
  - **`sidebarNarrow="overlay"`**: in a window narrower than 960px an open sidebar lies over the page. It holds the keyboard, and Escape, a press beside it or a followed link closes it. Focus goes back to the menu button.
  - **`useAppShellSidebar()`** keeps the open state for both and for the menu button, and `onSidebarOpenChange` is how the shell asks.
  - **Breaking: `sidebarOpen` left out means open from 960px up and closed below.** A phone's first paint no longer has half its width taken by a sidebar. Pass `sidebarOpen` to keep it there.
  - **Attributes for tests and CSS**: `data-psi-app-shell`, `data-psi-sidebar-state`, `data-psi-sidebar-motion`, `data-psi-app-shell-banner` and `data-psi-app-shell-sidebar-scroller`, and `data-psi-icon` with its name on every icon.
  - **An App frame guide**, with a recipe that makes the back button return to where the page was scrolled. The Theming guide shows a class that sets component tokens and reaches a part in another theme.

  **Upgrade notes:**

  - `AppShell`: without `sidebarOpen`, the sidebar is closed in a window narrower than 960px. It was open.
  - `AppShell`: without `sidebarOpen`, making the window narrower than 960px closes the sidebar. Focus inside it then moves to the toggle or to `main`, and `onFocusReturn` runs.
  - `AppShell`: the root, the banners' wrapper and the sidebar's scroller carry new `data-psi-` attributes.
  - `AppShell`: with `sidebarMotion="slide"`, a closed sidebar is `inert` once the close ends. A test in jsdom can now see that it is closed.
  - Every icon's `<svg>` carries `data-psi-icon`. A DOM snapshot that holds one changes.

- c4e9a33: Selects, choice controls and right to left (D191). A `Checkbox`, `Radio` or `Switch` label that wraps keeps its mark beside the first line. A box without a label no longer moves in its table cell when it is ticked. A `Switch` in error has a danger outline, and its thumb reads on a light accent. A `Field` around a `RadioGroup` or a `SegmentedControl` names and describes it. `Combobox` takes `valueLabels` for preset values in multi-select, its Tags have an edge, and at size 24 both its buttons are 24px targets. `Select` no longer starts at an empty option further down its list while it loads, and `form.reset()` returns to a `defaultValue` that arrived after a pick.

  In forced colours the dash, the dot and the `Switch` are visible again. In a right-to-left page the `Select` chevron, the `Switch` thumb, the pagers' chevrons and the toast region are on the correct side, and the arrow keys of `Tabs` and `SegmentedControl` follow the text.

  **Upgrade notes:**

  - `Checkbox`, `Radio`, `Switch`: the label is an inline grid. It was an inline flex row. With a wrapped label the mark is beside the first line, not in the middle; a one-line label in a flex or grid parent looks as before, unless it holds something taller than its line of text. A `className` that sets `display: flex` on the label needs `align-items: center` as well, and one that sets only `flex-direction: row-reverse` no longer does anything.
  - `Checkbox`, `Radio`, `Switch`: in a line of text, or in a `Table`'s selection cell, the mark is level with the middle of the line in every state. An empty box sat up to 3px higher, and moved when it was ticked. A 20px line of text that holds one is now 20px high; it was 24 with an empty `Checkbox` and 25 with a `Switch`, so what is below moves up. A test that compares screenshots of a selectable table will differ.
  - `Checkbox`, `Switch`, `RadioGroup`: in a `Field` with `labelPosition="start"` the row is 20px high, where it was 24, 25 and 22 or 23, and the label beside it moves up by 3 to 5px, level with the control's text.
  - `Switch`: while on, the thumb is `--psi-switch-thumb-fg-checked` (`--psi-fg-on-accent`). It is dark in a theme with a light accent, such as Ember. An override of `--psi-switch-thumb-bg` now changes the thumb only while the Switch is off.
  - `Switch`: with `aria-invalid`, or in a `Field` with an error, the track has a danger outline 3px outside it.
  - `Combobox`: a Tag inside it has a 1px neutral edge, inside its own box.
  - `Combobox`: disabled while open, it calls `onOpenChange(false)` and stays closed when it is enabled again. The list came back by itself.
  - `Combobox`: at size 24 the text has 3px less room, and 7px less with `clearable`.
  - `Select`: with `loading`, no `value` and no `defaultValue`, it starts at the first option that can be picked when its empty option is not the first one. It started at the empty one.
  - `Select`: after a load, `form.reset()` returns to the `defaultValue` also when the user picked something else before its option arrived.
  - `Combobox`: disabled during an unfinished edit, a single-select shows its picked label again. The typed text stayed.
  - `RadioGroup`: in a `Field` that is not a group it has the Field's `aria-labelledby` and `aria-describedby`. The Field's label replaces its `aria-label`.
  - `SegmentedControl`: as a radio group in a `Field` it has the Field's `aria-labelledby` and `aria-describedby`, and `aria-invalid` and `aria-required` when the Field has an error or is required. The Field's label replaces its `aria-label`. In a group `Field` it takes `aria-invalid` only, and so does the `Select` it becomes with `overflow="select"`, which took the fieldset's `id`, message and `required`.
  - `Tabs`, `SegmentedControl`: in a right-to-left page Arrow Left moves to the next item and Arrow Right to the previous one.
  - `Select`, `Switch`, `Pagination`, `CursorPagination`: in a right-to-left page the chevrons and the thumb are mirrored.
  - `ToastProvider`, `ToastRegion`: in a right-to-left page a `start` placement is at the right edge and an `end` placement at the left.
  - `.psi-control`: with `aria-disabled="true"` and keyboard focus, its opacity is 0.7, so that the focus ring is visible. It was 0.4.
  - Themes: a theme whose accent has less than 3:1 contrast with its page or its secondary background no longer builds, because a `Switch` that is on is told by that fill.

- 2244f17: Panels that come back at the size they had, F6 that goes on from where you are, and hidden parts that stay hidden (D192).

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

- 87cecb5: A grid, cards that read their own width, menus that tick a value, and long lists that print whole (D193).

  - **`Grid`**: equal columns that wrap, for cards, tiles and short columns of text. Give it the least width of a column (`minColumnWidth`, 240px by default) and a gap from the space scale. The columns share the width, the items of a row share a height, and a grid narrower than one column has one column as wide as itself. `as="ul"` or `"ol"` makes it a list.
  - **`Stack direction="row"`**: a row of tags or buttons that wraps, in place of a flex `div` of your own.
  - **`Text size={24}`**, for a headline figure, with the text style `--psi-text-24-32-regular` beside the medium one. An `h2` to `h4` at this size is in the heading font, as at the others (`--psi-text-heading-24-32-regular` and `-medium`).
  - **`Card edge="dashed"`**, for something planned, missing or empty. Say the state in words too: a screen reader is not told.
  - **A `featured` card stacks by its own width**, so it no longer squeezes in a narrow column of a wide window.
  - **`hoverLift` lifts only a card with something to press**, a link or a button in it or a link around it, and lifts it for the keyboard focus as well as the pointer.
  - **`MenuRadioGroup`, `MenuRadioItem` and `MenuCheckboxItem`**: a menu that picks one value, or turns a setting on. The chosen item has a tick, a screen reader hears which one is chosen, and every label in the menu starts on one line. Choosing one closes the menu.
  - **An open `LongList` and a `ScrollRegion` print all of their content**, and so does an open `Dialog` or drawer. Paper used to show only the part in view.
  - The `summary-tiles` pattern is a `Grid` of cards of one width and height, with the figure at size 24 in tabular figures.

  **Upgrade notes:**

  - `Card variant="featured"`: the media sits beside the body from 640px of the card's own width, not from 960px of the window's.
  - `Card variant="featured"`: in a parent that fits its content the card is 640px wide, or the room there is; it was as wide as its content.
  - `Card variant="featured"`: with no `media`, the body fills the card.
  - `Card variant="featured"`: the media and the body have one more `<div>` around them. A DOM snapshot changes, and CSS of your own that set the card's columns, gap or alignment no longer reaches them. An unnamed `@container` rule inside the card now measures the card.
  - `Card hoverLift`: a card with no link in it or around it, and no button that is not `disabled`, no longer lifts, even with an `onClick` or `tabIndex` of its own. The others lift on keyboard focus too.
  - `LongList`, `ScrollRegion`: a printed page can be longer, because all of the content is on it.
  - `Dialog`: on paper an open dialog or drawer starts on the first sheet and runs over as many as it needs.

- b6d200c: Market colours, live cells and table faults (D194)

  **Colours**

  - Up, down, buy and sell are colours of the system, with a tint each: `--psi-data-up`, `--psi-fg-up`, `--psi-fill-tint-up`, and the same for `-down`, `-buy` and `-sell`. Text in them is readable on every table row and on every one of the tints. The utilities `.psi-fg-up`, `-down`, `-buy` and `-sell` come with them.
  - `data-psi-direction="red-up"` or `"blue-up"` on `<html>` changes up and down for tables and charts at once: red for up, or blue and orange for readers who cannot tell green from red.

  **Table**

  - `<TableCell tone>` colours a cell's text as up, down, buy or sell.
  - `<TableCell flash={price}>` tints a cell for a moment when its number rises or falls. Only cells in view are tinted, so a table of 1,000 rows keeps up.
  - `<TableCell bar={0.4}>` draws a share behind the number, from either side.
  - `<TableCell wrap="anywhere">` breaks a long string with no spaces instead of widening the column.
  - Text that wraps keeps clear of the row's lines.
  - A table inside a cell no longer takes ids and names from the table around it.
  - The select-all cell gives its line and corner to the table's edge under three or more header rows with no body.

  **Upgrade notes:**

  - `Table`: a row whose text wraps is up to 6px taller, 2px in a 24 row. A row of one line, and a row whose height comes from a control, a tag or a block of your own, keeps its height. A row whose height comes from a `span` that your CSS makes tall can grow by the same 6px; set `padding-block: 0` on that cell.
  - `Table`: a table inside a cell has its own ids. A `rowHeader` in it had the outer row's id, and its `TableCaption` had the id that names the outer `TableContainer`.
  - `Table`: with three or more header rows and no body rows, a selectable table's select-all cell has no line under it.
  - Charts, `Stat`: up and down no longer follow `--psi-fg-success` and `--psi-fg-danger` when you override those in CSS. Override `--psi-data-up` and `--psi-data-down`, or `--psi-chart-up` and `--psi-chart-down`. The colours of the four built-in themes are the same.
  - A theme built with `buildThemeCss` or `psi-theme` on an earlier version: build it again. Until then it shows the default theme's up, down, buy and sell, and none on a page that loads no built-in theme. The same goes for a theme saved from the MCP's `theme` tool: ask for it again.
  - `buildThemeCss`: its `warnings` can name an up, down, buy or sell colour that your canvas leaves too faint or too close to its pair, or that a row colour from `componentOverrides` makes hard to read.

- 420304a: The rest of compact density, and a guide for keeping a person's theme and density (D196).

  - **These follow `data-psi-density="compact"` now too**: `FieldStack`, `Grid`, `Tag`, `StatusTag`, `Combobox`, `Pagination`, `CursorPagination`, `Dialog`, `Menu`, `Banner`, `InlineAlert`, `Toast`, `NavTree`'s inline padding with the icon rail, and the charts. A dense screen no longer passes `size={20}` to each tag. A `size` or a `gap` you pass still wins, and everything a person presses still answers to 24 by 24 pixels.
  - **`Combobox` is 24px in compact**, with `multiple` too, beside the inputs that were already 24.
  - **Charts in compact** have a 12px title, less room for the axes and 24px table rows. The chart keeps the height you give it, so the plot is larger.
  - **New guide, Remember theme and density**: the script that sets both before the first paint, one module that stores a change and follows the app's other windows, and a control with a "System" choice. It is code to copy; Psi still stores nothing.

  **Upgrade notes:**

  - Outside compact density nothing changes size. The notes below up to `Chart tables` are for screens with `data-psi-density="compact"`.
  - `FieldStack` with no `gap`: 16px between fields, not 24.
  - `Tag`: 20px tall with 6px at each side, not 24 and 8.
  - `StatusTag` with no `size`: 20px tall, not 24.
  - `Combobox` with no `size`: 24px tall with 12px text, not 32 and 14. Its list has 12px text and 28px options. With a `size`, its Tags are 20px.
  - `Pagination`, and `CursorPagination` with no `size`: buttons are 8px shorter, `Pagination`'s 8px narrower too, with 12px text, not 14.
  - `Dialog`: 16px padding, a 14px title and less space between its parts; its close button is 24px.
  - `Menu`: items are 28px tall with 12px text, not 36 and 14.
  - `Banner`, `InlineAlert`, `Toast`: 8 by 12 padding, not 12 by 16; the close button is 24px. A toast follows the density where its region stands, so set the density on `<html>`.
  - `NavTree`: 8px beside an entry's label, not 12. A `NavBar` with `brandAlign="sidebar"` lines up with it.
  - Charts: the title is 12px, a `Stat`'s figure is 18px, the axes and gaps take less room.
  - Chart tables: `data-size` on a chart's table reads `default`, not `32`, in both densities. Its rows are 32px, or 24px in compact.
  - Chart tables: they read `--psi-chart-table-*`, which start as the `--psi-table-32-*` values. A `--psi-table-32-*` value of your own still reaches them from `:root` or a theme; on any other wrapper set `--psi-chart-table-*` instead.
  - `BarChart`, `LineChart`: two more hidden, empty `<span>` elements in the plot, one with `data-psi-chart-layout`. A DOM snapshot changes.
  - `Combobox`, `StatusTag`, `FieldStack` and the pagers' buttons: the generated class name differs when the prop is left out. `Combobox`'s `data-size` still reads `32` then.
  - Token overrides, in both densities: `--psi-combobox-32-*` or `--psi-button-32-*` set on an element below `<html>` no longer reaches a `Combobox` with no `size`, a pager, or the close button of `Banner`, `Toast` and `Dialog`. Set the `-default-*` token of the same name there too. A value on `:root` or in a theme still reaches them.
  - `@handamade/psi-charts` needs `@handamade/psi-tokens` 0.47.0 or later.

- e70de38: Contrast and forced-colour faults (D197). The label of a subtle `accent` `Tag` passes AA on a hovered and a selected table row. A subtle `neutral` `Tag` or `StatusTag` has a background you can see on the page and on every row; it was the page's own colour in light and a row's own in dark. Secondary text, such as a `Field`'s description, passes AA inside an `InlineAlert` or a `Banner`. A hovered `danger` `MenuItem` passes in themes generated from a brand colour. New tokens: `--psi-fg-accent-on-tint` and `--psi-fill-tint-neutral`. The contrast gate holds all of these, for Psi's themes and for yours.

  In forced colours (a Windows contrast theme) the selected `Tab` has its marker, `Select` has its chevron, and each `Tag` in a `Combobox` has an edge.

  **Upgrade notes:**

  - Themes: `--psi-fg-secondary` is 72% of the primary text colour in light and acme, and in a theme built on the light base that does not set `fgSecondary`. It was 70%, so secondary text is slightly darker everywhere. Dark and ember do not change.
  - `Tag`, `StatusTag`: a subtle `neutral` tag has a visible grey background, `--psi-fill-tint-neutral`. It was `--psi-fill-neutral2`. In a theme that sets a paler `fgSecondary` than 72% on the light base, that background is fainter, so that the label still reads.
  - `Tag`: the label of a subtle `accent` tag is `--psi-fg-accent-on-tint`, slightly darker in light and acme. It was `--psi-fg-accent`. CSS that sets `--psi-fg-accent` directly no longer colours it: set `--psi-fg-accent-on-tint` too.
  - `MenuItem`: a `danger` item's text is `--psi-fg-danger-on-tint`, slightly darker in light and acme. It was `--psi-fg-danger`. CSS that sets `--psi-fg-danger` directly no longer colours it: set `--psi-fg-danger-on-tint` too.
  - Themes: a theme file built with an earlier version does not have the two new tokens, and takes those of the Psi theme loaded on the page. Build it again with `buildThemeCss`, `psi-theme` or the MCP's `theme`.
  - Themes: `buildThemeCss` can return new warnings: `fgSecondary` under 4.5:1 on a tint, when the theme sets its own; an accent label under 4.5:1 there, when the theme's accent tint is too strong for any; a danger label under it on a menu row, when the theme sets `fgDangerOnTint`; and a neutral tag that cannot be told from its surface. The theme still builds.
  - Themes: a theme whose `componentOverrides` set `menu-item-bg-hover` or `menu-item-fg-danger` so that a danger item is under 4.5:1 on a hovered row no longer builds.
  - `Tabs`, `Select`, `Combobox`: in forced colours the selected tab's marker is `Highlight`, `Select` has a chevron in its text's colour and sets `forced-color-adjust: none`, with the same system colours as before, and a Tag in a `Combobox` has a 1px outline inside its own box.

- 4795026: Tooltips are no longer cut off (D186). `Tooltip` is in the top layer, so a scrolling or clipping box around its trigger does not hide it. It opens on the opposite side when there is no room, slides to stay in the window, and wraps text wider than the new `--psi-tooltip-max-width` (280px). `placement` also takes `"start"` and `"end"`, which mirror in right-to-left; `"left"` and `"right"` stay where they are.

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

### Patch Changes

- Updated dependencies [5ed52c0]
- Updated dependencies [a9591f0]
- Updated dependencies [91fba50]
- Updated dependencies [0dc920b]
- Updated dependencies [c4e9a33]
- Updated dependencies [87cecb5]
- Updated dependencies [b6d200c]
- Updated dependencies [93ff163]
- Updated dependencies [420304a]
- Updated dependencies [e70de38]
- Updated dependencies [4795026]
  - @handamade/psi-tokens@0.47.0

## 0.46.0

### Minor Changes

- 5f8af8b: Four patterns for the row between a table's filters and the table (D169). `active-filters` shows the filters in force as tags you can remove, with Clear all. `export-menu` offers file formats, waits while the file is made, and shows the server's words when it refuses. `column-settings` is a dialog where a person chooses the columns to show and their order, by pointer or keyboard; it hands back a layout, or `null` for the default. `table-toolbar` is the three in one row, with the actions at the end of their line however it wraps, in both writing directions. They pass data in and out, so they work above any grid, and they follow `data-psi-density`.

  Their presets are modules written by hand and tested, marked `"authored": true` in `patterns.json`, because a generated preset cannot loop over data or move focus: paste one whole, as its own file. New icons: `IconDownload`, `IconColumns` and `IconArrowUp`. A search for "download" no longer finds `IconArrowDown`.

  In the MCP server's empty-query overview, topic rows are now `{id, kind, summary}`, as pattern rows already were: the title only repeated the id. Searches with words still return titles.

  **Upgrade notes:**

  - MCP `search` with an empty query: a topic row has no `title`.
  - MCP `search` for "download" finds `IconDownload`, and no longer `IconArrowDown`.

- 0501b75: `StatusTag` shows a status by word, shape and colour: `<StatusTag status="success">Passed</StatusTag>`, with `warning`, `danger` and `neutral`. It is tinted by default, solid with `subtle={false}`, 24 or 20px tall. Each status has its own outline, so it reads without colour, and its label passes AA on a table row at rest, hovered and selected. `StatusGlyph` is the shape on its own, for a legend or a lamp. (D173)

  Subtle `success`, `warning` and `danger` Tags are slightly darker in light themes, because their labels fell below AA contrast on hovered and selected table rows. They use three new tokens, `--psi-fg-success-on-tint`, `--psi-fg-warning-on-tint` and `--psi-fg-danger-on-tint`. In a theme you build yourself, the ink is solved against your own page, Panel and rows, from your own `fgSuccess`, `fgWarning` or `fgDanger` when you set one. **Changed:** CSS that sets `--psi-fg-danger` directly no longer recolours a subtle Tag; set `--psi-fg-danger-on-tint` as well.

  **Changed:** a `Tag` or a `Count` inside an element with `.psi-struck` is now struck too; the line used to stop at it. Buttons there, and a `Tag` or `Count` inside one, are still not struck. `DescriptionItem` takes `struck` and `struckLabel`, which strike the value and leave the term. `Text` and `DescriptionItem` carry `data-struck`, as `Tag` does.

  `Tag` renders an `id` on its label only when it has a dismiss button, and the button's 24px target now ends at the tag's edge, so it no longer gives a scrolling container a scrollbar. The guidance gives statuses their own meanings: `danger` on a status is failed, contradictory or blocking, and the rule that it is only for destructive actions names the action components. In `guidance.json` these are `statusVariants`, and the `success | warning` entry has left `variants`.

  **Upgrade notes:**

  - `Tag`: the label has an `id` only when the tag has a dismiss button.
  - `Tag`: the dismiss button's 24px target ends at the tag's edge. It reached past it.
  - `Tag`: a theme CSS file you built and saved before 0.46.0 (with `buildThemeCss`, `psi-theme` or the MCP's `theme`) has no `--psi-fg-success-on-tint`, `--psi-fg-warning-on-tint` or `--psi-fg-danger-on-tint`, so subtle status tags take the wrong text colour, unreadable in a dark theme. Build the file again.
  - `Tag`: subtle `success`, `warning` and `danger` text is slightly darker in light themes, and lighter in a dark theme derived from a brand colour. CSS that sets `--psi-fg-success`, `--psi-fg-warning` or `--psi-fg-danger` directly no longer recolours it; set the `-on-tint` token as well.
  - `Tag` and `Count`: struck through inside an element with `.psi-struck`, except in a button, and a `Tag` in a `Combobox`.
  - `Text`: has `data-struck` when it is struck.
  - `guidance.json`: `variants` no longer has the `success | warning` entry. `statusVariants` has one entry per status.

- 344c966: Messages can hold a long list, fit a narrow column, and give focus back. (D176)

  **New:** `LongList` is a list that starts as its first item and a button, "Show 17 more". Pressed, it shows every item and "Show less", and past 320px the items scroll above the button. Use it in an `InlineAlert` for the rows an upload refused. Pass every item as an `<li>`; it keeps its own state. `moreLabel` and `lessLabel` take translated words.

  **New:** `ScrollRegion` is a box that scrolls once its content is taller than 320px, or than `maxBlockSize`: a log, or terms. It has a required name, is a tab stop and draws the focus ring. `--psi-scroll-region-max-height` sets the height for a theme.

  **Changed in `Banner` and `InlineAlert`:**

  - Below 480px of its own width, the action moves under the message, and so does an action too wide to leave the message room. The dismiss button stays at the top.
  - The action and the dismiss button are centred on the first line of text. A short message with an action is up to 12px shorter, and one without an action has 12px more room for its text.
  - A `ghost` action lines up by its label: with the text when it is under the message, with the padding when it is at the end. It used to sit 12px further in. An action of any other variant is where it was. The same holds at the end of a `Toast`. `Button` carries `data-variant`.
  - Every block in the message is 8px from the next: lists, `<div>`s, a `LongList` and a `ScrollRegion`, not only paragraphs. If you spaced them yourself, remove your margins.
  - When the message goes away with focus inside, or the pressed action does, focus returns to the element that had it before. It used to fall to the page. `onFocusReturn` can redirect it.
  - The message and the action share a new `<div>`, so a selector for a direct child of the root no longer finds them.

  **Fixed:**

  - The X of a `Banner`, a `Toast` and a `Dialog` lines up with the padding. It was 10px further in than the icon or text at the start, and 22px in a `Toast` without an action. In a `Dialog` it is now as far from the top as from the side. A `Dialog` without a title has it at the end, not the start, and a long title no longer squeezes it.
  - A string of 30 or more characters with no space in it, such as an identifier, wraps in the label and the message of a `Field`, and in `Banner`, `InlineAlert` and `Toast`. It used to run out of the box, and in a `Field` it took the control with it.
  - `Banner` has an edge in Windows high contrast mode.
  - `ToastRegion` remembers where focus came from when you switch to another window and back, and no longer takes the page itself for that place.

  **Upgrade notes:**

  - `Banner` and `InlineAlert`: the message and the action share a new `<div>`, so neither is a direct child of the root.
  - `Banner` and `InlineAlert`: below 480px of its own width the action is under the message, and an action that would leave the message less than 160px is under it at any width.
  - `Banner` and `InlineAlert`: the action and the X are centred on the first line of text. A short message with an action is up to 12px shorter.
  - `Banner` and `InlineAlert`: a message with no action has 12px more room for its text, so it may wrap later.
  - `Banner` and `InlineAlert`: every block in the message is 8px from the next, also a list or a `<div>`. Remove margins you added for that.
  - `Banner` and `InlineAlert`: when the message, or the control in it that has focus, is removed, focus goes back to the element that had it before. It used to fall to the page. `onFocusReturn` redirects or declines it.
  - `Banner`: has a border in forced colours.
  - `Banner`, `InlineAlert` and `Toast`: a `ghost` action at the end, with no X after it, sits further out, so its label ends at the padding.
  - `Banner`, `Toast` and `Dialog`: the X is 10px nearer the end edge, and 22px in a `Toast` with no action. An action before the X moves with it. In a `Dialog` the X is also 10px higher.
  - `Dialog`: without a `title` or a `description`, the X is at the end. It was at the start.
  - `Dialog`: a long title or description no longer squeezes the X, so its text may wrap sooner.
  - `Banner`, `InlineAlert`, `Toast` and `Field`: a string too long for its line wraps instead of running out of the box. In a `Field` only a string of 30 or more characters with no space does, and that label or message has `data-long-word`.
  - `Button`: has `data-variant`. One you pass yourself wins.
  - `ToastRegion`: after a switch to another window and back, a removed toast still returns focus to where it came from, and never to the page itself.

- d23e918: `Dialog` closes only on what is meant for it, and tells you when it moves focus. (D177)

  **Fixed:**

  - The browser can no longer close a dialog with `closeOnEscape` off when Escape is pressed in an element another part of the page moved into it.
  - Dragging a text selection out of the panel no longer closes the dialog.
  - Dialogs nested in the DOM and opened in one render stack in the right order, and focus goes back one dialog at a time when they close together. (A dialog portalled out of its outer one is not nested in the DOM. `Dialog` needs no portal.)
  - The rescue waits for your own effects, so it no longer takes focus from a control you focus after a refused submission, and it still works after React re-orders the focused control.

  **New:**

  - `dismissLabel` on `Dialog` and `Banner` translates the name of the icon-only close button.
  - The `reveal-once` pattern shows a secret one time, with a warning, a copy button and one way out.
  - The `destructive-confirm` pattern starts focus on Cancel, links the consequence to the dialog so a screen reader hears it on opening, and has optional parts: a reason, an acknowledgement and a refusal from the server. Its page in the docs MCP has a second preset with all of them.
  - A `DescriptionItem` you make focusable draws Psi's focus ring, through the new `--psi-description-list-focus-ring`.
  - The docs show how a footer button submits a form in the dialog's body, and how focus moves when a menu item opens a dialog.

  **Upgrade notes:**

  - `Dialog`: `onFocusReturn` is also called with `reason: "rescue"`, while the dialog is still open, when the focused control inside was removed or disabled. If your handler should act only when the dialog closes, check `event.reason`. An exhaustive switch over `DialogFocusReturnReason` needs the new case.
  - `Dialog`: `initialFocus` may be a function that returns the element, so code that reads `.current` from that prop must handle a function.
  - `Dialog`: the rescue moves focus about a frame after the control is gone, so a test must wait for it.
  - `Dialog`: `onCancel` no longer runs for an Escape in an element another part of the page moved into the dialog. Use `onClose`.
  - `Dialog`: a click on the backdrop closes it only when the press began there.
  - `Dialog`: dialogs nested in the DOM that close together return focus one dialog at a time.
  - `Dialog`: when dialogs nested in the DOM open in one render, the inner one is on top. The outer one used to cover it.
  - `Dialog`: a centred one is exactly `width` px wide. It was 2px wider.
  - `Checkbox`: the box is 18px in an app that sets `box-sizing: border-box` on every element. It was 16px there.
  - `DescriptionItem`: one you make focusable draws Psi's focus ring.

- 98990f3: Buttons and shared utilities (D179).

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

- b33ce4c: `Table` gets column widths, stable hooks, a header that sticks as one piece, and a guide for live data (D181).

  - **Column widths.** `<Table layout="fixed">` with `width` on `TableHeaderCell` (px, or a string such as `"30%"`), so tables stacked on one page line up whatever their rows hold. The default layout is unchanged.
  - **Your own sorting.** On a column `Table` does not sort, `TableHeaderCell` keeps the `aria-sort` you pass; it used to remove it. `TableSortMark` is the arrow `Table` draws, for a column you sort yourself.
  - **Several header rows** stay in order under `stickyHeader` instead of sliding over each other, and the select-all cell spans them all. If you added an empty header cell to make up for it, remove it.
  - **Select-all finds every row** that is on the page, whatever component of yours rendered it. A row component no longer needs a prop called `rowId`.
  - **Stable hooks:** `data-psi-input`, `data-psi-select`, `data-psi-table-cell` and `data-psi-table-header-cell`, and the naming rule for all of them in the Theming guide.
  - **Docs.** A Live data guide, with the number of rows `Table` was measured at. `selected` says what happens to rows on other pages, and `stickyHeader` says how to keep a focused row out from under a header that sticks to the page.
  - **Patterns.** The `data-table` preset holds its sort and selection in state. The page-size `Select` in `table-pagination` and `cursor-pagination` is 80px wide. In the MCP server's pattern data, a state entry may be `null` or an empty set, with a `type`.
  - The Theming section of a component page says that hover and pressed colours derive from the resting one only where they do.

  **Upgrade notes:**

  - `TableCell` and `TableHeaderCell`: have `data-psi-table-cell` and `data-psi-table-header-cell`.
  - `Input` and `Select`: the native element has `data-psi-input` or `data-psi-select`.
  - `Table`: under `stickyHeader` the `<thead>` sticks, and no longer each header cell.
  - `Table`: with `selectable` and several header rows, the select-all cell has a `rowspan` over all of them. If you added an empty cell to make up for it, remove it.
  - `Table`: select-all also counts rows inside a component of yours that takes no `rowId` prop. It used to miss them.
  - `Table`: a row inside such a component, with no row header or `selectLabel`, has its position in its checkbox's name: `Select row 3`. It was `Select row`.
  - `TableHeaderCell`: keeps your `aria-sort` on a column `Table` does not sort. It used to drop it.
  - MCP `PatternEntry`: a state's `initial` may be `null` or `[]`.

- fe871ea: The MCP server answers what changed for an app between two releases (D183). `get upgrade:0.46.0` lists what an app can notice after upgrading from 0.46.0 with none of its own code changed: DOM and attributes, focus, names and announcements, sizes and looks, behaviour. `upgrade:0.46.0..0.48.0` ends at a release, and `upgrade:all` returns every release that has notes. The changelogs carry the same list for each change, from 0.46.0 on.

  **Upgrade notes:**

  - `init`: the block it writes has one more line, with the `upgrade:` id to ask for after the next upgrade.
  - `PsiIndex` and the inputs of `buildIndex`: have a required `upgrades` list, so code that builds an index itself must pass one.

### Patch Changes

- fe53981: Tabs that fit any width, pagers that say the new page, copy buttons with a name of their own, and actions beside the page heading. (D182)

  - **`Tabs`: a list that does not fit scrolls sideways** in one row instead of wrapping. The selected tab is scrolled into view. An end that hides tabs fades, and an arrow there scrolls to them: `>` while there is more, then `<` back to the start. A list that fits looks as before.
  - **`Tabs`: move focus to a tab by its value.** `handleRef` gives your application `focusTab("billing")`, for example to go to the tab that holds an error.
  - **`Tabs`: one set inside another keeps its own direction.** A horizontal set in a vertical set's panel used to be drawn as a vertical one.
  - **`Pagination` says the new page** after Previous or Next: "Page 3 of 12". `pageMessage` translates it and `announce={false}` turns it off. `CursorPagination` does the same when you pass `page`.
  - **`CopyButton` takes a `ref` and an `aria-label`**, which begins with the visible label: "Copy invoice number INV-204" for a button that shows "Copy".
  - **`PageHeading` takes `actions`**: the heading and its buttons share one row, and the buttons go under it on a narrow screen.
  - **Patterns.** `copyable-id` now asks for the term, the layout and the button's size. The new `copyable-cell` is a table column with a copy button in every row.
  - **`SegmentedControl` honours `hidden`**, and one with `overflow="select"` that starts out hidden measures its labels when it is shown.
  - Every component that takes a `ref` and keeps one of its own now runs the cleanup that a React 19 callback ref returns.

  **Upgrade notes:**

  - `TabList`: a horizontal list that does not fit is one row that scrolls. It wrapped onto more rows, so it was taller.
  - `Tabs`: a horizontal set has `min-width: 0`, so as a flex or grid item it can be narrower than panel content that cannot shrink. It used to be held open by it. Give it `min-width: auto` through `className` to keep that.
  - `TabList`: an element around `Tabs` that sizes to its content, such as a flex or grid item, needs `min-width: 0`, or the list widens it instead of scrolling.
  - `TabList`: the `tablist` element sits in a box of its own, which also holds the arrow (`aria-hidden`) and takes your `className`. A selector that expects your class on the `tablist`, the tabs as direct children of your class, or the `tablist` as a direct child of `Tabs` or `TabsBar` no longer matches. `ref` is still the `tablist`. A `justify-content` in your class no longer reaches the tabs; set `justify-content: safe center` on `.your-class [role="tablist"]`.
  - `TabList`: the line under the tabs is an inset shadow on that box, over 1px of padding in the list. It was a `border-bottom`, so your CSS that removes or recolours that border has no effect, and CSS that sets a whole border adds a second line. Set `--psi-tabs-list-border` instead.
  - `TabList`: the list clips what sticks out of it, such as a badge placed over a tab's top edge.
  - `TabList`: while it overflows, the list has `tabindex="-1"` and a `data-overflow` attribute. `TabList`, `Tab` and `TabsBar` always have `data-orientation`.
  - `Tabs`: a horizontal set inside a vertical set's panel is drawn horizontal. It was drawn vertical.
  - `SegmentedControl`: `hidden` hides it. The attribute reached the element, but the control stayed visible.
  - `Pagination`: it has one more child, a visually hidden live region that says the page reached with Previous or Next. Pass `announce={false}` if your application announces the page already. Under a `PsiProvider` there is no such child: the provider says the line, or hands it to `onAnnounce`.
  - Components with a `ref`: a cleanup function returned by your callback ref is now called on removal, and the ref is then not called with `null`. Before, most components ignored the cleanup, and called a ref that had not changed again on every render.

- Updated dependencies [95452ee]
- Updated dependencies [5ef553e]
- Updated dependencies [0501b75]
- Updated dependencies [5f55260]
- Updated dependencies [b05f6ba]
- Updated dependencies [344c966]
- Updated dependencies [d23e918]
- Updated dependencies [dd9c2ac]
- Updated dependencies [98990f3]
- Updated dependencies [b33ce4c]
- Updated dependencies [fe53981]
  - @handamade/psi-tokens@0.46.0

## 0.45.0

### Minor Changes

- 0772253: New package `@handamade/psi-charts`: `BarChart` (grouped and stacked, vertical and horizontal), `LineChart`, `Sparkline`, `Stat` and `ChartTable`, on visx 4. They take a typed table whose columns say what they hold, so every number and date formats itself, and money is integer minor units with a required currency. Each chart switches to a table, reads by arrow keys through a polite live region, and tells series apart by order, legend, marker shapes and direct labels as well as colour. They draw only with `--psi-chart-*`: six series in order, then Other and comparisons in `--psi-chart-muted`. A page that draws charts imports `@handamade/psi-charts/styles` after the five Psi stylesheets; development builds warn when it is missing. `--psi-chart-muted` now aliases `--psi-border-control` (it was `--psi-fg-tertiary`, under 3:1 in light and acme), and the chart family gains `--psi-chart-focus-ring`. The MCP serves and checks the chart components. (D166)

### Patch Changes

- Updated dependencies [71fccea]
- Updated dependencies [0772253]
  - @handamade/psi-tokens@0.45.0

## 0.44.0

### Minor Changes

- 833df84: Chart colours: six categorical series, `--psi-chart-series-1` to `--psi-chart-series-6`, solved for each theme from six fixed hues. Every series clears 3:1 on the page and on a Panel or Card, and every pair stays apart with normal vision and with protanopia, deuteranopia and tritanopia simulated; Psi's build fails any of its own themes that would break either rule. A theme built with `buildThemeCss` or derived for the `theme` tool still fails when a series cannot reach 3:1, but when two series land closer than ΔE 7 on its canvas it ships the best solve with a warning naming the pair, the view and the value. The values live in `--psi-data-series1` to `--psi-data-series6`. Chart role tokens alias tokens Psi already has: `--psi-chart-muted`, `-axis`, `-grid`, `-baseline` and `-surface`, and `--psi-chart-up`, `-down` and `-warning` for meaning, which should always come with a sign or an arrow. The `theme` tool lists a generated theme's series. (D162)

### Patch Changes

- Updated dependencies [5e7efd6]
- Updated dependencies [833df84]
  - @handamade/psi-tokens@0.44.0

## 0.43.0

### Patch Changes

- Updated dependencies [86072fb]
- Updated dependencies [92978d6]
  - @handamade/psi-tokens@0.43.0

## 0.42.0

### Patch Changes

- Updated dependencies [18b5ba5]
- Updated dependencies [23ade63]
- Updated dependencies [431a125]
  - @handamade/psi-tokens@0.42.0

## 0.41.0

### Minor Changes

- c0e3da0: The MCP server now speaks MCP 2026-07-28, through version 2 of the official TypeScript SDK, and still answers clients on the 2025 protocol versions, hosted and over stdio. A 2026-07-28 client may cache the tool list for 24 hours. The server no longer claims its tool list can change, and the hosted endpoint refuses a list-change subscription at once instead of holding a stream open. A client on a 2025 version now gets each hosted reply as one server-sent event instead of a bare JSON body; the protocol requires every client to accept both. `createMcpHandler` from `@handamade/psi-mcp/http` keeps its signature. `createPsiServer` now returns the SDK v2 `McpServer`, so code that connected it to a v1 transport moves to a v2 one.

### Patch Changes

- Updated dependencies [f127141]
  - @handamade/psi-tokens@0.41.0

## 0.40.0

### Patch Changes

- Updated dependencies [478a526]
  - @handamade/psi-tokens@0.40.0

## 0.39.0

### Patch Changes

- e1b6211: The HTTP handler answers `GET` and `DELETE` with 405 and takes `POST` only. A stateless server has no session to end and sends nothing of its own. Until now it accepted the `GET` for a standalone event stream and held it open forever, so on a serverless host every connected client's stream ran to the platform's timeout and kept an instance alive. Clients carry on with `POST` alone, as the MCP spec allows.
- Updated dependencies [b85411f]
  - @handamade/psi-tokens@0.39.0

## 0.38.0

### Minor Changes

- f5390e6: The MCP knows icons and hooks, hints in Psi's own words, and component pages describe their own component (D145).

  - **Icons in the MCP.** `manifest.json` gains `iconDetails` (the props every icon shares, `SVGAttributes`, and keywords per icon from `src/icons/keywords.json`) and `attributes.json` the icons' SVG attribute set. The MCP serves `icon:<Name>` and `icons:all` pages, `search` finds an icon by name or by what it shows (`search "delete"` → `IconTrash`), and `check` validates an icon's props instead of skipping it.
  - **The overview names every component.** The empty-query overview carries one `component:*` row with the total and every component's name, and an `icons:all` row, in place of eight component briefs; pattern rows get the start of their intent instead of one word.
  - **`check`'s hint ranks the component's own props first**: a close typo, then a prop that says the same in fewer words (`onValueChange` on `Combobox` → `onChange`, not the DOM's `onVolumeChange`), then a DOM attribute. The message names the Psi components the unknown prop belongs to.
  - **Hooks are documented from their source.** `manifest.json` gains `hooks`; the Toast page tables `useToast()` (`show`, `announce`, `dismiss`, `clear` and their options) and the Field page `useFieldControl()`. `search "useToast"` finds `hook:useToast`.
  - **Variant guidance is the component's own.** A generated doc lists only the variants its component takes (Tag: accent, neutral, danger, success | warning) and drops the section when none has guidance (Card, Skeleton). The `success | warning` entry no longer says "Tag only".
  - **A destructive confirmation is `neutral` Cancel, `dismissible={false} closeOnEscape`.** The `destructive-confirm` preset and the Dialog page's confirm example now match the Dialog's own guidance (D101).

- 4b13e29: Every pattern preset now passes the MCP's `check` (D143). A pattern can declare the `state` it owns and the `inputs` its caller supplies, and its preset then renders as a small typed component that holds its `useState`: `row-actions` and `account-menu` open and close, `tabbed-workspace` switches, `table-pagination` pages, `app-shell`'s sidebar and groups toggle, and `destructive-confirm`, `detail-drawer` and `cursor-pagination` take `open`, `onClose` and their actions as props. `patterns.json` gains optional `state` and `inputs`; the other sixteen presets are unchanged. The build now rejects a pattern that leaves a required prop unbound.

### Patch Changes

- Updated dependencies [f5390e6]
  - @handamade/psi-tokens@0.38.0

## 0.37.0

### Patch Changes

- f96adda: A nested theme keeps the page's geometry (D139), and a `NavBar` brand lines up with the `AppShell` sidebar (D140).

  - **Behaviour change for every app that nests a theme.** Inside an element with its own `data-psi-theme` (a dark sidebar, a dark header, a themed panel), geometry, type and motion tokens now keep the value of the page around them instead of going back to Psi's default. That covers widths, padding, radii, gutters, heights, fonts and similar tokens: `--psi-app-shell-sidebar-width`, `--psi-control-radius`, `--psi-navbar-gutter`, `--psi-card-radius`, `--psi-button-radius`. The value can come from the page theme's `componentOverrides`, from `:root` or from any ancestor. Until now every component token was declared again on each `data-psi-theme` element, so a page theme's `card-radius: 0` (ember's, for one) turned back into 0.5rem inside a dark region, and a header under a dark theme read a 16rem sidebar whatever the page set. **Colour tokens do not change:** they are still declared on every theme and resolve against the nested theme's palette, and a page theme's colour overrides stay in the page theme.
  - **A dial set by hand on a nested theme's element no longer reaches its aliases.** `<div data-psi-theme="dark" style="--psi-control-radius: 3px">` changes `--psi-control-radius` there, but `--psi-button-radius`, `--psi-input-radius` and the other tokens that read it keep the page's value. Put the dial in that theme's `componentOverrides` instead, where it reaches them: a theme that overrides a token now declares the geometry tokens that read it again in its own block. Or set the aliases beside the dial.
  - **`components.css` declares each component's tokens in two rules:** `:where(:root)` for geometry, type and motion, and `:where(:root, [data-psi-theme])` for colour. Both have zero specificity, so a theme's `componentOverrides` still win regardless of import order.
  - **The theme gate refuses a geometry override that binds a colour** (`ThemeGateError`, scope violation group `"page"`). Such a value would carry the page's resolved colour into every nested theme, unchecked against its contrast. No shipped theme does this.
  - **`NavBar brandAlign="sidebar"`** sizes the brand slot to the `AppShell` sidebar, so a leading `<IconButton aria-label="Menu"><IconMenu size={16} /></IconButton>` puts its icon on the column where the sidebar's `NavTree` icons start, and the links or actions start where the page starts. The row is laid out fluid. It mirrors in right-to-left, keeps its place when the sidebar closes, and works under a header with its own `data-psi-theme`. New tokens: `--psi-navbar-brand-width` (the sidebar's width), `--psi-navbar-brand-inset` (12px) and `--psi-app-shell-sidebar-padding` (8px, the sidebar's inset, which was fixed until now).

- Updated dependencies [7625788]
- Updated dependencies [4a23c86]
- Updated dependencies [3a90a75]
- Updated dependencies [f96adda]
  - @handamade/psi-tokens@0.37.0

## 0.36.0

### Patch Changes

- 4c99abe: A `Field` wires every control the same way (D135).

  - **Inside a `Field`, the Field's `id` wins over the control's own.** This changes which `id` wins: until now a caller's `id` on an `Input`, `Select` or `Textarea` beat the Field's and silently disconnected the label, so the control had no name. Now the control always takes the id the `<label for>` points at, and the caller's is not used. To give a control a known id, set it on the Field: `<Field htmlFor="email">`. In development the control warns once when a caller's `id` differs.
  - **While the Field has an error, the control is `aria-invalid`; while it is required, the control is `required`,** whatever the caller passes. A caller's `aria-invalid={false}` no longer hides an error that is on screen. While the Field sets neither, a caller's own `aria-invalid` or `required` still stands. `aria-describedby` is joined, as before.
  - **This includes a `Checkbox` in a group `Field`:** a caller's `aria-invalid={false}` on one box in an invalid group no longer clears it (it did since D108).
  - **`Checkbox` and `Switch` take a `Field`'s wiring outside group mode,** as `Input` and `Select` do: its id, its message in `aria-describedby`, `aria-invalid` and `required`. They are named by the Field's label and their own, e.g. "Notifications Email me weekly", and described by the Field's error or description. A Field without a label leaves the box's own name. In a group Field they take `aria-invalid` only, `Switch` now as `Checkbox` does. Spreading `useFieldControl()` onto a box is no longer needed. That spread replaced the box's own name with the Field's label.
  - **`--psi-toolbar-control-width` reaches the control of a top-labelled `Field`** that is a direct `Toolbar` child (an `Input`, a `Select` or a `Combobox`), as it reaches a bare control. A labelled filter row is now as even as an unlabelled one: the `filter-form` and `date-range-filter` presets' controls go from their content width (about 172, 80 and 141px) to 200px. A Field's `controlWidth` replaces the token. A side-labelled Field (`labelPosition="start"`, such as "Rows per page") keeps its content width. `Field` marks its root with `data-psi-field`.

- Updated dependencies [4c99abe]
- Updated dependencies [d2828e6]
  - @handamade/psi-tokens@0.36.0

## 0.35.0

### Patch Changes

- e0e9f94: A segmented control: `SegmentedControl` and `Segment` (D132).

  - **One pill, two jobs.** A row of 2–4 text segments with one selected, shown by the accent tint, the accent label and a 1px inset ring, so never by colour alone. With `value` and `onValueChange` it is a radio group for a setting that applies at once, wherever it sits: `<SegmentedControl aria-label="Color scheme" value={v} onValueChange={setV}>`. Without them, inside `<Tabs>` it is the tab list, in place of `TabList`, and its segments switch the `TabPanel` of the same value; `Tabs` owns the value. Controlled only.
  - **Keyboard.** One tab stop; the arrows move and select, wrapping (both axes as a radio group, Left/Right as a tab list); Home and End. A `disabled` segment uses `aria-disabled` and is skipped.
  - **Sizes** `24 | 32 | 40` (default 32), the height of a Button of the same size. The control never wraps: it is as wide as its labels and truncates them in a narrower container; `fill` stretches it and shares the width equally. Four one-word segments fit a 320px phone at size 32.
  - **Tokens** `--psi-segmented-*`, on the semantic layer and the control ramp. The shape is a pill (`--psi-radius-full`) whatever the theme's control radius. No new contrast pair.
  - **Tabs** shares its tab-stop rule (D93) and keyboard with it, and `Tabs`' body slot accepts `SegmentedControl`. Two changes to `Tabs`:
    - **A `TabPanel` hides its `Tabs` from its content**: children render under an empty `TabsContext`. A `Tab` or `TabList` stranded in a panel now throws instead of joining the outer tab set, and code of your own that reads the exported `TabsContext` inside a panel now gets `null`.
    - **Fix:** since 0.34.0 the arrow keys reach a disabled tab (D131), and a click on another tab after that left two tab stops. Each tab now re-takes its own when the stop moves.
  - **MCP `search`**: a query's results now fill to the response budget, best first, as the overview's already do. `Segment` made `button` match one component more and pushed that answer past 6,000 characters.

- Updated dependencies [e0e9f94]
  - @handamade/psi-tokens@0.35.0

## 0.34.0

### Minor Changes

- 6c05ff4: The MCP answers with the docs (D129). `get` now returns each docs page's own markdown, the same text as psi.kurkin.de/docs/…/<page>.md, examples included, **instead of JSON**: anything that parsed `get`'s JSON must read markdown instead. Two new tools: `theme` derives a light and dark theme, solved to WCAG AA, from one colour or a hue, and `check` reports JSX that uses Psi's API wrongly (unknown exports, props and values, missing required props, slot contracts, missing accessible names). None of the four tools writes files or calls a model. `manifest.json` gains `attributes`, `accessibleName` and `contracts`, with the pass-through attribute names in `dist/attributes.json`; `@handamade/psi-tokens/generate` exports `parseColor`, `contrastReport` and `ACCENT_CHROMA`. In `@handamade/psi-mcp`, the `Detail` type export is removed, and `buildIndex` now returns `BaseIndex`, the index without its baked `docs`. `createPsiServer(store, version)` now takes a third argument, the `index`; `Store` gains `suggest`, and `get` returns a `Page` (`{ id, kind, title, markdown }`).

### Patch Changes

- Updated dependencies [6e1bbe5]
- Updated dependencies [6c05ff4]
- Updated dependencies [712e86a]
  - @handamade/psi-tokens@0.34.0

## 0.33.0

## 0.32.0

## 0.31.0

## 0.30.0

## 0.29.0

## 0.28.0

## 0.27.0

## 0.26.0

### Minor Changes

- 5906b2a: Two more form controls: Textarea and RadioGroup (D104), and a `feedback-form` pattern that demands both.

  - **`Textarea`**: the Input recipe on a native `<textarea>`, wired by a `Field` like `Input`. `minLength` and `maxLength` are native. With `maxLength`, a counter under the control shows `{length} / {maxLength}`. It is not a live region; it joins `aria-describedby`, so it is read with the field on focus. `showCounter={false}` hides it. There is no `size`: the height is `rows`, 3 by default.
  - **`RadioGroup` and `Radio`**: native radios sharing one name, so the browser supplies Tab and the arrow keys. Controlled (`value`, `onValueChange`) or uncontrolled (`defaultValue`), with `disabled` and `orientation`. Inside `<Field group>` the fieldset and legend name the group and `RadioGroup` adds no role. Standalone, it is `role="radiogroup"` and needs `aria-label`. A required or invalid Field makes every radio `required` and `aria-invalid`.
  - **Tokens** `--psi-textarea-*` and `--psi-radio-group-*`, all aliases of existing gated semantics, so no new contrast pair. `FieldContextValue` gains an optional `group` flag.
  - **Pattern `feedback-form`**: a required category as radios, a bounded description with a counter, and a submit button. 50 components, 24 patterns.

## 0.25.0

### Minor Changes

- 6fcf305: The search overview has room for more patterns (D100). In `search("")`, a pattern row is now `{id, kind, summary}`: it no longer carries `title`, which only repeated the id after `pattern:`.

  - At 23 patterns the overview had already cut every pattern summary to `"…"`, and the next pattern would have pushed a component out. With the repeated title gone, the overview keeps every topic, every pattern and at least 8 components through 32 patterns, and the pattern summaries get their first words back.
  - Keyword search is unchanged: `search("delete confirmation")` still returns `{id, kind, title, summary}`, and ranking still reads the full stored briefs.
  - Read a pattern's name from `id` in an overview row. TypeScript: `Store.search()` now returns `SearchBrief[]`; `SearchBrief` and `OverviewPatternBrief` are exported beside `Brief`.

## 0.24.0

### Minor Changes

- 5bb40f4: A menu holds a line of text that is not an action (D99), and a new `account-menu` pattern demands it.

  - **New component `MenuText`**: a line such as a build identifier, inside the `role="menu"` element with no role of its own. It is in the accessibility tree as a child of the menu, never focused, never a `menuitem`, and the arrows, Home, End and typeahead skip it. It is never `aria-hidden`.
  - **`Menu` declares `aria-describedby`.** Give a `MenuText` an `id` and pass that id to make the line the menu's description, which some screen readers speak when the menu opens. It is off by default.
  - **New token `--psi-menu-text-fg`** = `--psi-fg-secondary`, already gated at 4.5:1 on the menu surface.
  - **New pattern `account-menu`**: a ghost trigger with the user's name, account actions, _Sign out_, and a `MenuText` line last. 47 components, 23 patterns.
  - In a menu's focus mode, a screen reader reaches the line by browse mode or the VoiceOver cursor. Placement was measured with axe and Chromium's accessibility tree, not with a screen reader; check it with yours.

## 0.23.0

## 0.22.0

## 0.21.0

## 0.20.0

## 0.19.0

## 0.18.0

### Patch Changes

- b680d52: Toolbar's direct form controls stop stacking, and every composition
  pattern now has a real, mounted Storybook story.

  `filter-toolbar` composes a bare `Input`/`Select` directly under `Toolbar`
  — the pattern most likely to be copy-pasted verbatim, and the one that
  rendered wrong: `Toolbar`'s flex-wrap row had no constraint on its
  children, and `Input`/`Select`'s own `width: 100%` became their flex-basis
  as direct flex children, so each control claimed the full row and the
  toolbar stacked vertically instead of reading as one. `Field`-wrapped
  usage (as `apps/ledger`'s filter row already does) was never affected.

  `Toolbar` gains `--psi-toolbar-control-width` (200px default) and a
  scoped rule giving its own direct, unwrapped `input`/`select` children a
  deliberate width, matching the effect existing hand-written `Toolbar`
  stories already worked around one-off with inline styles.

  Separately: every pattern in `patterns.json` (13 today) now renders as a
  real, registered React element tree in its own generated Storybook story
  with a VR baseline — `renderPresetElement`, a sibling to the existing
  `renderPreset` JSX-string emitter, so a pattern's documented composition
  and its rendered layout can no longer silently drift apart, and a future
  pattern gets a story automatically rather than needing one hand-written.

## 0.17.0

### Minor Changes

- 964c40f: `.psi-sr-only`, a public visually-hidden utility.

  Psi had no public way to hide content visually while keeping it in the
  accessibility tree — the technique existed only as private, byte-identical
  CSS duplicated across Toast, Checkbox and Switch, and nothing in `llms.txt`
  documented the convention. `.psi-sr-only` ships from `utilities.css`,
  generated the same way every other hand-written utility family is (D79), so
  it appears in `guidance.json` → `utilities.classes` automatically.

  Toast, Checkbox and Switch now consume it instead of their own private
  copies — internal cleanup only, no prop, behavior, or ARIA change (D80).
  The shared recipe also adds `clip-path: inset(50%)` alongside the legacy
  `clip: rect(0 0 0 0)`, a correctness fix none of the three private blocks
  had. One behavioral consequence: this hiding now lives in
  `utilities.css` rather than shipping inside `@handamade/psi-react/styles`,
  so consumers who had been omitting `utilities.css` will see a raw
  unstyled checkbox/switch input and a visible "Success:"/"Warning:"/"Error:"
  prefix in toasts, instead of merely mis-themed content. `utilities.css`
  is already documented as required (`NavBar` has depended on it the same
  way), so the risk is low.

## 0.16.0

### Minor Changes

- 1025e4a: Pagination clamps an out-of-range page, and the utility roster is machine-readable.

  `Pagination` given a `page` beyond `pageCount` rendered a pager with
  `aria-current="page"` on nothing — assistive tech reported no current page. It
  now renders from an effective page clamped into `[1, pageCount]`, warns in
  development, and renders no page buttons when there are no pages (D78).

  `guidance.json` gains `utilities` — every utility class, generated from the same
  source as the CSS. The icon set got this in 0.15.0; the 146 utility classes had
  no machine-readable form at all, so `psi-m-*` and `psi-p-*` could only be found
  by reading `utilities.css` (D79).

## 0.15.0

### Minor Changes

- ef349ef: The manifest carries the icon roster. `manifest.json` gains `icons: string[]`,
  so the icon set has a machine-readable form for the first time — consumers and
  agents no longer have to read the barrel to know what exists.

## 0.14.2

### Patch Changes

- c3ebceb: Fix: `IconMoreHorizontal` is importable (D74)

  0.14.0 shipped `IconMoreHorizontal` and a `row-actions` pattern whose preset
  renders it:

  ```jsx
  trigger={<IconButton aria-label="Actions" variant="ghost"><IconMoreHorizontal /></IconButton>}
  ```

  but the icon was never re-exported from the package root, so that preset was
  code no consumer could compile:

  ```
  TS2305: Module '"@handamade/psi-react"' has no exported member 'IconMoreHorizontal'.
  ```

  `src/index.ts` re-exports icons through a hand-written list, and the new icon
  was added to `src/icons/index.ts` only. Everything in-repo stayed green: the
  build compiles the barrel, and the pattern validator resolved the requirement
  against the **source directory**, where the file plainly exists.

  That resolution target was the actual defect. D71 added `requires` so a pattern
  could not reference an affordance that does not exist, and its own comment
  claimed reading the directory meant "a file that exists but was never exported
  still fails to resolve" — which is the opposite of what reading a directory
  does. It now resolves against the package's public export surface, so an icon
  that is not importable cannot satisfy a pattern.

  Two tests pin it: every icon in the barrel must be re-exported from the root,
  and every rooted icon must have a file. With the export removed, three tests
  fail — including the backlog-empty gate, because `row-actions` correctly goes
  blocked.

  Found by the D68 external consumer run against the published 0.14.0 tarball —
  the second real packaging bug that gate has caught, and the second invisible to
  every in-repo check.

## 0.14.1

### Patch Changes

- 52ac567: The manifest now describes `children`, and patterns can set `aria-*` (D72–D73)

  `dist/manifest.json` listed `children` for 12 of 34 components while 31 accept
  it, so an agent cross-checking its output strictly against the manifest — which
  is exactly what the generation eval asks for — would flag correct code as an
  invented prop. Three consecutive eval runs reported it.

  The cause was not the prop filter, which is what the previous cycle recorded.
  Measured against the real parser: **`react-docgen-typescript` reports
  `children` only when the declaration carries a JSDoc comment.** Whether the
  interface extends an `HTMLAttributes` type, and whether the type is written
  `ReactNode` or `React.ReactNode`, make no difference — all four combinations
  drop it, and adding a comment to any of them restores it. The twelve that
  worked were simply the twelve that documented it.

  So `children` is now documented on all 31 components that take it. `Input`,
  `Pagination` and `MenuSeparator` still omit it, and should: publishing a prop
  that does not apply is worse than omitting one that does.

  **Patterns can also set `aria-*` props on any component.** Previously the
  pattern validator rejected `aria-label` on `Input` because the manifest had no
  such prop, which left the shipped `filter-toolbar` pattern with a `Select` that
  had no accessible name. Every component spreads its rest props onto a DOM
  element, so every `aria-*` attribute is valid on every one of them — the
  manifest's silence was never a claim otherwise. `filter-toolbar` now names both
  of its controls.

  No runtime change: the component declarations are documented re-statements of
  members the prop types already had.

## 0.14.0

### Minor Changes

- 30da157: DescriptionList, IconMoreHorizontal, and patterns that can render themselves (D70–D71)

  The 2026-08-07 generation eval returned two improvisations, and both were the
  same defect: **a shipped pattern whose required parts did not all exist.**
  `row-actions` specified an icon trigger the 25-icon set had no glyph for;
  `detail-drawer`'s entire body was the sentence "[key-value summary of the
  selected record]". Both declared `gaps: []` truthfully, because `gaps` only
  covers components named in `compose` — and what was missing was named in
  `content`, as prose, where nothing looked.

  **New — `DescriptionList` + `DescriptionItem`:** a `<dl>` of term/value pairs.

  ```tsx
  <DescriptionList layout="inline">
    <DescriptionItem term="Date">7 Aug 2026</DescriptionItem>
    <DescriptionItem term="Amount">$1,240.00</DescriptionItem>
  </DescriptionList>
  ```

  `stacked` (default) puts the term above its value; `inline` is a two-column
  grid, which is what a drawer wants. The term is a prop and the value is
  children, matching `Field`'s `label` idiom. Each item renders
  `<div><dt/><dd/></div>` — the HTML5 grouping element — so the native
  term/value association assistive tech relies on stays intact.

  **New — `IconMoreHorizontal`**, the ellipsis glyph `row-actions` always asked
  for.

  **Patterns can now declare the affordances their content depends on**, via an
  optional `requires` array resolved against the manifest (`kind: "component"`)
  or the icon roster (`kind: "icon"`). An unresolved entry becomes a gap, which
  blocks the pattern through the machinery that already existed — now fed from
  content as well as from the compose tree. `row-actions`' preset emits
  `<IconMoreHorizontal />` instead of `[icon]`, and `detail-drawer`'s emits a
  real `DescriptionList` instead of a sentence. Both presets are now code you
  can paste.

  This does not make the bug impossible — nothing can stop an author from
  writing a placeholder and declaring nothing — so the build also prints every
  bracketed content placeholder (19 today, 17 of them legitimately consumer
  copy), making a new silent one visible rather than invisible.

  Also fixed: `packages/react/README.md` omitted `utilities.css`, listing four
  stylesheets where there are five, and `guidance.rules` now states when a
  control takes a `Field` and when it does not — `filter-toolbar` and
  `table-pagination` previously contradicted each other.

## 0.13.1

### Patch Changes

- d51e60b: Fix: the documented stylesheet import now typechecks (D68)

  ```ts
  import "@handamade/psi-react/styles";
  ```

  — what every doc tells you to write — was a TypeScript error in a standard
  TypeScript + Vite consumer:

  ```
  TS2882: Cannot find module or type declarations for side-effect import
  ```

  `vite/client` declares `*.css`, which covers the four
  `@handamade/psi-tokens/*.css` imports, but `./styles` carries no `.css`
  extension so the glob never matched it, and the export had no `types`
  condition to fall back on. Only the undocumented `./styles.css` spelling
  worked.

  Both spellings now carry a `types` condition pointing at an emitted
  `dist/styles.d.ts`, so either one typechecks. No API change and no runtime
  change — the CSS shipped is identical.

  Found by the arc's first external consumer run: a scratch npm project outside
  the workspace, installing the published 0.13.0 tarballs. The bug was invisible
  in-repo because pnpm links resolve the package through the filesystem and never
  evaluate an export condition. `scripts/package-exports.test.ts` now guards the
  conditions, the declaration's existence, and that every export target lives
  under `dist/` and survives a build.

## 0.13.0

### Minor Changes

- f3e8f08: Tabs — the coverage arc's last gap (D67)

  Adds `Tabs`, `TabList`, `Tab` and `TabPanel`, closing `tabbed-workspace`.
  **Every composition pattern now composes only components that exist.**

  ```tsx
  <Tabs value={view} onValueChange={setView} orientation="horizontal">
    <TabList aria-label="Saved views">
      <Tab value="all">All</Tab>
      <Tab value="flagged">Flagged</Tab>
    </TabList>
    <TabPanel value="all">…</TabPanel>
    <TabPanel value="flagged">…</TabPanel>
  </Tabs>
  ```

  - **Controlled-only**, per D50/D53/D62: `value` and `onValueChange` are
    required, there is no `defaultValue`, and Tabs never selects itself.
  - **Values are strings, not indices** — an index breaks the moment a tab is
    inserted. `Tab` and `TabPanel` pair by value, so source order need not match.
  - **Automatic activation**: arrow keys move focus and selection together, along
    the orientation's axis, with wrap. Home/End jump to the first/last enabled
    tab. Disabled tabs are skipped and use `aria-disabled`, so they stay
    discoverable. There is no manual-activation mode.
  - **Every panel renders; unselected ones get `hidden`**, so `aria-controls`
    always resolves and panel DOM state survives a switch. For an expensive
    panel, render less _inside_ it rather than omitting the `TabPanel`.
  - `TabList` owns the roving tabindex — the whole list is one tab stop, and
    `Tab` from it lands on the active panel.

  New `--psi-tabs-*` tokens aliasing the semantic layer and the D54/D55 control
  ramp. No new contrast pairs.

  Also widens the D46 `border` scope group to accept the logical longhands
  (`border-inline-start` and siblings). The group already carried every physical
  longhand and both logical shorthands, so their absence was an omission — and
  the logical form is the one that survives RTL. Found by the gate itself.

## 0.12.0

### Minor Changes

- a4cdcca: Dialog gains `placement` — a drawer is a placement, not a component (D66)

  ```tsx
  <Dialog open onClose={…} placement="inline-end" title="Transaction detail" />
  ```

  `placement` is `center | inline-start | inline-end`, defaulting to `center`.
  The `inline-*` values pin the panel full-height to that edge — that is Psi's
  drawer / side sheet, and **there is deliberately no `Drawer` component**.

  Everything a drawer needs beyond position, `Dialog` already owns: `showModal()`
  modality, the platform focus trap, `aria-modal`, focus restore, the inert
  background, `onClose(reason)` across esc/backdrop/close-button, the
  `dismissible` gate, and the title/footer slots. A sibling component would have
  to duplicate or wrap all of it — which is how a design system ends up with two
  subtly different focus traps.

  - **Placement changes position and nothing else.** Modality, focus behaviour
    and the dismissal reasons are identical under every value; a test asserts the
    full dismissal contract holds for all three.
  - **Logical, not physical** — `inline-start` / `inline-end`, so an RTL theme
    flips without a second code path.
  - `width` (`400 | 560 | 720`) is reused as the drawer's width; the height is
    always the viewport.
  - A drawer's panel scrolls internally so a `dismissible={false}` footer stays
    reachable.

  The `detail-drawer` composition pattern is unblocked and now composes `Dialog`,
  so an agent asking for a slide-over gets working JSX. No new tokens and no new
  contrast pairs — the drawer binds the existing `--psi-dialog-*` family.

## 0.11.0

### Minor Changes

- 28cf5cd: Toast — the feedback tier (D64–D65)

  Adds `Toast`, `ToastRegion`, `ToastProvider` and `useToast()`, closing the
  `action-feedback` pattern's gap. Drawer and Tabs are the coverage arc's
  remaining two.

  - **`Toast`** is presentational and controlled, like Dialog (D50) and Menu
    (D53): it holds no state, runs no timer and never removes itself —
    `onDismiss` reports and the owner disposes. Variants are Tag's status axis
    (`neutral | success | warning | danger`), not the flat action variants, and
    each variant's meaning is announced by a visually hidden status word rather
    than by colour alone.
  - **`ToastRegion`** renders two always-present live wrappers (polite and
    assertive) and routes toasts between them by variant. Both stay mounted when
    the queue is empty, because a live region only announces mutations to a
    subtree that already existed. It sits on the native top layer via
    `popover="manual"`, so a toast raised while a modal `Dialog` is open is still
    painted above the backdrop and still announced — though not clickable until
    the dialog closes, since `showModal()` makes everything outside the dialog
    inert.
  - **`ToastProvider` + `useToast()`** own the queue, the eviction limit and the
    auto-dismiss timers. Timers pause while the pointer or focus is inside the
    region and resume with the time remaining (WCAG 2.2.1); toasts carrying an
    action get a longer lifetime so the affordance cannot vanish before it is
    reached.

  New tokens: `--psi-toast-*`, aliasing the shared surface family. Three contrast
  pairs join the WCAG AA matrix (`fgSuccess`/`fgWarning`/`fgDanger` on
  `bgSecondary`), all passing across light, dark, acme and ember.

  Also adds the `IconInfo`, `IconAlertTriangle` and `IconAlertCircle` icons.

## 0.10.0

### Minor Changes

- 1bc82f1: Table family and Pagination — ledger arc cycle 2 (D62–D63).

  `Table` ships as a compound family of six — `Table`, `TableHead`, `TableBody`,
  `TableRow`, `TableHeaderCell`, `TableCell` — rendering native
  `<table>/<thead>/<tbody>/<tr>/<th>/<td>` semantics, so it is legible to screen
  readers without ARIA reconstruction.

  It holds no state. `sort`/`onSortChange` and `selected`/`onSelectionChange` are
  controlled, extending D50 and D53, so the same code works unchanged against a
  backend that sorts and paginates. `sortable` and `selectable` only enable the
  affordances; `size` is `32 | 40 | 48` px with rows aliasing the D54/D55 control
  ramp, so a 32px row and a 32px Button are the same 32px from one source.

  `numeric` cells align right **and** render tabular figures, via a new
  `--psi-font-variant-numeric` token also exposed as a `.psi-tabular` utility — a
  column that aligns but whose digits jitter between rows defeats the purpose.

  `Pagination` is a standalone numbered pager with ellipsis truncation,
  `aria-current="page"`, a labelled `nav` landmark, and an inert ellipsis. It is
  not a Table family member: the `table-pagination` pattern composes it as a
  Toolbar sibling of a page-size `Select`. `onPageChange` is required — unlike
  Table's `onSortChange`/`onSelectionChange`, nothing gates whether it matters,
  so an omitted handler is a dead control, not a documented no-op.

  `Checkbox` now declares `aria-label` on its own props interface (applying D60),
  so a table's row-selection checkbox — which has no visible label — is both
  nameable and discoverable in `manifest.json`.

  The `data-table` and `table-pagination` patterns are unblocked and render
  presets. `data-table`'s `head` slot was removed: only `body` yields children, so
  a `head` slot rendered as a prop rather than a header row.

  Also fixed: `emit-manifest.ts` selected docgen's first export positionally, so a
  source file exporting a helper before its component described the wrong export
  in the manifest. It now matches on `displayName` and throws on a mismatch rather
  than falling back silently.

## 0.9.1

### Patch Changes

- 92afb63: The search overview allocates its response budget by kind (D61).

  `search("")` used to fill topics, then patterns, then components until the
  6000-character budget ran out, so whichever kind came last absorbed all
  catalog growth — three more patterns was enough to starve components from six
  down to four. It now reserves a floor of eight components and derives the
  per-pattern summary cap from what remains, so a growing catalog shortens
  summaries instead of dropping items. The `blocked (gaps: …)` suffix is never
  trimmed, so the component backlog survives at any catalog size.

  No API change; keyword search results and ranking are unaffected.

## 0.9.0

### Minor Changes

- 1b7cf8d: The served catalog grows to 13 patterns, and the search overview no longer drops components (D59–D60)

  The index this server bakes at publish now carries **13 composition
  patterns**, five of which declare a component gap — `Table`, `Pagination`,
  `Drawer`, `Toast`, `Tabs`. Consuming agents can read the design system's
  own backlog for the first time, rather than inferring it.

  That growth exposed a bug here. `search("")` fills its response by kind —
  topics, then patterns, then as many components as the 6000-character budget
  affords — so nine new patterns pushed the component tail off the end, down
  from more than five to three. Pattern summaries are now trimmed in the
  overview projection only, and always retain their `blocked (gaps: …)`
  suffix, so the backlog survives the trim. The stored summaries that feed
  keyword ranking are untouched: search results and result ordering are
  unchanged. The overview now carries all 13 topics, all 13 patterns and 6
  components.

  The served manifest also reflects two prop changes in `psi-react`:
  `IconButton.aria-label` is now a required, discoverable prop, and
  `Input.type` is a curated union. See the `psi-react` entry for the
  consumer-facing impact of those.

## 0.8.1

Version bump only — no change to this package. `@handamade/psi-*` are released
in lockstep at one version number, so a fix in any one of them bumps all three.
The 0.8.1 fix is in `@handamade/psi-react` (Menu dismissal correctness, D58).

## 0.8.0

### Minor Changes

- 44d7112: D53 — Menu, the overlay tier. `Menu` + `MenuItem` + `MenuSeparator` on the
  native Popover API: `popover="auto"` supplies the top layer and light dismiss;
  Psi supplies roving-tabindex keyboard navigation with typeahead, focus
  return, and dismissal reasons via `onClose("esc" | "outside" | "item-select")`.
  Controlled-only, like Dialog (D50): Esc and item activation only _report_ a
  dismissal — the popover stays open until the consumer flips `open`. Light
  dismiss (an outside click) is the one asymmetry, forced by the platform: the
  browser hides the popover itself before Menu can intervene, so `open` must
  still be flipped to keep React's state in sync. Zero new dependencies.

  Placement is CSS anchor positioning above the anchor floor (Chrome 125+ /
  Firefox 132+ / Safari 18.2+) and a `CSS.supports`-gated JS branch below it — a
  top-layer element's containing block is the viewport, so the fallback cannot be
  declarative. No collision flip below the anchor floor. Psi's documented browser
  floor is unchanged.

  New `--psi-menu-*` token family, pure indirection onto the D51 surface family,
  so brands retuning `--psi-surface-*` get Menu for free. New `row-actions`
  pattern takes the pattern index to four, all unblocked.

## 0.7.2

### Patch Changes

- Rebuild the served index against tokens/react 0.7.2. `psi-mcp` bakes its
  search index at build time from `packages/react/dist/manifest.json` and
  `packages/tokens/dist/*` (`index-builder.ts`), so the published artifact goes
  stale whenever either upstream package changes — the D46 follow-up moved
  `accent-color` into the `surface` property group, which flows into the
  resolved-token scopes the index serves. No source change; this keeps the three
  packages on the lockstep the 0.7.1 release established.
- Declare the MIT license. All three packages were published with no `license`
  field, which npm reads as all-rights-reserved — the packages were installable
  but not legally reusable, contradicting the open-core intent. Adds
  `"license": "MIT"` to each package and an MIT `LICENSE` at the repo root
  (a copy also sits in each package directory — npm only auto-includes a LICENSE
  from the package's own folder, not the monorepo root).

## 0.7.1

### Patch Changes

- 131f15a: Generated docs stop fabricating API surface (HAN-41): the Theming section now claims `--psi-<component>-*` overrides only when the token family exists, and derived hover/active states only when the family has `-hover` tokens — Toolbar's docs state it has no component tokens instead of inventing them. Tag now lists `children` in the manifest like the other content-bearing leaves.

## 0.7.0

### Minor Changes

- e8ad93c: D51: shared `--psi-surface-*` elevated-surface token family + `Panel` component. Dialog's panel rebinds to the family (zero visual change). Scope gate now follows cross-family component-token refs.
- 4371c74: D52: `Toolbar` — JS-free wrapping row for filter/search controls (`gap` 8|12|16, `role="group"` when labeled). Flips the `filter-toolbar` pattern from blocked to live; its preset now renders.

### Patch Changes

- 2c3bfb9: Manifest now lists the `placeholder` passthrough (HAN-22); `./patterns.json` added to the exports map for parity with `./manifest.json` (HAN-24).

## 0.6.0

### Minor Changes

- 83f2a5e: D47/D48 patterns + contract validator: composition recipes with clarifying parameters in `patterns/*.json` (seeds: settings-form-row, destructive-confirm, filter-toolbar), validated in `pnpm build` by the single contract validator (all D48 error classes throw; `gaps` print as the machine-readable backlog); generated `dist/patterns.json` carries gap-annotated recipes and deterministic preset JSX. psi-mcp: pattern intents join `search`, `get pattern:<id>` returns full recipes (no new tools, D43); `init` AGENTS.md gains the pattern-first composition rule. Field declares D45 slot contracts (label/body/description). Seeds are validated against the real manifest (Switch's parameterless reality, Tag's onDismiss).

## 0.5.0

### Minor Changes

- b30e35c: New `Dialog` component (D50): modal on the native `<dialog>` top layer —
  controlled `open`/`onClose(reason)`, title/footer slots, width 400|560|720,
  dismissible gate over Esc/backdrop/close-button. First D45 slot contracts:
  `manifest.json` component entries now carry `slots` (authored for Dialog,
  explicit `[]` elsewhere), validated at build. New `--psi-dialog-*` tokens.
  The psi-mcp index passes slot contracts through (`get component:Dialog` returns them).

## 0.4.1

### Patch Changes

- 2b54f64: Agent-surface gap fixes from the HAN-8/HAN-17 verification sessions (HAN-16):

  - **psi-react**: every component now carries a one-line description (TSDoc →
    manifest.json → MCP briefs); NavBar styles raw anchors in its brand/nav-link
    slots (previously browser-default blue); `"./styles.css"` exports alias so
    TypeScript can type the side-effect import without `declare module`.
  - **psi-tokens**: NavBar gains `link-fg`, `link-fg-hover`, `focus-ring`
    component tokens.
  - **psi-mcp**: `getting-started` (topic + init-generated AGENTS.md) now lists
    the required `@handamade/psi-react/styles` import — omitting it renders
    every component unstyled; new `topic:themes` (theme list, data-psi-theme
    mechanics, customer themes) and `topic:scales` (space/size/radius/motion/
    layout values), both searchable — `search "space"` no longer returns empty.

## 0.4.0

### Minor Changes

- cd77458: D43/D44 — agent access. New package `@handamade/psi-mcp`: an MCP server (stdio via
  `npx @handamade/psi-mcp`, hosted Streamable HTTP at https://psi.kurkin.de/mcp) with two
  read-only tools — `search` (briefs over components/tokens/guidance) and `get` (full props,
  token formulas with resolved values in all four themes, topics) — answering from an index
  baked at publish from the generated artifacts. `npx @handamade/psi-mcp init [--claude]`
  generates a marker-delimited agent guide (AGENTS.md/CLAUDE.md) from the same index.
  tokens/react bump in lockstep; no API changes in either.
