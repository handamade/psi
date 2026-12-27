# @handamade/psi-charts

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

## 0.49.0

### Minor Changes

- 3b9e5bd: `LineChart` and `BarChart` take `spacing="time"`, for a column of times within a day. Each row stands at its own time, so a night, a weekend or an hour without data keeps its real width, and a line breaks there. Without it every chart is drawn as before.

  `closed` lists hours to cut out, such as an exchange's nights and weekends. Each cut is a little wider than one step and is marked on the axis, as long as the marks have room. Hours without rows that are not listed stay as wide as they lasted.

  `showTimeZone` on a time column writes the zone after a time, "2 Mar 2026, 14:05 GMT", in the tooltip, the spoken line and the table.

  Shift with an arrow key moves a twentieth of the chart, five categories at least. A chart of 1,000 rows is 20 presses from end to end.

  **Upgrade notes:**

  - `LineChart`, `BarChart`: Shift with an arrow key takes a larger step. It moved one category before, like the arrow alone.
  - `LineChart`, `BarChart`: the accessible name of a chart with more than 100 rows ends in "Use the arrow keys to read values, with Shift for larger steps." It keeps your own words where `keysLabel` is set, on the chart or in `PsiProvider`.

## 0.48.0

### Minor Changes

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

## 0.47.0

### Minor Changes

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

- 93ff163: A font for headings, and fonts an app can set (D195)

  **Fonts**

  - New font role `--psi-font-heading`, the font of every title below the page title: `Text` as `h2` to `h4`, `TableCaption`, `TableHeaderCell`, and the titles of `Dialog`, `InlineAlert`, `Banner` and the charts. It is the body font until you set it. The page title stays in `--psi-font-display`.
  - A theme sets it in `fonts.heading`. An app can set any font role itself, on `:root`, for example for a font picker. The theming guide has a new "Fonts" section.
  - New text styles `--psi-text-heading-*`, each with its utility class, for a title of your own.
  - New tokens for one title at a time: `--psi-dialog-title-font`, `--psi-inline-alert-title-font`, `--psi-banner-title-font`, `--psi-chart-title-font` and `--psi-table-caption-font`.

  **Text styles in parts**

  - Every `--psi-text-*` style also has `-size`, `-line` and `-weight`, such as `--psi-text-14-20-medium-size`, for a data grid or a chart library that takes them apart.

  **Fix**

  - `Textarea` in a nested theme keeps the page's font, as every other field does.

  **Upgrade notes:**

  - `Textarea`: inside a nested theme that names its own fonts, the text goes back to the page's font.
  - `Textarea`: a `--psi-textarea-font` that names another family now applies. The family was ignored.
  - `TableCell rowHeader`: under a theme or a rule that points `--psi-table-24-header-font` (or 32, 40, 48) at another family, row headers keep the table's font. The column headers still take it.
  - `TableCell rowHeader`: where a table's body text is in another font, through `--psi-table-40-font` or a `font-family` of your own, row headers are now in it too. They stayed in the page's font.
  - Titles: an app that redefines a text style such as `--psi-text-14-20-medium` no longer changes `Text` as `h2` to `h4`, `TableHeaderCell`, `TableCaption`, or the title of a `Dialog`, `InlineAlert`, `Banner` or chart. Redefine `--psi-text-heading-14-20-medium` as well.
  - `guidance.json`: the default style for a heading is `heading-24-32-medium`. It was `24-32-medium`. The two look the same until a heading font is set.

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

## 0.46.0

### Minor Changes

- b32330f: New `PsiProvider` and `useAnnouncer()`: one announcer and one set of words for the app (D180).

  - `<PsiProvider>` gives every Psi component one announcer. `Combobox`, `Select`, `Textarea`, `Pagination`, `CursorPagination`, `PointTooltip`, the charts and the toasts speak through its two hidden live regions, and have none of their own. Put it outside `ToastProvider`. It is optional: without it each component speaks for itself, as before.
  - For an app with an announcer of its own, `<PsiProvider announce={false} onAnnounce={(message, { politeness }) => …}>` turns every Psi live region off in one place and hands over each line. A component's own `announce` still wins.
  - `const { announce } = useAnnouncer()` says a line and shows nothing. It needs no `ToastProvider`.
  - `words` sets Psi's fixed words once: the word before struck text, the status words, dismiss and close names, counters, `LongList`'s "Show N more", and the words of `Combobox`, `Select`, `FileInput`, `Table` and others. A prop on the component wins, and the English defaults stay.
  - `PointTooltip` takes `liveRegion={false}` and `onAnnounce`. `BarChart` and `LineChart` take `announce` and `onAnnounce`.
  - A development build warns about a `Combobox`, or a `Select` that loads, inside a hand-written `<label>`: their live text and buttons join the control's name. Use `Field`.

  **Fixed:**

  - A toast or an `announce()` raised while a `Dialog` is open is heard. It used to be silent until the dialog closed.

  **Upgrade notes:**

  - `ToastRegion` and `ToastProvider`: a toast or an announcement raised while a Psi `Dialog` is open is now spoken. If you put a `role="status"` in the dialog for the same text, remove it, or it is said twice.
  - `Dialog`: while it is the topmost open one and the page has a `ToastRegion`, it has two visually hidden `<div data-psi-live-region>` at its end. The page has two more after the `ToastRegion`, until about a second after the last dialog closes.
  - `Combobox` and `Select`: a development build warns when one is inside a `<label>` and its text would join the name.

## 0.45.0

### Minor Changes

- 0772253: New package `@handamade/psi-charts`: `BarChart` (grouped and stacked, vertical and horizontal), `LineChart`, `Sparkline`, `Stat` and `ChartTable`, on visx 4. They take a typed table whose columns say what they hold, so every number and date formats itself, and money is integer minor units with a required currency. Each chart switches to a table, reads by arrow keys through a polite live region, and tells series apart by order, legend, marker shapes and direct labels as well as colour. They draw only with `--psi-chart-*`: six series in order, then Other and comparisons in `--psi-chart-muted`. A page that draws charts imports `@handamade/psi-charts/styles` after the five Psi stylesheets; development builds warn when it is missing. `--psi-chart-muted` now aliases `--psi-border-control` (it was `--psi-fg-tertiary`, under 3:1 in light and acme), and the chart family gains `--psi-chart-focus-ring`. The MCP serves and checks the chart components. (D166)
