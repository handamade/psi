# @handamade/psi-react

## 0.50.0

### Minor Changes

- 6682e32: The app frame says where you are, and takes less room on a dense screen (D225).

  - **A link with `aria-current` in a `NavBar` looks current.** It has the text's full colour and a line under it. Most routers set the attribute by themselves.
  - **`NavBar` takes `hideLinksBelow={560}` or `{960}`**, which leaves its links out of a narrower window. Show them somewhere else there: in a `Menu`, in the sidebar or in a bar of your own.
  - **`AppShell` takes `headerLabel` and `sidebarLabel`**, the names a screen reader says when F6 lands on the header and the sidebar.
  - **A table's sticky header stops under sticky banners.** With `stickyBanner`, a `Table` with `stickyHeader` that scrolls with the page had its header under the banners.
  - **Compact mode reaches the header and the tabs.** Under `data-psi-density="compact"` a `NavBar` is 48px tall, and a panel stands 12px under its tabs. `--psi-tabs-panel-gap` sets that space without moving the tabs.

  The App frame guide covers links on a phone, pages with panes and pages that fill `main`. The guide Sizes and variants gives column widths that fit both densities.

  **Upgrade notes:**

  - `NavBar`: in compact density the row is 48px. It was 64px. A `--psi-navbar-height` you set on the element with `data-psi-density`, further in, or in that element's theme still wins. One set above that element does not reach the bar any more.
  - `NavBar`: a link with `aria-current` in the links slot has the colour `--psi-navbar-link-fg-hover` and a line under it. It looked like the others. Your own CSS for it, outside `@layer`, still wins; `text-decoration: none` takes the line off.
  - `Tabs`: in compact density a horizontal tab list stands 12px above its panel. It was 16px. A chart with its Chart and Table switch is 4px less tall in all; the drawing keeps its height.
  - `AppShell` with `stickyBanner`: a sticky element of the page stops under the banners. It went under them. `main` has the banners' height as its top padding while they stay, whatever padding you set there; the page starts where it did. A page with `height: 100%`, such as a `Split`, is less tall by the banners' height, so it no longer goes past `main`.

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

- e1844c0: A `Combobox` for thousands of options (D226).

  - **`Combobox` takes `manyOptions`**, for a list of more than about 500. Only the options in view are drawn, so 5,000 of them open
    about seven times as fast and answer to a letter ten times as fast. Typing goes over the whole list, the picked option is in view when it opens, and a
    screen reader hears each option's place among all of them. It works with `renderOption`, `multiple`, options that load, and in a `Dialog`.
  - With it every option has one height, and the list one width, however far it is scrolled. Options with a `group` are all drawn, as before.
  - **A `Combobox` leaves the keys of an input method alone.** Enter that confirms a Japanese, Chinese or Korean word picked the highlighted
    option, and Escape closed the list. Now those keys do nothing in the list, and an app's `onKeyDown` still hears them.

  **Upgrade notes:**

  - `Combobox`: Enter and Escape pick nothing and leave the list open while the user composes a word with an input method. Its other keys wait too.

- b27cc99: Fields that keep what you hold, options you draw, and office hours for dates (D226).

  - **`Combobox` draws your options.** `renderOption` puts a flag, a name and a code in a row. The words stay plain text for typing, choosing and reading out.
  - **`Combobox` can start over at the first edit.** With `clearOnEdit` the value goes as soon as the text is changed, and comes back with its label when the edit is given up.
  - **`Combobox` keeps the text under the typing** when the app empties `value` meanwhile. It was lost.
  - **`Combobox` takes `openOnPress`**, so a press on the text opens the list, and `onAnnounce` says which kind of line it hands over (`ComboboxAnnouncementKind`).
  - **A form's reset leaves a `Select`, a `Checkbox` and a `Switch` with the value the app holds.** No `onReset` is needed for that any more.
  - **A `Switch` without a visible label is easier to hit**: 36 by 24px, with the same drawing in the same room.
  - **`DatePicker` and `DateRangePicker` take `isTimeUnavailable`**, which switches times off and says why. A day pressed in the calendar starts at the first time that is on.
  - **Arrow Up and Down step a time** in the calendar's panel: the hour, the minute, the second or AM and PM.
  - **The quick choice in force is marked.**

  **Upgrade notes:**

  - `Combobox`: `onAnnounce` gets a second argument, the kind of the line. A test of yours that compares all its arguments fails until it names the kind; a function passed by name gets it too.
  - `Combobox`: a `value` that you set to `null` while the user types leaves the text. It emptied the field.
  - `Select`, `Checkbox`, `Switch`: after a form's reset, one with a `value` or `checked` shows that again. It showed the one it started with. To start over, set your state in `onReset`.
  - `Checkbox`, `Switch`: one without `checked` calls `onChange` for the first press after a reset. That press was not reported.
  - `Switch`: one with neither `children` nor `description` answers to a press 2px above and below its track. Its size on the page is the same.
  - `DatePicker`, `DateRangePicker`: the quick choice whose dates the field holds has an accent tint, an edge and `aria-current="true"`. Its width is the same.
  - `DatePicker`, `DateRangePicker`: a `value` function in `presets` also runs while the field is drawn. It ran at a press only.
  - `DateRangePicker`: with `time`, a day whose time is before `min` or after `max` stays marked in the calendar as that end, and the next press starts a new range. It lost its mark, and the press joined the other end.
  - `DatePicker`, `DateRangePicker`: Arrow Up and Down in a time field of the panel change the time. They moved the caret to the start or the end.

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

- 1743a02: Small faults (D227).

  - **`Dialog`**: _Escape_ that closes a native `popover` of your own inside it no longer closes the dialog too, in WebKit on Linux when the page is busy.
  - **`Dialog`**: a key pressed just after it closed goes to the page. In Safari's engine the closed dialog could still take _Escape_ and call `onClose` again.
  - **Typing Japanese, Chinese or Korean in Safari**: the _Escape_ that drops a word no longer closes the `Dialog`, the `Popover`, the tooltip or the sidebar around the field.
  - **`Menu`**: a router's link that turns disabled keeps the focus, also when an item above it goes away at the same moment.
  - **`Tab`**: a router's link that has the focus and stops being disabled is still the tab stop of its list. The list had none.
  - **`Count`**: an `attention` count keeps its height in a row that stretches its items.
  - **`TableCell` and `DescriptionItem`**: in a struck one with several tags the line no longer runs through the spaces between them.
  - **`Tooltip`**: new versions of Chrome no longer log a warning about an outdated CSS value on every page.

  **Upgrade notes:**

  - `Count`: with `tone="attention"`, in a flex row or a grid of your own that stretches its items, it is 16px tall and at the start of the row. It was as tall as the row. Set `block-size: auto` on it to get that back.
  - `TableCell`, `DescriptionItem`: a struck one that holds only `Tag`, `StatusTag` and `Count` has `text-decoration-line: none` in its `style`. The parts keep their lines, and it keeps the class `psi-struck`.
  - `Dialog`: a key pressed after it closed, while the browser still has the focus in it, is no longer prevented and does not call `onClose`. A test of yours that replaces `showModal` with a function that does not set `open` gets no `onClose` for _Escape_: set `open` in it.
  - `MenuItem`: a router's link in it always gets a `ref`. It got one only when you gave one.
  - `Dialog`, `Popover`, `Tooltip`, `PointTooltip`, `AppShell`, `Toast`: a key with `keyCode` 229 belongs to the input method and is left alone. A test of yours that sends _Escape_, F6 or F8 with that code gets no reaction.

- 3abb606: **A theme check that helps.** A contrast warning from `buildThemeCss` or `psi-theme` ends with what cures it: which entry of the theme to set, and a value that passes. A `ThemeGateError` ends with the values that cure it together, and holds them in `cures`; `partial` says that some color has none. A ratio just under its limit reads under it: 4.49, where it said "4.5 (need 4.5)".

  **Accent text that reads in an alert.** A theme that leaves `fgAccent` to Psi gets it made darker, or lighter on a dark base, until a link reads at 4.5:1 on the backgrounds of `InlineAlert` and `Banner`. Psi's own four themes passed and do not change. (D219)

  **Warnings a tool can read.** `buildThemeCss` returns `details` beside `warnings`: the same list as objects, with a `code`, its parts and the text. New warning codes in this release, the first ones: `gamut`, `contrast`, `tint-separation`, `chart-distance`, `market-distance` and `unchecked`. `THEME_WARNING_CODES` lists them, and a release that adds one names it here. New exports: `THEME_WARNING_CODES` and the types `ThemeWarning`, `ThemeWarningCode` and `ThemeCure`.

  **A tree menu that follows the app.** `--psi-nav-tree-item-fg-current` and `--psi-nav-tree-item-bg-current` set on any element reach the parent of the current screen and the current entry under the pointer, as they did before 0.47.0. `--psi-nav-tree-item-fg-parent` and `--psi-nav-tree-item-bg-current-hover` still win where you set them.

  **One stylesheet stays the choice.** The Installation page says so, with the sizes: leaving out the date pickers, `Combobox` and charts would save 3 kB of 38 with gzip.

  **Upgrade notes:**

  - `NavTree`: where your CSS sets `--psi-nav-tree-item-fg-current` or `--psi-nav-tree-item-bg-current` on an element, and not the parent's or the hover's own token, the parent entry and the current entry under the pointer take your color. They had the theme's.
  - `NavTree`: `--psi-nav-tree-item-fg-parent` and `--psi-nav-tree-item-bg-current-hover` have no value until something sets them. A rule of your own that reads one needs a fallback: `var(--psi-nav-tree-item-fg-parent, var(--psi-nav-tree-item-fg-current))`.
  - Themes you build: when you build one again, `--psi-fg-accent` can be darker (lighter on a dark base), and with it links, the focus ring, `--psi-fill-tint-accent` and the label of an accent tag. It happens where a link missed 4.5:1 in an alert and the theme does not set `fgAccent`. On a page near Psi's own it is one to three hundredths of lightness, and more where the theme makes an alert's tint stronger. Set `overrides.fgAccent` to keep a color.
  - Themes you built earlier: build one again if its `componentOverrides` give another token `var(--psi-nav-tree-item-fg-parent)` or `var(--psi-nav-tree-item-bg-current-hover)` as its value. The old file names them without the fallback.
  - Themes you build: a contrast warning's text is longer, and a few themes that were refused now build. If your check compares the text, compare `details[].code`.

### Patch Changes

- 3d363a7: Guides for things the docs did not say (D228).

  - The Forms guide has "A field that depends on another": where it stands, what happens to the button beside it, where the focus is, and that its value is not sent. It also shows a "Clear filters" button for fields that hold text they cannot read.
  - The Focus guide has "When a busy button leaves with its bar": the focus goes to the table's caption, and only when it was still in the bar.
  - The `date-range-filter` pattern is a `DateRangePicker` with quick choices. It was two native date fields, and it says when those are still better.
  - `filter-form`, `filter-toolbar` and `bulk-action-bar` say the same in short.
  - Three new examples that run: `dependent-field` and `clear-filters` on the Toolbar page, `approve-selected` on the Table page.
  - Two changes that no release named are in its upgrade notes now: a press on a header cell with an empty `sortKey` is reported since 0.48.0, and an empty `detail` of `TableCaption` renders no element since 0.49.0. An empty `sortKey` is a key like any other: leave it out for a column that does not sort.

  **Upgrade notes:** none

- 1fd48a0: `Split`: pages with many elements load faster.

  The rules that give the whole page the resize cursor during a drag made the browser look at the page again for every element that was added, on every page with Psi's styles, also with no `Split` on it. In Chromium a chart with a hidden table of 1,000 rows blocked the page for about 0.9 s while it loaded. It now blocks it for about 0.4 s. A drag looks and works as before.

  **Upgrade notes:**

  - `Split`: while its handle is dragged, the page's `<html>` element has the attribute `data-psi-split-dragging`, with the split's orientation. It goes when the drag ends or the split is removed.

## 0.49.0

### Minor Changes

- e7c9d7c: `AppShell`, `NavBar` and drawers take on what apps did by hand around them.

  - `AppShell`: `stickyBanner` keeps the banners in view while the page scrolls. `pageMaxWidth` is the page's largest width, in px. `focusKey` changes F6 and Shift+F6, or turns them off with `null`.
  - `AppShell`: visually hidden text far down `main` or the sidebar no longer makes the whole document scroll.
  - `Switch`: focus on one far down a box that scrolls now scrolls to it.
  - `NavBar`: `linksAlign="center"` puts the links on the bar's centre axis. `surface="scrolled"` shows the bar's background, blur and line only once content has scrolled under it.
  - `Dialog`: a drawer's `footer` is at the bottom of the screen, however short its content.
  - `Segment` takes a `count`, as `Tab` does, and `BreadcrumbItem` an `icon`.
  - New token: `--psi-app-shell-banner-bg`, the surface under banners that stay.

  **Upgrade notes:**

  - `Dialog`: in a drawer whose content is shorter than the window, the footer moves from under the content to the bottom of the screen.
  - `AppShell`: the shell cuts what goes past its bottom edge, where it made the document scroll. A menu of an app's own that hangs out of the header and goes past that edge needs its own scrolling; `Menu` has it.
  - `AppShell`: an element with `position: absolute` and no positioned parent of its own is placed against the shell; it was placed against the window. In a shell that fills the window nothing moves.
  - `NavBar`: a bar under 320px wide has 16px at its sides, where it had 24px or 40px. With `brandAlign="sidebar"` nothing changes.
  - `AppShell`: focus that goes into a sidebar lying over the page can land on editable text, an `iframe` or a media player, when one comes first.
  - `ToastRegion`: when a toast without a dismiss button hands focus on, a control in it that is hidden no longer takes it, and a `summary` or editable text can.

- bd2aba2: `Combobox`: `readOnly` holds the value. The list does not open, the chevron is off, and there is no clear button and no remove button on a Tag. The text can be focused, selected and copied, the Tags' too, and a form still submits the value. Before, `readOnly` stopped only typing, and everything else still changed the value.

  **Upgrade notes:**

  - `Combobox`: one that already has `readOnly` no longer opens its list, its chevron button is disabled, and its clear button and its Tags' remove buttons are gone, so each Tag is narrower. No key and no blur changes the value or the text. Enter submits a form, and Escape reaches a parent such as a `Dialog`.
  - `Combobox`: one made `readOnly` while its list is open closes it and calls `onOpenChange(false)`, and an unfinished edit goes back to the picked label.

- d73bec0: Combo box and choices (D211).

  - `Combobox`: `group` on an option draws the options that share it under one heading, in the order the groups first appear. Options without one come first. The heading's colour is `--psi-combobox-group-fg`.
  - `Combobox`: `autoHighlight={false}` leaves the highlight to the user. Typing highlights nothing, and in an open list Enter with nothing highlighted picks nothing and does not submit.
  - `Combobox`: `onInputChange` gets a second argument, the reason: `"typed"`, `"picked"`, `"reverted"`, `"cleared"` or `"set"`. The type is `ComboboxInputChangeReason`.
  - `Combobox`: a disabled one no longer submits its value, and `form` reaches the inputs it submits through.
  - `Combobox` and `RadioGroup`: a form's reset brings the starting value back.
  - `Menu` and `Combobox`: in a browser without CSS anchor positioning, the list opens above when there is no room below, and stays inside the window at its side, as `Popover` does.
  - `Combobox`: the list takes its corner from the reading direction of its own part of the page, not the page's.
  - `Tab`: a focused tab that is a router's link keeps the focus when it is disabled or enabled.
  - `Switch`: `description`, a line under the label, as on `Checkbox` and `Radio`. Its colour is `--psi-switch-description-fg`.
  - `Radio`: without a visible label it answers to a press in 24 by 24px, and takes its name from `aria-label` or `aria-labelledby`, which were dropped.
  - `Select`: `--psi-select-placeholder`, which nothing read, now gives "Loading…" its colour.

  **Upgrade notes:**

  - `Combobox`: a disabled one is no longer in the submitted form. For a value that is fixed and still sent, use `readOnly`.
  - `Combobox`: `form` puts its value in the form it names. It was in none, or in the form around it.
  - `Combobox`: a form's reset brings `defaultValue` back, calls `onValueChange` when the value changed, gives up an unfinished edit and closes the list. Before, a reset changed nothing.
  - `Combobox` and `RadioGroup`: React resets a `<form action={fn}>` after the action succeeds, so an uncontrolled one goes back to its `defaultValue` there too.
  - `Combobox`: options that already carry a `group` field get headings and a new order, and one that is no string no longer compiles. Leave the field out of the objects you pass.
  - `Combobox`: a development build warns when two options have the same `value`.
  - `RadioGroup`: a form's reset calls `onValueChange` with `defaultValue` when the choice changed. Without a `defaultValue` it goes back to none chosen and calls nothing.
  - `Combobox`: `onInputChange` is called with two arguments. A function you pass by its name, such as one with an optional second parameter of its own, now gets the reason there.
  - `Combobox`: in a part of the page that reads the other way than the page, the list hangs from the other corner.
  - `Menu` and `Combobox`: without CSS anchor positioning, the list may open above, or moved along to stay in the window.
  - `Radio`: without a label, a press up to 8px before its circle and 4px above or below it chooses it. It takes no more room.
  - `Radio`: an `aria-label` or `aria-labelledby` you already pass now names it. It was dropped.
  - `Tab`: one that is a router's link takes the focus back, without scrolling, when `disabled` changes while it has it.
  - `Select`: an app that sets `--psi-select-placeholder` sees it on "Loading…".

- 709eedd: Themes of your own (D215).

  - `psi-theme check` and `checkThemeCss` also name a value that Psi itself wrote in an earlier release and has changed since, with that release and the value now. A value you chose is not called a fault: one Psi never wrote is never listed, and one you keep on purpose is not listed once the theme is built again. The result has a new part, `outdated`.
  - They find a theme behind any selector: `:where([data-psi-theme="x"])`, `body[data-psi-theme="x"]`, a nested rule, a class such as `.dark`, or `:root` for a dark page (`@media (prefers-color-scheme: dark)`) beside a light one. A rule that changes a few colors of `light`, `dark` or `:root` is no longer taken for a theme.
  - `serializeCustomerTheme` writes all of a theme's `componentOverrides`, not only the corner radius.
  - The label of a `danger-subtle` button reads at 4.5:1 or more in every theme, on a hovered and on a selected row too. In themes made from a brand it was as low as 3.59:1.
  - New token: `--psi-disabled-opacity`, `0.4`, how much of a disabled control shows. A theme sets it in `componentOverrides` as `"disabled-opacity"`, and every control Psi fades follows, a control of your own with `psi-control` too.
  - `.psi-control`: a disabled control is the system's grey at full strength in forced colours (a high-contrast mode), as Psi's own controls are. It was faded to 0.4.
  - The motion docs list the three motions that no preset covers, with their times.

  **Upgrade notes:**

  - `psi-theme check`: a theme file that passed can fail, for a value Psi has changed or for a theme it did not find before. Build the theme again.
  - `checkThemeCss`: each result has `outdated` beside `missing`, and there is one more result for each theme behind another selector. It has `condition` too when the CSS has that theme more than once. A test that compares the whole result needs the new part.
  - `Button`: in a theme you build again, a `danger-subtle` label can be a stronger red. Psi's own themes keep theirs.
  - `Button`: a theme that already sets `button-danger-subtle-fg` to `var(--psi-fg-danger-on-tint)` gets a stronger label under the pointer and pressed, once it is built again.
  - `serializeCustomerTheme`: the file it writes can have `button-danger-subtle-fg` in `componentOverrides`. Keep it: without it Psi's own token build refuses the theme.
  - A built theme has one more line, `--_psi-defaults`. It paints nothing.
  - `.psi-control`: in forced colours a disabled box, its text and what it holds are `GrayText`, not faded. This also beats a colour of your own inside the box.

- a0b1ff5: Dates and times, quick choices, and fields your app can empty (D210).

  - **`DatePicker` and `DateRangePicker` take a time.** `time="minute"` or `time="second"` puts it beside the date, typed or chosen in the calendar's panel. The value is then `YYYY-MM-DDTHH:mm`, or `YYYY-MM-DDTHH:mm:ss`, with no zone. A day chosen without a time starts at 00:00 and, in a range, ends at 23:59; `fallbackTime` and `fallbackTimes` change that. Where a range does not fit on one line, its end goes under its start.
  - **Quick choices.** `presets={[{ label: "Last 7 days", value: (today) => … }]}` puts buttons beside the field. A press fills it, clears its error, keeps the focus and is said once.
  - **Why a day is off.** `isDateUnavailable` may return a reason, such as `"Bank holiday"`, in `Calendar` and both pickers. It shows under the days and is read with the day.
  - **Empty a field that holds unreadable text.** In `NumberInput` and both date pickers a change of `value` from `""` to `null`, or back, replaces the text. The Forms guide shows the bindings for React Hook Form, with which `reset()`, `resetField()` and `setValue(name, null)` work.
  - **`NumberInput` takes a `prefix`,** the counterpart of `unit`, with the look of `Input`'s.
  - **What the reader typed, and why a problem shows.** In the same three, `onValueChange` gets the text in the field as a third argument, also when it cannot be read. `onProblemChange` gets the reason as its last: `"typed"`, `"left"`, `"entered"` or `"set"`, and on dates `"picked"` or `"cleared"`. The types are `NumberInputProblemChangeReason` and `DatePickerProblemChangeReason`.
  - **Safari and Asian-language typing.** The Enter that ends a composition no longer counts as Enter in these fields.

  **Upgrade notes:**

  - `DateRangePicker`: closing the calendar after its second day no longer announces "Choose the start date".
  - `NumberInput`, `DatePicker`, `DateRangePicker`: a `value` that changes from `null` to `""`, or from `""` to `null`, replaces text the field could not read. It stayed before.
  - `NumberInput`, `DatePicker`, `DateRangePicker`: `onValueChange` and `onProblemChange` are called with one more argument. A function you pass by its name, such as one with an optional last parameter of its own, now gets the text or the reason there: with a type that does not fit it no longer compiles, so wrap it. A test of yours that compares all arguments, such as `toHaveBeenCalledWith("12.50", null)`, needs the new one. They are not called more often.
  - `NumberInput`: a `prefix` attribute, which did nothing visible, now shows before the number.
  - `DatePicker`, `DateRangePicker`: full-width digits and marks, as an Asian-language keyboard types them, are read. They were `"unreadable"`.
  - `Calendar`, `DatePicker`, `DateRangePicker`: `isDateUnavailable` may return a string, `null` or `undefined` beside a `boolean`. Only code that reads the function's type from these props, and expects a `boolean`, no longer compiles: wrap its result in `Boolean()`.

- 971dedf: `TableCell` takes `struck` and `struckLabel`, for a value that is no longer current. It strikes the cell's text and the tags in it, and starts the cell with a visually hidden "No longer current:". `data-struck` is the hook for tests.

  `Tag`, `StatusTag` and `Count` keep their own width in a flex column and in a grid, which stretched them.

  `TableCaption` has a space before `detail` and `data-psi-table-caption-detail` on it, and its page says what the table's accessible name is made of.

  In forced colours, the waiting buttons of `Pagination` and `CursorPagination` no longer turn grey while a page loads.

  `CardAction` passes its `ref` to a router's link, when the link takes one.

  The cells of a `Table` with a sticky header in a `TableContainer` are laid out once when it first shows, not twice (with a sticky caption or an open row the browser still goes over their styles twice), and a render of every row takes less time.

  **Upgrade notes:**

  - `Tag`, `StatusTag`, `Count`: as wide as the label in a flex column and in a grid. They were as wide as the column. The same holds for one you give `display: flex` or `grid`. To stretch one, set `inline-size: 100%`. `align-self: stretch` and `justify-self: stretch` no longer do it.
  - `Tag`, `Count`: a `width` or a `max-width` of your own now includes the padding, as on `StatusTag`.
  - `Tag`, `StatusTag`, `Count`: a label longer than its column stays in the tag, and the tag is wider than the column. The text ran out of the tag before.
  - `TableCaption`: a `detail` that is an empty string or `false` renders no element. It rendered an empty `span`.
  - `TableCaption`: the caption's text content has a space before the detail, "Devices Rows 1-2" and not "DevicesRows 1-2". The accessible name in a browser is the same. A test that compares the whole text changes.
  - `CardAction`: a `ref` on it now holds the element when its child is a link that takes a `ref`. It was always empty.
  - `Pagination`, `CursorPagination`: in forced colours the buttons that wait for a page keep the text colour.

### Patch Changes

- d29eacd: The MCP server's `search` finds a token by the name CSS uses, such as `--psi-bg-primary` or `var(--psi-bg-primary)`, and `get` takes it too. Any other `--psi-*` name finds the pages about it.

  An empty `search` answers with one row for each kind of page. It names every topic, guide, component, pattern and hook, in fewer characters than before.

  `check` reports a chart prop, such as `x` or `series`, that names a column its data does not have, and a `Split` with one or three panes. It reads a snippet of imports followed by several elements without a wrapper, and prose between two elements.

  The `app-shell` pattern folds its sidebar with an icon button and has an icon on each top-level entry. `empty-state` asks which heading the list is under. `row-actions` names its row in the menu button.

  `PageHeading`'s page says where a description under the title goes.

  **Upgrade notes:**

  - `search` of the MCP server: the answer to an empty query has one row for all patterns (`pattern:*`) and one for all topics (`topic:*`), where it had a row for each. A program that reads those rows finds the names in the row's `summary`, or with `get pattern:*`.
  - `check` of the MCP server: a snippet that passed can have a new finding, `unknown-column`, or a `slot` finding for a `Split` without exactly two panes.
  - `Split`: its slot's `cardinality` in `dist/manifest.json` is `2..2`. It was `1..*`. The component is the same.

- 6d649fb: Psi's behaviour checks now run in Firefox and in Safari's engine as well as in Chrome (D218). Seven faults they found are fixed.

  - **A popup in a right-to-left part of a left-to-right page, in Firefox.** `Popover`, `Tooltip`, `Menu`, its submenus, `Combobox` and the calendar of `DatePicker` opened at the far edge of the window, away from what opened them, and so in a left-to-right part of a right-to-left page. They open beside it now.
  - **`Popover` and `Menu`: when their trigger closes them in Safari, focus goes back to the trigger**, also inside a `Dialog`. Safari does not focus a button that is pressed, so focus stayed on the dialog around it.
  - **A `Textarea` that grows with its text, in a `Field` or with a counter, in Safari**, follows its width too, as when a phone is turned. It kept its height and cut the text until the next letter was typed.
  - **A `Table` whose last row goes away, in Firefox**, kept a second line against its frame and square lower corners until something redrew it.
  - **A `Dialog` with an app's own native `popover` open inside, in Safari**: one Escape closed both. It closes the popover now, and the next Escape is the dialog's.
  - **`Tabs` that scroll** crashed the page in Safari 26's engine when a script read all their styles, as an accessibility checker does.
  - **A stack of toasts less than 16px taller than the window, in Safari's engine**, scrolled or not by turns as the window's size changed. It scrolls.

  The Focus guide has a new section, "A mouse press in Safari".

  **Upgrade notes:**

  - `Popover`: in Safari, a press on the trigger that closes the popover puts focus on the trigger when focus was on an element around it, such as a `Dialog`. It stayed on that element.
  - `Menu`: the same, also when the press left focus on the page. `onFocusReturn` runs for it.
  - `Dialog`: in Safari, `onClose("esc")` and `onCancel` no longer run for an Escape that closes a native `popover` inside.
  - `Textarea` with `maxRows`: in Safari, in a `Field` with its label above or with a counter, it gets taller or lower when its width changes.
  - `Popover`, `Tooltip`, `Menu`, `Combobox`, `DatePicker`: in Firefox, in a part that reads the other way than the page, the popup's place is set by inline styles, as in browsers without CSS anchors.

- c1612c2: `Field`: an error that comes when a control is left no longer takes the click from the button below it. A press on the button took the focus from the control, the error added a line, and the button moved away before the press ended, so the form was not sent. The message line now waits until the press ends. An app has nothing to change.

  **Upgrade notes:**

  - `Field`: when a mouse press or a tap takes the focus from a control in a `Field`, an error that comes, changes or goes because of it shows, and is announced, once that press ends, just after its click. Before, it showed while the button was still down. A click handler that looks for the new error's text on the page does not find it yet, though a submit handler does; the control's `aria-invalid` is there for both. With the keyboard, and in a test that makes its own events, such as one in jsdom, nothing changes.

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

- ccf5465: Forms (D199).

  - `NumberInput`: `showProblem={false}` keeps the field from turning red by itself, so a form can show its errors when it is sent. `maxFractionDigits` allows decimals without filling them up with zeros.
  - `CheckboxGroup`: several choices from one list, with a `string[]` value, in a `Field` as `RadioGroup` is.
  - `Checkbox` and `Radio`: `description`, a line under the label that is read with the option.
  - `Input`: `prefix` and `suffix`, `clearable`, and `revealable` for a password.
  - `Textarea`: `size`, and `maxRows`, up to which it grows with its text.
  - A press on a `Field`'s label moves the focus into a `RadioGroup` or a `SegmentedControl`.
  - A form that finds a `NumberInput` or a `Combobox` by its `name` and calls `focus()` reaches the visible field.
  - A new guide, Forms: when to show errors, and how to bind these controls to a form library.

  **Upgrade notes:**

  - `Textarea`: under `data-psi-density="compact"` it has the text and padding of the 24px controls, 12px text for 14px, so it is shorter. Pass `size={32}` to keep it as it was.
  - `Textarea`: an app that sets `--psi-textarea-font` or `--psi-textarea-padding-inline` on `:root` must set it on the elements with `data-psi-density` too, `"default"` included. Such an element now sets both itself, as it does for the tokens of the other controls.
  - `Field`: a press on the label moves the focus into a `RadioGroup` or a `SegmentedControl` in it. It did nothing. The value does not change.
  - `Checkbox`: with no visible label it answers to a press in 24 by 24px, 3px above and below the box and 6px before it, not in 18 by 18px. Its look and the height of a table row are the same. One whose `className` makes the label a flex box is 2px wider.
  - `NumberInput`, `Combobox`: `focus()` on the hidden input that carries the `name` focuses the visible field. It did nothing.
  - `Combobox`: with `multiple`, a `name` and nothing picked there is one disabled hidden input. There was none. It is not submitted.
  - `Checkbox`, `Radio`: they take an id from React's `useId`, so a generated id elsewhere may differ in a snapshot.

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
  - `TableHeaderCell`: in a `sortable` table, a press on a header whose `sortKey` is an empty string calls `onSortChange` with `key: ""`. It called nothing. An empty string is a key like any other: leave `sortKey` out for a column that does not sort.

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

- 4a0c92f: Small parts (D206).

  - `ChipGroup` and `Chip`: quick filters. One can be on, several with `multiple`, or none. A check mark shows which are on.
  - `Card`: `selected`, and `CardAction` around the title, which makes the whole card one link or button while the other controls in it still work.
  - `ButtonGroup`: buttons that belong together, joined into one shape, such as a split button.
  - `Button`: `fill` for the full width of its container, `iconStart` and `iconEnd` for an icon on either side of the label.
  - `Divider`: a line between two groups of content, horizontal or vertical.

  **Upgrade notes:** none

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

- 780d98f: `IconSun`, `IconMoon` and `IconMonitor` (D209), from Lucide: light, dark and system, for a control that sets the colour mode. Their notice is in `THIRD-PARTY-NOTICES.md`.

  **Upgrade notes:** none

### Patch Changes

- 89c802d: Three small arrows can be seen in forced colours, such as a Windows contrast theme: the separators of a `Breadcrumb`, the arrow of a menu item that opens a submenu, and the arrow of a `NavTree` group whose colour an app had set. They kept the page theme's colour, and nearly vanished when the page's theme was light and the contrast theme dark. They now have the colour of the text beside them.

  **Upgrade notes:**

  - `Breadcrumb`, `MenuSubmenu`, `NavTree`: in forced colours the arrows have the text's colour, and `--psi-breadcrumb-separator-fg`, `--psi-menu-chevron-fg` and `--psi-nav-tree-chevron-fg` do nothing there.

- f4cb183: More states can be told apart in forced colours, such as a Windows contrast theme.

  - **What is disabled is grey, and only grey.** A `Tab`, a `Segment` and a `Combobox` option looked like ones that work. `Checkbox`, `Radio`, `Switch`, `FileInput`, `NumberInput`, `Combobox` and an `Input` with a prefix, a suffix or a button were faded, in whole or in part, and not grey. `Button`, `IconButton`, `Chip`, `Input`, `Textarea` and `CardAction` were grey and faded as well, under 3:1.
  - **The current page of a `Pagination` and the `Combobox` option the arrow keys are on have a mark.** They had none.
  - **A `Skeleton` can be seen.** It drew nothing.

  **Upgrade notes:**

  - `Tab`, `Segment`, `Combobox` option: in forced colours a disabled one has the system's `GrayText`. In a `Tab` and a `Segment` so has everything in it, whatever colour the app gave it. A selected `Segment` that is disabled has a `GrayText` fill.
  - `Button`, `IconButton`, `Chip`, `CardAction`, `Input`, `Textarea`, `NumberInput`, `FileInput`, `DatePicker`, `DateRangePicker`, `Combobox`, `Checkbox`, `Radio`, `Switch`: in forced colours a disabled one is `GrayText` at full strength. It was at 0.4, or 0.7 with focus.
  - `Pagination`: in forced colours the current page has the system's `Highlight` and `HighlightText`, while the next page loads as well.
  - `Combobox`: in forced colours the option the arrow keys or the pointer are on has `Highlight` and `HighlightText`. A disabled one has a `GrayText` fill.
  - `Skeleton`: in forced colours its bars and its block are filled with `GrayText`. Their size is the same.

- 1259aed: Two states can be told apart in forced colours, such as a Windows contrast theme. A disabled menu item is grey, with its arrow and what it holds; it looked like one that works. The current page in a `NavTree` has its bar, in the system's highlight colour and at least 3px wide; only its bolder text was left.

  **Upgrade notes:**

  - `MenuItem`, `MenuCheckboxItem`, `MenuRadioItem`, `MenuSubmenu`: in forced colours a disabled one has the system's `GrayText`, and so has everything in it, whatever colour the app gave it.
  - `NavTree`: in forced colours the current page's bar is the system's `Highlight`, and `--psi-nav-tree-indicator` does nothing there. It is 3px wide at least, so a thinner `--psi-nav-tree-indicator-width` counts as 3px there, and a wider one stays. On a guide line it stays centred on the line.
  - `AppShell`: in forced colours the bar of a group in an icon rail is 3px wide at least too.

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

- a9591f0: One theme for the whole app frame: `<AppShell frameTheme="dark">` puts the header, the sidebar and the surface around the page in one theme and one opaque colour, with no line under the header and the page as a rounded surface. The `NavBar` needs no settings, and the focus rings on the frame show on its colour. `--psi-app-shell-frame-bg`, `--psi-app-shell-frame-main-bg` and `--psi-app-shell-frame-main-radius` tune it. (D185)

  `AppShellBanner` is a page's own banner: render it anywhere in the page and its content shows in the shell's banner slot, and leaves with the page. Several banners stack, `--psi-app-shell-banner-gap` apart.

  `--psi-navbar-56-height` names a 56px bar. A dark theme's greys now follow its ink colour, so a neutral ink gives neutral greys. `scale()` joins the theme formulas. When the theme gate refuses a palette colour, it names it in full and says what to use instead. The Installation page's root rules include `margin: 0` on `body`.

  **Upgrade notes:**

  - `AppShell`: the `banner` wrapper is a flex column, so vertical margins on banners inside it no longer collapse. `--psi-app-shell-banner-gap` spaces them.
  - `AppShell`: `banner={false}` (and `true` or an empty string) renders no wrapper. It used to leave an empty, hidden `<div>` at the start of `main`.
  - `ember` theme: the grey surfaces `--psi-fill-neutral1` to `6` lose some of their brown, such as `#2a2319` to `#27231e`. `light`, `dark` and `acme` do not change.
  - Your own `base: "dark"` theme: its greys change when the ink's chroma is not 0.02, and so do the page and raised surfaces unless the theme sets them.
  - Breaking, `buildThemeCss` and `psi-theme`: a dark theme that a past release derived and you keep in a file can now be refused, because a text colour lands at 4.46 to 4.49 where 4.5 is needed. Derive it again, or raise the named colour's `l` by 0.005.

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

- 0dc920b: More of the sidebar menu's look is in tokens, "off" is a token, and nested corners have a rule (D189).

  - **`NavTree`** takes six more tokens, each at today's look until a theme sets it: `--psi-nav-tree-item-fg-parent` (the entry the current screen sits under), `--psi-nav-tree-item-bg-current-hover`, `--psi-nav-tree-item-icon-fg-current`, `--psi-nav-tree-item-padding-inline`, `--psi-nav-tree-gap` between top-level rows, and `--psi-nav-tree-chevron-fg`. The guide line and a `NavBar`'s `brandAlign="sidebar"` follow the padding. A theme's own parent and hover colours are checked for contrast.
  - **`--psi-radius-0` and `--psi-transparent`** turn a rounding or a paint off without a literal value. Psi's own defaults use them.
  - **`--psi-radius-16`**, and the rule for a surface inside a surface: outer radius = inner radius + padding. The pairs are on the Spacing tokens page and in `guidance.json`.
  - **`NavBar`** in a window under 320px: the gap shrinks, the actions wrap and the bar grows with them. Its links do not wrap.
  - **`NavGroup`**'s `<li>` carries `data-psi-nav-group`.

  **Upgrade notes:**

  - `NavGroup`: the `<li>` has a `data-psi-nav-group` attribute, and no `class` attribute when the group has no icon and no `className`. It was `class=""`.
  - `NavTree`: `--psi-nav-tree-item-fg-current` set in CSS on an element with no `data-psi-theme` no longer reaches the `aria-current="true"` entry. Set `--psi-nav-tree-item-fg-parent` beside it. In a theme or at `:root` nothing changes.
  - `NavTree`: `--psi-nav-tree-item-bg-current` set in CSS on an element with no `data-psi-theme` no longer reaches the current entry under the pointer. Set `--psi-nav-tree-item-bg-current-hover` beside it. In a theme or at `:root` nothing changes.
  - `NavBar`: in a window under 320px the actions can wrap and the bar can be taller than `--psi-navbar-height`.
  - Tokens whose value was `transparent` (`--psi-card-bg`, `--psi-button-ghost-bg`, `--psi-button-outline-bg`, `--psi-menu-item-bg`, `--psi-combobox-option-bg`, `--psi-table-row-bg`, `--psi-app-shell-bg`, `--psi-app-shell-main-bg`) are now `var(--psi-transparent)`, and `--psi-app-shell-main-radius` and `ember`'s `--psi-card-radius` are `var(--psi-radius-0)`. They look the same. The five stylesheets must be of one version: `components.css` reads names that only the new `base.css` has.
  - `resolved/*.json` and `dtcg/*.json`: the radius scale starts at 0 and ends at 16.

- 0385557: Toasts that wait for the reader (D190)

  **Toasts**

  - A `danger` toast and a toast with an action stay until they are dismissed. Every toast has a dismiss button.
  - `show({ duration })` sets the time of one toast, and `null` means no timer. `ToastProvider` takes `null` too, and has a new `dangerDuration`.
  - `show({ key })` merges a burst: the toast with that key is replaced where it stands, and its timer starts again.
  - `limit` pushes out only toasts that would leave by themselves, so an error is never lost to a later toast.
  - The pointer and keyboard focus pause the timers each by itself. A tap on a toast's text, or a toast dismissed with the mouse, no longer leaves them paused for good.
  - A stack of four or more scrolls when the window cannot hold it, and a new toast is brought into view unless the pointer or keyboard focus is in the stack.

  **Alignment**

  - `Dialog closeLabel`: the text button ends in line with the content.
  - `Toast`: a filled action at the end, with no dismiss button after it, ends at the padding.

  **Announcements**

  - While another library's native modal is open over a Psi `Dialog`, Psi's lines are spoken inside that modal. They were lost.

  **Upgrade notes:**

  - `ToastProvider`: `danger` toasts and toasts with an action no longer leave by themselves. They left after 5 and 10 seconds. `<ToastProvider actionDuration={10000} dangerDuration={5000}>` brings the old times back.
  - `useToast`: a toast stays after its action is pressed, unless the handler calls `dismiss(id)`. The timer used to clear it.
  - `ToastProvider`: `limit` can be exceeded by toasts that stay. A test that counts toasts after several errors finds them all.
  - `ToastProvider`: only keyboard focus (what the browser draws a focus ring for) pauses the timers. Focus from a mouse click or a tap on a toast did too. In jsdom, a test needs a key event for that.
  - `ToastProvider`, `Toast`: an `action` that renders nothing, such as `false`, is no action. It left an empty box, and the toast stayed 10 seconds.
  - `ToastProvider`: a duration of `Infinity`, or one longer than a browser can time (about 24 days), means no timer. The toast used to leave at once.
  - `ToastRegion`: from the fourth toast, and in a window up to 480px high, the region is at most as high as the window and scrolls, and it clips the toasts' shadows at its edge.
  - `ToastRegion`: on a phone the padding counts in the width, so a wide toast is up to 32px narrower and no longer runs off the edge.
  - `Toast`: a filled action with no dismiss button after it sits 12px further out.
  - `Dialog`: the `closeLabel` button sits up to 12px further out, and at the end, not the start, when there is no title.
  - `Dialog`, with `PsiProvider` or toasts: once a line is spoken over it in another library's native modal, a hidden `<div>` of Psi's stands at the end of that modal, until the next line elsewhere or until Psi's dialog closes.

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

## 0.46.0

### Minor Changes

- 5f8af8b: Four patterns for the row between a table's filters and the table (D169). `active-filters` shows the filters in force as tags you can remove, with Clear all. `export-menu` offers file formats, waits while the file is made, and shows the server's words when it refuses. `column-settings` is a dialog where a person chooses the columns to show and their order, by pointer or keyboard; it hands back a layout, or `null` for the default. `table-toolbar` is the three in one row, with the actions at the end of their line however it wraps, in both writing directions. They pass data in and out, so they work above any grid, and they follow `data-psi-density`.

  Their presets are modules written by hand and tested, marked `"authored": true` in `patterns.json`, because a generated preset cannot loop over data or move focus: paste one whole, as its own file. New icons: `IconDownload`, `IconColumns` and `IconArrowUp`. A search for "download" no longer finds `IconArrowDown`.

  In the MCP server's empty-query overview, topic rows are now `{id, kind, summary}`, as pattern rows already were: the title only repeated the id. Searches with words still return titles.

  **Upgrade notes:**

  - MCP `search` with an empty query: a topic row has no `title`.
  - MCP `search` for "download" finds `IconDownload`, and no longer `IconArrowDown`.

- 95452ee: `SegmentedControl` takes `overflow="select"`: when a radio group's labels no longer fit their container, the whole control becomes a `Select` of the same options, value and name, instead of every label truncating, and comes back once they fit. Inside `Tabs` it keeps truncating. The default stays `"truncate"`. (D170)

  **Upgrade notes:** none

- 5ef553e: `Split` and `SplitPane` divide a region into two panes the user resizes by pointer or keyboard, with minimum sizes and panes that collapse; nest a `Split` for a third pane. In an `AppShell`, F6 and Shift+F6 now move focus between the header, the sidebar and each pane. (D171)

  **Upgrade notes:**

  - `AppShell`: the wrappers around the header and the sidebar have `tabindex="-1"`, so a click on an empty part of them focuses them. They are not tab stops.
  - `AppShell`: F6 and Shift+F6 move focus between the header, the sidebar and main, so the browser no longer handles those keys. It leaves a key your code has already prevented.
  - `AppShell`: the wrapper around the header is `position: relative`, so an absolutely positioned child of the header is placed against it.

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

- 5f55260: Compact density (D174). Put `data-psi-density="compact"` on any element and the controls inside it default to 24px, Table rows to 24px with 12/16 text, Field labels to 12/16, and Field, NavTree, AppShell, Card and Panel spacing tightens. `data-psi-density="default"` inside restores it, and a `size` prop always wins. Combobox stays 32 in both densities. On an element that carries both a theme and compact, compact wins over the theme's component overrides. `Table` gains `size={24}`.

  New tokens: `--psi-*-default-*`, `--psi-field-label-font`, `--psi-nav-tree-item-height`, `--psi-table-{size}-font` and `-header-font`, `--psi-segmented-{24,32}-inset` and `-line-width`, and `--psi-table-{size}-select-hit-inset` and `-select-align`.

  Without the attribute, rendering is unchanged except for what the upgrade notes list.

  **Upgrade notes:**

  - `Table`, block `Skeleton` and `SegmentedControl`: without a `size`, `data-size` reads `"default"`. It read `"40"`, `"40"` and `"32"`.
  - `SegmentedControl`: at size 24 the outline is an inset ring with no inner padding, so segments are 24px tall (they were 18px) and the control is 6px narrower. The view switch above a chart follows. 32 and 40 are unchanged.
  - `Button`, `Input`, `Select`, `Table`, `Tabs` and the other sized controls: without a `size` they read `--psi-<component>-default-*`. CSS that sets a sized token, such as `--psi-button-32-height`, on an element below `:root` no longer reaches them there; set the `default` token too, or pass `size`.
  - `Field` and `Skeleton`: a theme that overrides `--psi-control-32-font` or `--psi-control-40-height` also restyles the field's label or the block skeleton.
  - `NavTree`: `--psi-nav-tree-icon-gap` also sets the gap in a group's button and the indent of its list, which were fixed at 8px.
  - `TableSize`: gains `24`, so an exhaustive switch needs the new case.

- b05f6ba: Text you read in a form is now readable in every theme. Placeholders and the description under a field take a stronger grey that clears 4.5:1 (in the light theme they were at 2.84:1), and the token build now checks the text components draw, so a theme cannot bring it back. (D175)

  New:

  - `<Textarea softLimit>` lets text run past `maxLength`, says by how much, and tells a screen reader when typing pauses. `counterLabel` translates what a screen reader reads for the counter. The counter follows a form reset.
  - `<Field controlWidth="toolbar">` gives a control the width it has in a `Toolbar`.

  Changed:

  - `Field` speaks only its error. The error line is always in the page as a `<div data-psi-field-error>`, so the first error is heard; the description is a plain `<p>` and is no longer announced.
  - `error` on an `Input`, `Select`, `Textarea` or `FileInput` sets `aria-invalid` as well as the error border. Pass `aria-invalid={false}` to keep the border only.
  - `Combobox` takes its id, description, required and invalid state from its `Field` the way every other control does.
  - A control of your own drawn with `.psi-control` takes the toolbar's 200px width inside a `Toolbar`.
  - `buildThemeCss` throws when a `componentOverrides` entry takes a component's text under 4.5:1.

  Fixed: a `Field` inside a wrapper in a side-labelled `FieldStack` no longer lets a sized control run past the form, and `controlWidth` no longer stretches a visually hidden element.

  **Upgrade notes:**

  - `Field`: always renders `<div data-psi-field-error aria-live="polite" aria-atomic="true">`, empty when there is no error. An error is in it, and no longer in a `<p>`. With `announce={false}` it has neither ARIA attribute.
  - `Field`: the description has no `aria-live`, so a screen reader no longer announces a change to it.
  - `Field`, `Input`, `Select`, `Textarea` and `Combobox`: placeholders and descriptions are a stronger grey.
  - `Input`, `Select`, `Textarea` and `FileInput`: `error` sets `aria-invalid="true"`, outside a `Field` and in one that has no error. Pass `aria-invalid={false}` to keep only the border.
  - `Combobox`: in a `Field` it takes the Field's `id`, not its own, and `required={false}` no longer undoes the Field's `required`. In development it warns about an `id` of its own there.
  - `Combobox`: keeps an `aria-invalid` you pass, unless its `Field` has an error. It used to drop it.
  - Controls in a `Field`: `aria-describedby` names each `id` once.
  - `Textarea`: the counter you see is `aria-hidden`, beside a visually hidden copy for screen readers, so a test that reads its text gets both. It follows a form reset.
  - `FieldStack`: has `data-psi-field-stack`. A `Field` inside a wrapper in a side-labelled stack no longer shares the stack's columns.
  - `Toolbar`: a control of your own with `.psi-control` is 200px wide.
  - `FieldControlWidth`: gains `"toolbar"`, so an exhaustive switch needs the new case.
  - `buildThemeCss` and `psi-theme`: also throw when a component's text falls under 4.5:1, with your `componentOverrides` applied, or when `borderFocus` falls under 3:1 on the neutral or status fill of a banner or alert.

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

- dd9c2ac: `NumberInput` is a field for a percentage, an amount or a rate: `<NumberInput unit="%" fractionDigits={2} min={0} max={100} />`. (D178)

  - **Exact.** The value is a decimal string (`"80.00"`) or `null`, so no decimal place is lost.
  - **In the reader's notation.** It reads and writes the locale's marks and digits, and groups them once the field is left: `1,250,000.00` in English, `1.250.000,00` in German.
  - **It never guesses.** Text that could be read two ways, such as `1,5` in English, stays as typed and is reported. It never rounds a number or moves it into range. `onProblemChange` tells your application what to say, once the field is left.
  - **Steps, when you ask for them.** `step` lets the arrow keys change the number with its decimals kept: 1.08500 plus 0.0001 is 1.08510. The mouse wheel never changes it.
  - The unit is read once by a screen reader. `name` submits the plain decimal, and a problem stops a native submit.

  **Upgrade notes:** none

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

### Patch Changes

- 1834387: `Table` no longer renders every row each time it renders. A row now renders only when its own props, its own selection or the table's row settings change: selecting a row, sorting, or a change to another row's data leaves the other rows alone, so rows of your own component wrapped in `memo` skip the work. Rows are also now exactly as tall as `size` says: a size-32 row was 35px, 40 was 43px and 48 was 51px, because the cells added the browser's default padding and their border on top. Tables are 3px shorter per row as a result. (D172)

  **Upgrade notes:**

  - `Table`: rows and the header are exactly as tall as `size`: 32, 40 and 48px, where they were 35, 43 and 51px. `ChartTable` follows. Cells have no block padding; the browser gave them 1px.
  - `Table`: a row component of your own wrapped in `memo` no longer renders when only another row or its selection changed.

- 01cec97: `SegmentedControl` with `overflow="select"` keeps focus while it is a `Select` and its labels, `size` or `fill` change, or a web font arrives. Focus used to fall to the page's `<body>`. It stays on the `Select`, or moves to the selected segment when the new labels fit. (D170)

  **Upgrade notes:** none

## 0.45.0

### Minor Changes

- 71fccea: `Meter` shows a value against a limit, such as €340 of a €500 budget, or against a goal: neutral, then warning from 90%, then danger past the limit, or the accent until a goal is reached. `PointTooltip` is a tooltip at a point in a chart, with its own live region for what the keyboard reaches. `TabsBar` puts a tab list in one row with a title or a legend, so `check` no longer refuses a chart's header. (D165)

## 0.44.0

### Minor Changes

- 5e7efd6: Elevation: three shadow levels, `--psi-shadow-raised`, `--psi-shadow-overlay` and `--psi-shadow-modal`, built from three theme colours (`--psi-shadow-key`, `--psi-shadow-ambient` and `--psi-shadow-highlight`, the lit edge) and one light for the page. `--psi-light-x` and `--psi-light-y` default to 0.5 and 1, so shadows fall down and a little to the right and the top and left edges are lit; set both on `:root` to move the light. Menu, the Combobox popup, Toast and Tooltip take the overlay level, Dialog the modal one, and Panel, Switch's thumb and a Card with `hoverLift` (on hover) the raised one, each through its own token, such as `--psi-menu-shadow`. Every border stays. These components look different: each gains a shadow and a lit edge. `ui-sdk.css` maps `--ui-shadow` to the overlay level. The DTCG output carries the levels as shadow tokens. (D161)

## 0.43.0

### Minor Changes

- 86072fb: `FileInput` is a file field for use in a `Field`: Input's box and sizes, your own words, the chosen file's name, and a native input underneath that takes clicks, keys and a dropped file. `FileTrigger` is a Button that opens the file picker and hands you the file. `Dialog` no longer closes when a file picker inside it is cancelled. (D158)
- 7fa05e9: `Combobox`: the loading line shows only while there is no option to show, so a list read from a server no longer moves on every read. An empty list with nothing typed says `noOptionsMessage` ("No options"; your `emptyMessage` when you set only that). `onAnnounce` hands over each line the live region would speak, for an app with its own announcer and `announce={false}`. (D159)

  **Breaking:** `loading` no longer shows its line above options already on screen; use `moreMessage` for a line beside them. An empty list with nothing typed now says `noOptionsMessage` ("No options") instead of `emptyMessage` ("No matches"); a custom `emptyMessage` still covers it unless you set `noOptionsMessage` too.

- 92978d6: `DescriptionList layout="inline"`: every value now starts at one edge. The items share one term column, as wide as the longest term up to half the list, past which a term wraps, so a long term no longer squeezes its value in a narrow drawer. `--psi-description-list-term-max-width` changes the cap. Inline lists look different: values after short terms move to line up. (D160)

## 0.42.0

### Minor Changes

- 18b5ba5: `Select` says when its options are loading (D156).

  - `loading` shows "Loading…" in the closed control while the value's option isn't there yet, or while there is nothing to choose. The control stays enabled and focusable.
  - The value is kept meanwhile, for `value` and `defaultValue`: a form submits it, and its option is selected when it arrives. A `defaultValue` is held only when `loading` is true on the first render; without that, a `defaultValue` whose option arrives later is lost.
  - On a refetch, keep passing the last options: the value, or an "All" with an empty value, keeps showing.
  - `loadingMessage` and `loadedMessage` translate the two messages; a polite live region says them while the select has focus. `announce={false}` removes it.
  - New token: `--psi-select-status-fg`.

- 23ade63: One border width, as a token (D157). `--psi-border-width` (`1px`) is the width of every border Psi draws, `.psi-control` included. Use it for your own: `border: var(--psi-border-width) solid var(--psi-border-faint)`.

  - A theme may set it: `componentOverrides: { "border-width": "2px" }`. The theme gate holds it to a px length of 1 or more. Controls with a height token keep their height.
  - `--psi-navbar-border-width` now follows it. Its value is still 1px, and `0` still removes the line.
  - `resolved/*.json` has `scales.borderWidth`, and the DTCG export has `dimension.borderWidth`.
  - Nothing looks different at the default.

- 431a125: A form control Psi did not write can take Psi's looks and wiring (D155). The new `.psi-control` utility draws the border, hover, error, focus and disabled looks of an `Input` from the control's own attributes. `.psi-control-input` marks the focusable element inside a box, and `.psi-control-borderless` shows an edge only in error. `useFieldControl({ native: true })` leaves out `aria-labelledby` and `aria-required` for a native control. The focus-ring colour has one rule: `--psi-border-focus` for any element Psi did not write. New guide: Your own controls.

## 0.41.0

### Minor Changes

- 6ee484d: Dialog hardening (D152).

  **Breaking:** a `Dialog`'s own `onClick` and `onCancel` props no longer replace Dialog's handlers; yours run first. A dialog that passed `onClick` now also closes on a backdrop click when `dismissible`, and one that passed `onCancel` no longer closes natively on a cancel request. Call `event.preventDefault()` in your handler to stop either.

  Fixes:
  - An open native `popover="auto"` inside a Dialog now closes on Escape, and the dialog stays open.
  - A Dialog inside `<Activity mode="hidden">` that is shown again still reports the next close it did not make.
  - Escape on the page body right after the top dialog is closed from code now reaches the dialog below.
  - A dialog hidden by a Suspense re-suspend reopens when the content comes back.
  - Nested dialogs removed together no longer leave the page unable to scroll.
  - When the focused control inside an open dialog is removed or disabled, focus moves to `initialFocus`, or to the dialog itself, instead of the page body. The `<dialog>` element now has `tabindex="-1"`.

- f127141: Tag and Text show values that are no longer current (D153).

  **Breaking:** a dismissible `Tag`'s button is now named "Remove" followed by the tag's text ("Remove Berlin"), not "Dismiss". A test that finds it by the name "Dismiss" no longer does; pass `dismissLabel="Dismiss"` to keep the old name.

  - `struck` on `Tag` and `Text` strikes the text and starts it with a visually hidden "No longer current:", because a line is not announced. `struckLabel` replaces the word, or drops it with `null`.
  - `.psi-struck` in `utilities.css` strikes any text; add the meaning in words yourself.
  - `Tag` carries `data-psi-tag`, `data-variant`, and `data-subtle` / `data-struck` when set; its dismiss button carries `data-psi-tag-dismiss`. Use these, not class names, in tests and selectors.
  - When a tag that holds focus is removed, focus moves to the tag now in its place, else back where it came from. `onFocusReturn` sees, redirects or declines the move.
  - The dismiss button's target is 24px; the tag looks the same.

## 0.40.0

### Minor Changes

- 62b0038: D147: one focus contract. `Dialog`, `Menu`, `AppShell` and `ToastRegion` (and `ToastProvider`) take `onFocusReturn(event)`, called when Psi hands focus back: `event.target` is where focus is going, and `event.reason` says why (`"close"`, `"unmount"`, `"sidebar-close"`, `"toast-removed"`). Focus your own element in the handler to take over, or call `event.preventDefault()` to leave focus where it is. `Dialog` reports after the browser's own restore, so there `preventDefault()` does nothing. Without a handler nothing changes. Fixed: a toast removed after your code had already moved focus elsewhere no longer lets a later toast take focus. New types: `FocusReturnEvent`, `DialogFocusReturnReason`, `MenuFocusReturnReason`, `AppShellFocusReturnReason`, `ToastFocusReturnReason`. The new Focus guide, also `guide:focus` in the MCP, has the rule and the table of every move.
- 478a526: D149: `Dialog` now notices when something else closes it. A `<form method="dialog">` submit inside it calls `onClose("form")`, with the submitter's value on the element's `returnValue`. Any other close it did not make, such as your code calling the element's `close()`, calls `onClose("external")`. If you leave `open` true, the dialog reopens, so `open` stays the only source of truth. Before, the dialog closed silently, `open` stayed true and the page stayed scroll-locked. Escape is now handled on keydown and always prevented, even when focus has fallen back to the page body, so a second Escape no longer closes a dialog that has `closeOnEscape` off. With dialogs stacked, only the topmost handles it. An Escape an open `Menu` inside the dialog handles is left to the menu, and an Escape that ends an IME composition is left to the input method. New: a `description` prop renders supporting text under the title and wires it to `aria-describedby`, keeping any `aria-describedby` you pass. A dialog with no `title`, `aria-label` or `aria-labelledby` warns in development. New type `DialogCloseReason`, and the token `--psi-dialog-description-fg`. **Breaking:** `onClose`'s reason gains `"form"` and `"external"`, so an exhaustive `switch` on it needs two more cases.

### Patch Changes

- edf828e: Dialog's `onClose` documentation now says that 0.40.0 added the `"form"` and `"external"` reasons, and that an exhaustive `switch` on the reason needs both. The component docs page and the MCP's `get` show the same note.
- 2a3daf9: `Menu` (and `Combobox`) no longer throw a `TypeError` when opened where the browser's Popover API is missing, such as a jsdom test without a polyfill. `NavItem` with `icon` now warns in development when the router link you pass has no children, for example a link that takes its label as `label=` or `title=`. That link would lose the icon or be left with no name; pass the label as the link's children instead.

## 0.39.0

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

## 0.37.0

### Minor Changes

- 7625788: `AppShell` can animate its sidebar (D142). `sidebarMotion="slide"` runs the sidebar's column to 0 and back, fading the sidebar, while its content holds still at the open width; main's rounded corner (D110) follows, and the edge line (D114) rides the moving edge. The default, `"instant"`, keeps today's markup and look.

  Timing comes from two new tokens, never a prop: `--psi-app-shell-sidebar-duration` and `--psi-app-shell-sidebar-ease`. They alias the `move` motion preset (200ms, `--psi-ease-soft`, D141), so `prefers-reduced-motion` makes the sidebar instant, and the theme gate holds a theme's duration to a step or a preset.

  Closed under `"slide"`, the sidebar is `visibility: hidden` instead of `hidden`. It leaves the tab order and the accessibility tree when the close ends. Its content sits in one inner `<div>` that scrolls, so code that scrolls the sidebar must scroll that wrapper. Right-to-left mirrors with no extra setup. With no `sidebar` content, `"slide"` is the instant frame.

  In both modes, a sidebar that closes while it holds focus now hands focus to the toggle whose `aria-controls` names it, or to `main` when there is none. Before, focus fell to `<body>`.

- 4a23c86: Motion presets (D141): a duration and an easing chosen together, named by what the motion is for. Each preset is two tokens that alias the scale, so reduced motion reaches them and a component's own motion tokens can point at either half:

  - `feedback`, `--psi-motion-feedback-duration` / `-ease`: 150ms, `ease`. A control answering a pointer or a key.
  - `move`, `--psi-motion-move-duration` / `-ease`: 200ms, `--psi-ease-soft`. Something entering, leaving or changing size.
  - `emphasis`, `--psi-motion-emphasis-duration` / `-ease`: 350ms, `ease`. A deliberate change that draws the eye.

  Every transition and animation in Psi's component CSS now binds one, with the same timing as before. The one change you could notice: `NavBar` links change colour on the `feedback` curve (`ease`) instead of `--psi-ease-soft`, like every other control. `Skeleton`'s pulse and `.psi-media-tint` stay on the raw scale.

  The presets appear in `resolved/<theme>.json` (`scales.motion.presets`), the DTCG file (`motion.<name>.duration` and `.ease`, as aliases), and `guidance.json` (`motion.presets`, with each preset's intent).

  The theme gate now refuses a `componentOverrides` value for a `*-duration` key that is not exactly `var(--psi-duration-<step>)` or `var(--psi-motion-<preset>-duration)`. A literal such as `200ms` never reads a duration token, so reduced motion could not zero it. The stylelint plugin gains `psi/motion-presets`, which reports a raw `--psi-duration-*` or `--psi-ease-*` in a component stylesheet's transition or animation.

- 037034c: Eight icons for the sections of a navigation tree (D137), for the `icon` slot of `NavItem` and `NavGroup`: `IconShieldCheck`, `IconBlocks`, `IconFileCog`, `IconCrosshair`, `IconCirclePlay`, `IconChartColumnBig`, `IconScrollText` and `IconActivity`. Each is Lucide's glyph of the same name, copied from lucide-static 1.75.0, and has the shape of every other Psi icon: a 24-unit grid, a 2px round stroke in `currentColor`, `size` defaulting to 20, and `aria-hidden="true"`.

  The package now ships `THIRD-PARTY-NOTICES.md`. It carries Lucide's ISC licence and Feather's MIT licence, which their icons require in every copy, and lists which Psi icons come from each. 24 of Psi's earlier icons are Feather's, and the package had never carried Feather's notice; it does now. The three brand marks come from Simple Icons (CC0).

- 3a90a75: `NavTree` can draw a guide line and colour its icons apart from their text, through tokens alone (D138).

  - **A guide line down an open group's entries.** `--psi-nav-tree-guide-width` (default `0px`, so nothing is drawn) and `--psi-nav-tree-guide-border` (default `--psi-border-strong`) draw a line centred under the group's icon. Psi places it from the group's own geometry (19px from the group's start at the default 16px icon and a 1px line), so you set no column. Only a group with an icon draws it, and it mirrors in RTL. Write the width with a unit.
  - **The current entry's bar becomes a segment of that line.** The bar is now `--psi-nav-tree-indicator-width` (`3px`), `--psi-nav-tree-indicator-inset-block` (`0`) and `--psi-nav-tree-indicator-radius` (the tree's radius). While a group draws its guide line, the current entry's bar in that group moves onto it.
  - **Icon colours of their own.** `--psi-nav-tree-item-icon-fg` and `--psi-nav-tree-group-icon-fg` colour an entry's and a group's icon (default `currentColor`, the text's). The current entry's icon follows its text.
  - **What changes for you:** nothing until you set them. Every default draws today's pixels. A sidebar that reached into the tree's markup with CSS for this look can drop that CSS and set these tokens in its theme's `componentOverrides` instead.

- f96adda: A nested theme keeps the page's geometry (D139), and a `NavBar` brand lines up with the `AppShell` sidebar (D140).

  - **Behaviour change for every app that nests a theme.** Inside an element with its own `data-psi-theme` (a dark sidebar, a dark header, a themed panel), geometry, type and motion tokens now keep the value of the page around them instead of going back to Psi's default. That covers widths, padding, radii, gutters, heights, fonts and similar tokens: `--psi-app-shell-sidebar-width`, `--psi-control-radius`, `--psi-navbar-gutter`, `--psi-card-radius`, `--psi-button-radius`. The value can come from the page theme's `componentOverrides`, from `:root` or from any ancestor. Until now every component token was declared again on each `data-psi-theme` element, so a page theme's `card-radius: 0` (ember's, for one) turned back into 0.5rem inside a dark region, and a header under a dark theme read a 16rem sidebar whatever the page set. **Colour tokens do not change:** they are still declared on every theme and resolve against the nested theme's palette, and a page theme's colour overrides stay in the page theme.
  - **A dial set by hand on a nested theme's element no longer reaches its aliases.** `<div data-psi-theme="dark" style="--psi-control-radius: 3px">` changes `--psi-control-radius` there, but `--psi-button-radius`, `--psi-input-radius` and the other tokens that read it keep the page's value. Put the dial in that theme's `componentOverrides` instead, where it reaches them: a theme that overrides a token now declares the geometry tokens that read it again in its own block. Or set the aliases beside the dial.
  - **`components.css` declares each component's tokens in two rules:** `:where(:root)` for geometry, type and motion, and `:where(:root, [data-psi-theme])` for colour. Both have zero specificity, so a theme's `componentOverrides` still win regardless of import order.
  - **The theme gate refuses a geometry override that binds a colour** (`ThemeGateError`, scope violation group `"page"`). Such a value would carry the page's resolved colour into every nested theme, unchecked against its contrast. No shipped theme does this.
  - **`NavBar brandAlign="sidebar"`** sizes the brand slot to the `AppShell` sidebar, so a leading `<IconButton aria-label="Menu"><IconMenu size={16} /></IconButton>` puts its icon on the column where the sidebar's `NavTree` icons start, and the links or actions start where the page starts. The row is laid out fluid. It mirrors in right-to-left, keeps its place when the sidebar closes, and works under a header with its own `data-psi-theme`. New tokens: `--psi-navbar-brand-width` (the sidebar's width), `--psi-navbar-brand-inset` (12px) and `--psi-app-shell-sidebar-padding` (8px, the sidebar's inset, which was fixed until now).

## 0.36.0

### Minor Changes

- 4c99abe: A `Field` wires every control the same way (D135).

  - **Inside a `Field`, the Field's `id` wins over the control's own.** This changes which `id` wins: until now a caller's `id` on an `Input`, `Select` or `Textarea` beat the Field's and silently disconnected the label, so the control had no name. Now the control always takes the id the `<label for>` points at, and the caller's is not used. To give a control a known id, set it on the Field: `<Field htmlFor="email">`. In development the control warns once when a caller's `id` differs.
  - **While the Field has an error, the control is `aria-invalid`; while it is required, the control is `required`,** whatever the caller passes. A caller's `aria-invalid={false}` no longer hides an error that is on screen. While the Field sets neither, a caller's own `aria-invalid` or `required` still stands. `aria-describedby` is joined, as before.
  - **This includes a `Checkbox` in a group `Field`:** a caller's `aria-invalid={false}` on one box in an invalid group no longer clears it (it did since D108).
  - **`Checkbox` and `Switch` take a `Field`'s wiring outside group mode,** as `Input` and `Select` do: its id, its message in `aria-describedby`, `aria-invalid` and `required`. They are named by the Field's label and their own, e.g. "Notifications Email me weekly", and described by the Field's error or description. A Field without a label leaves the box's own name. In a group Field they take `aria-invalid` only, `Switch` now as `Checkbox` does. Spreading `useFieldControl()` onto a box is no longer needed. That spread replaced the box's own name with the Field's label.
  - **`--psi-toolbar-control-width` reaches the control of a top-labelled `Field`** that is a direct `Toolbar` child (an `Input`, a `Select` or a `Combobox`), as it reaches a bare control. A labelled filter row is now as even as an unlabelled one: the `filter-form` and `date-range-filter` presets' controls go from their content width (about 172, 80 and 141px) to 200px. A Field's `controlWidth` replaces the token. A side-labelled Field (`labelPosition="start"`, such as "Rows per page") keeps its content width. `Field` marks its root with `data-psi-field`.

### Patch Changes

- d2828e6: Focus no longer drops to the page when a `Dialog` or a focused toast goes away (D136).

  - **`Dialog` removed while open.** `{open && <Dialog open />}` removes the dialog on every dismissal, and the platform returns focus to the opener only on `close()`. Unmounting an open `Dialog` now closes it first, so focus returns to the opener as it does for `open={false}`. Nothing is reported through `onClose`.
  - **A toast that held focus.** When a focused toast leaves, however it leaves (its dismiss button, a timer, eviction past `limit`, `clear()`, `dismiss(id)`, or a stack composed by hand), `ToastRegion` hands focus to the toast now at its position (its dismiss button, else its first control; the new last if it was last). Once the stack is empty, focus goes back to the element focused before focus entered the region, and to the region itself if that element is gone. A mouse click on a dismiss button goes back first, so focus left in the stack never holds the timers paused. Focus the user moved elsewhere is left alone.
  - `ToastRegion` now has `tabindex="-1"` (focusable by script, never in the Tab order) and shows the focus ring on `:focus-visible`, from a new `--psi-toast-focus-ring` token bound to `--psi-border-focus`. `Toast`'s dismiss button carries `data-psi-toast-dismiss`.

## 0.35.0

### Minor Changes

- dca1099: Combobox follow-up (D134): Escape that keeps a value, `aria-expanded` that matches what shows, and three new props.

  **Behaviour changes in single-select.** Code may rely on the old behaviour:

  - **Escape no longer clears the text.**
    - It restores the picked label and closes the list if the list is open.
    - Closed, with unedited text, it does nothing and reaches a surrounding
      `Dialog`.
    - It never clears a value. Before, two Escapes and a blur deleted a picked
      value.
    - To clear a value, empty the text and leave the field, or use
      `clearable`.
  - **Enter with edited text no longer submits the form.**
    - When nothing is highlighted, Enter settles the text as blur does: emptied
      text clears the value, and other edited text goes back to the picked
      label.
    - With the list open, it also closes the list.
    - Unedited text still submits natively.

  Multi-select's Escape and Enter are unchanged.

  **Accessibility.**
  - `aria-expanded` is true only while a listbox with options shows. A "No
    matches" or loading line on its own leaves it false.
  - While a "No matches", loading or "more" line shows, it is in the input's
    `aria-describedby`.

  **New props.**
  - `announce={false}` removes the Combobox's own live region, for an app
    that speaks through one announcer of its own, as `Field announce={false}`
    does.
  - `valueLabel` (single-select) names a picked value the options don't hold,
    such as a preset id past the first page of a server-read list.
  - `open` and `onOpenChange`. The list's open state can now be held by the
    caller, for example closed while a read has failed. Leave `open` unset and
    nothing changes.

- e0e9f94: A segmented control: `SegmentedControl` and `Segment` (D132).

  - **One pill, two jobs.** A row of 2–4 text segments with one selected, shown by the accent tint, the accent label and a 1px inset ring, so never by colour alone. With `value` and `onValueChange` it is a radio group for a setting that applies at once, wherever it sits: `<SegmentedControl aria-label="Color scheme" value={v} onValueChange={setV}>`. Without them, inside `<Tabs>` it is the tab list, in place of `TabList`, and its segments switch the `TabPanel` of the same value; `Tabs` owns the value. Controlled only.
  - **Keyboard.** One tab stop; the arrows move and select, wrapping (both axes as a radio group, Left/Right as a tab list); Home and End. A `disabled` segment uses `aria-disabled` and is skipped.
  - **Sizes** `24 | 32 | 40` (default 32), the height of a Button of the same size. The control never wraps: it is as wide as its labels and truncates them in a narrower container; `fill` stretches it and shares the width equally. Four one-word segments fit a 320px phone at size 32.
  - **Tokens** `--psi-segmented-*`, on the semantic layer and the control ramp. The shape is a pill (`--psi-radius-full`) whatever the theme's control radius. No new contrast pair.
  - **Tabs** shares its tab-stop rule (D93) and keyboard with it, and `Tabs`' body slot accepts `SegmentedControl`. Two changes to `Tabs`:
    - **A `TabPanel` hides its `Tabs` from its content**: children render under an empty `TabsContext`. A `Tab` or `TabList` stranded in a panel now throws instead of joining the outer tab set, and code of your own that reads the exported `TabsContext` inside a panel now gets `null`.
    - **Fix:** since 0.34.0 the arrow keys reach a disabled tab (D131), and a click on another tab after that left two tab stops. Each tab now re-takes its own when the stop moves.
  - **MCP `search`**: a query's results now fill to the response budget, best first, as the overview's already do. `Segment` made `button` match one component more and pushed that answer past 6,000 characters.

## 0.34.0

### Minor Changes

- 6e1bbe5: A Combobox for searching a list and picking one value or several (D130).

  - **New: `Combobox`.** Type to filter a list and pick from it. Options are data, `{ value, label, description?, disabled? }`. The default filter is a "contains" match on the label that ignores case and accents, so "zur" finds "Zürich". Pass `filter={fn}` to replace it, or `filter={false}` to filter the list yourself, with `loading` and a `moreMessage` line for a server-side search.
  - **Single or several.** By default it picks one value (`string | null`). With `multiple` it picks several (`string[]`), shown as `Tag`s inside the control, which wraps and grows. Backspace in the empty input removes the last value.
  - **Fits the rest of Psi.** Inside a `Field` it takes the label, description, error and required wiring, and `controlWidth` sizes it. A bare Combobox in a `Toolbar` takes the toolbar's control width. `name` writes hidden inputs, so a form submits the values, not the text. `clearable` adds a clear button. Sizes are 24 to 48, and a multi-select starts at 32.
  - **Keyboard and screen readers.** It follows the ARIA combobox pattern. Focus stays in the input. Enter picks and never submits the form while the list is open. Esc closes the list without closing a surrounding `Dialog`. Disabled options are reachable but can't be picked. A polite live region says the number of results. Every name it adds can be translated: `clearLabel`, `toggleLabel`, `removeLabel`, `emptyMessage`, `loadingMessage` and `resultsLabel`.
  - **The popup** is on the top layer, so it draws above a `Dialog`. It is at least as wide as the control, and it scrolls past `--psi-combobox-popup-max-height`, an alias of the shared `--psi-popup-max-height` (320px).
  - **New tokens: `--psi-combobox-*`.** Each one aliases a value `Select` or `Menu` already uses, so a theme that styles those styles the Combobox too.
  - **Breaking, before 1.0: `Select` no longer accepts `multiple`.** A native multi-select showed about 1.5 rows of its list in a fixed-height box, and nothing could make it taller. **What changes for you:** remove `multiple` from any `Select` and use `<Combobox multiple>` instead. TypeScript now reports the prop as an error.
  - **`Tag` takes `dismissLabel`**, the dismiss button's name, so several dismissible tags can each say what they remove ("Remove Berlin"). The default is still "Dismiss".

- 6c05ff4: The MCP answers with the docs (D129). `get` now returns each docs page's own markdown, the same text as psi.kurkin.de/docs/…/<page>.md, examples included, **instead of JSON**: anything that parsed `get`'s JSON must read markdown instead. Two new tools: `theme` derives a light and dark theme, solved to WCAG AA, from one colour or a hue, and `check` reports JSX that uses Psi's API wrongly (unknown exports, props and values, missing required props, slot contracts, missing accessible names). None of the four tools writes files or calls a model. `manifest.json` gains `attributes`, `accessibleName` and `contracts`, with the pass-through attribute names in `dist/attributes.json`; `@handamade/psi-tokens/generate` exports `parseColor`, `contrastReport` and `ACCENT_CHROMA`. In `@handamade/psi-mcp`, the `Detail` type export is removed, and `buildIndex` now returns `BaseIndex`, the index without its baked `docs`. `createPsiServer(store, version)` now takes a third argument, the `index`; `Store` gains `suggest`, and `get` returns a `Page` (`{ id, kind, title, markdown }`).
- 712e86a: A Menu that scrolls, keeps focus and reaches disabled items, and a shared cap for a popup's height (D131).

  - **A long `Menu` scrolls.** Past `--psi-menu-max-height` it stops and scrolls, and the focused item stays in view as the keys move. 43 items used to run 1,567px down a 768px window; now the menu is 330px tall. A menu taller than the room on both sides of its trigger opens on the side with more room and fills it. **What changes for you:** a menu longer than about eight items now scrolls.
  - **New tokens: `--psi-popup-max-height` (320px)**, shared by every popup, and **`--psi-menu-max-height`**, Menu's alias of it. Set the shared one in a theme to retune every popup, or the alias for menus alone.
  - **Removing the focused item keeps focus in the menu.** A re-render that removes it moves focus to the item now at its position, or the new last item. An emptied menu holds focus itself, so Esc and Tab still report `"esc"` and `"tab"`. Before, focus fell to the page and the arrow keys stopped working.
  - **Disabled menu items and tabs are reachable by the keyboard.** The arrow keys, Home, End and typeahead now land on a `MenuItem disabled`, and a menu whose first item is disabled opens on it; activating it still does nothing. In `Tabs`, the arrows and Home/End focus a disabled tab without selecting it, so the panel stays put. **What changes for you:** a test that expected the arrows to skip a disabled item now lands on it.
  - Menu's popup and placement code moved into internal layers the coming `Combobox` shares, with no visible change.

## 0.33.0

### Minor Changes

- 2fd1ba5: A pager that holds still, keeps focus, translates and fits a phone (D127).

  - **`Pagination`'s Previous and Next no longer move as the page changes.** Once the pages don't all fit, it shows `2 × siblingCount + 5` slots on every page: near an end the window fills out on the far side (`1 2 3 4 5 … 100` on page 2, where it was `1 2 3 … 100`). Every page button and ellipsis is one slot as wide as the widest page number, with tabular numerals, and page buttons have a smaller inline padding. At 100 pages the pager is 342px on every page, where it was 251–361px.
  - **A compact form at or below 560px of viewport.** The pager shows the `siblingCount={0}` range, `1 … 50 … 100`: 264px at 100 pages, so it fits a 320px screen. Pass `siblingCount={0}` for that form at any width. The arrows no longer shrink when the pager is wider than its container.
  - **`previousLabel` and `nextLabel`** on `Pagination` translate the arrows' accessible names. The defaults are today's _Previous page_ and _Next page_.
  - **Focus stays in the pager.** When Previous or Next had focus and the new page disables it, `Pagination` moves focus to the current page's button, and `CursorPagination` to the other direction's button.
  - **The `table-pagination` preset renders a working pager** (`page={1} pageCount={10}`), and both pagination presets give their `Select` the page sizes 10, 50 and 100. The pattern language accepts `option` as a native element, for exactly this. `table-pagination`'s intent says where focus goes after a page change.

- dc25cd4: Table follow-ups (D128).

  - **Selection names you can translate.** `Table` takes `selectAllLabel` (default "Select all rows") and `selectRowLabel` (default "Select row"). A row checkbox without `selectLabel` is now named by `selectRowLabel` and the row's header cell (`TableCell rowHeader`), "Select row Acme", or, with no row header, by its position, "Select row 3". It no longer reads out the raw `rowId`. Tests that find a row checkbox by its old name need the new one.
  - **Focus no longer lands under a sticky header.** Inside a `TableContainer`, a sticky header's measured height is kept clear at the top (`scroll-padding-block-start`), so a row that keyboard focus scrolls into view lands below the header, not behind it (WCAG 2.4.11).
  - **The frame's edge with an empty body.** With several `TableBody`s where the last one is empty, the last body that has rows now draws the bottom edge: no doubled border, rounded corners. The same goes for the top corners when there is no `TableHead` and the first body is empty.
  - **`TableContainer`** warns once about a missing name under `StrictMode`, not twice, and a `TableCaption` with `id=""` no longer gives the region `aria-labelledby=""`.
  - **Generated docs:** a family member without its own tokens (the `Table` parts, `MenuItem`, `Tab`, `Radio` and others) now says which family's tokens it binds, instead of "scale tokens only".

## 0.32.0

### Minor Changes

- 89527cb: A Field sizes its control, and a stacked form stops at 640px (D125).

  - **`Field controlWidth={80 | 120 | 160 | 240 | 320 | 480}`.** The control the Field wraps — an Input, a Select, a Textarea, or a control built on `useFieldControl` — takes that width in px and shrinks in a narrower column. The label and the message line keep the Field's width. At size 32 an Input fits about 7, 12, 17, 26, 36 and 55 digits: an ICCID's 20 digits fit 240, a page-size Select fits 80. Without the prop a control fills its Field, as before.
  - **`FieldStack` is capped by a new token, `--psi-field-stack-max-width` (640px).** A stacked form in a page's main column was as wide as the column. **What changes for you:** a FieldStack wider than 640px is now 640px, at the start of its container. Set `--psi-field-stack-max-width` on a scope, `none` included, to change it for one form, or in a theme's `componentOverrides`.
  - **A pattern can fill a Field's `error`.** `error` is now a slot of `Field`.

- 32717a7: An icon and a count in the navigation tree, and a new `Count` component (D124).

  - **`Count`**: a number after a label, such as _Cards 238_. Tabular numerals, quiet by default, capped at `max` (_999+_). `tone="attention"` is a pill in the warning tint and medium weight, so colour is never the only signal. `label` gives a screen reader words in place of the number (_4 stuck_). It is never a live region.
  - **`NavItem` `icon` and `count`**, and **`NavGroup` `icon`**: a decorative icon before the text, sized by `--psi-nav-tree-icon-size` and coloured with the text in every state, and a count at the end of the row. Both go inside the link: with a router link, `NavItem` clones it to hold them. Without them, nothing changes.
  - **Tokens**: `--psi-count-*`, `--psi-nav-tree-icon-size`, `--psi-nav-tree-icon-gap`.
  - **Manifest**: `NavItem` and `NavGroup` list their slots (`icon`, `count`, `label`, `body`).

- 3bd0e92: A table frame that rounds, and a container that scrolls (D126).

  - **`Table`'s border follows its rounded corner** in every theme. The table moves to the separate border model; the corner cells take the inner radius, so a sticky header or a hovered or selected first or last row stays inside the curve. Hover and selected colours now paint the row's cells rather than the `<tr>`: if you styled a row's hover through a `className`, style its cells.
  - **`TableContainer`**, new: wraps a `Table` that is wider than its space or must scroll in a fixed height (`maxBlockSize`). It scrolls both ways and keeps a `stickyHeader` at its top, draws the frame itself, and is a named, focusable region (named by the table's `TableCaption`, or by `aria-label`).
  - **A `numeric` cell no longer wraps**, so an amount stays on one line.
  - **A sortable column shows a two-way mark before it is sorted**; a sorted column shows an up or down arrow in the accent, as before. The marks are SVGs now, not text arrows.

## 0.31.0

### Minor Changes

- d037ad3: A text link: `Link` and the `.psi-link` class (D119).

  - **`Link`**: the accent colour, underlined at rest, mixing toward ink and thickening its line on hover; `current` sets `aria-current="page"`, drawn as medium-weight text with no underline. With `href` it renders the anchor. A router app passes its own link as the only child instead, and `Link` adds the class and `aria-current` to it, as `NavItem` does. The font is inherited.
  - **`.psi-link`** in `utilities.css` holds the rules, so any `<a>` — rendered markdown, a page without React — can take the class.
  - **`--psi-link-*` tokens**: `fg`, `fg-hover`, `fg-current`, `font-weight-current`, `underline-thickness`, `underline-thickness-hover`, `underline-offset`, `focus-ring`, `radius`.
  - **A new contrast pair**: the accent as text on `bgSecondary` (the Panel, Card, Dialog and Menu surface) is gated at 4.5. Every shipped theme already passes; a theme built with `psi-theme` is solved to pass.

### Patch Changes

- 1f76199: Input, Select and Textarea draw their border at 3:1 or better in every theme (D120).

  - **A field's border is now its control edge.** `--psi-input-border`, `--psi-select-border` and `--psi-textarea-border` bind `--psi-border-control`, the border an unchecked checkbox or radio already uses. They were on `--psi-border-neutral`, which measured 1.32–1.48:1 against the surfaces a field sits on. WCAG 1.4.11 asks 3:1 for the edge that identifies a control, and a field's fill is the canvas itself. **What changes for you:** every field in every theme draws a visibly darker edge. If you set one of these variables yourself, your value still wins.
  - **A new token for hover, `--psi-border-control-hover`.** `fgPrimary` at 0.75 alpha in light-based themes and 0.60 in dark-based. The three fields' `-border-hover` bind it. It's a step darker than rest. The old hover, `--psi-border-strong`, would have been lighter than the new rest border.
  - **The contrast gate checks it.** `nonTextPairs` gains `borderControlHover` on `bgPrimary` and `bgSecondary` at 3:1, so the build, `buildThemeCss` and `psi-theme` refuse a theme that breaks it. A theme that changes only its palette clears it whenever it clears `--psi-border-control`. If you override `--psi-border-control`, override `--psi-border-control-hover` with it, so hover stays the darker of the two.
  - `--psi-border-neutral` and `--psi-border-strong` are unchanged. They keep their decorative uses, InlineAlert's neutral border and the outline Button.

- d190c51: An unchecked Switch's track reaches 3:1 or better against its surface in every theme (D122).

  - **The track is now a control fill.** `--psi-switch-track-bg` binds the new `--psi-fill-control`, the surface twin of `--psi-border-control` (a ref to it, so the two are one ink). It was on `--psi-fill-neutral4`, which measured 1.10–1.27:1. WCAG 1.4.11 asks 3:1 for what identifies a control. **What changes for you:** every unchecked Switch draws a mid-grey track (3.24:1 or better), and the white thumb shows clearly on it (3.47:1 or better). Those floors are measured on Psi's shipped themes; a derived theme is held to 3:1 by the gate. If you set `--psi-switch-track-bg` yourself, your value still wins.
  - **A hover, `--psi-fill-control-hover`.** `fgPrimary` at 0.75 alpha in light-based themes and 0.55 in dark-based, bound by the new `--psi-switch-track-bg-hover` on an enabled, unchecked Switch. The checked track and the thumb don't change on hover.
  - **The contrast gate checks it.** `nonTextPairs` gains six pairs: both tracks on `bgPrimary` and `bgSecondary`, and the white thumb on each track. The build, `buildThemeCss` and `psi-theme` refuse a theme that breaks them. If you override `--psi-border-control` at theme scope, the Switch track moves with it (a nested-element override doesn't reach `--psi-fill-control`); override `--psi-fill-control-hover` alongside so hover stays a step beyond rest.
  - `--psi-fill-neutral4` is unchanged and keeps its other uses.

## 0.30.0

### Minor Changes

- 1981411: Labels beside their controls: `Field labelPosition` and `FieldStack` (D115).

  - **`<Field labelPosition="start">`** puts the label before the control, with the message line under the control. The label still names the control, and the order is still label, control, message. The default, `"top"`, is unchanged.
  - **`<FieldStack labelPosition="start" gap={8|12|16|24}>`** (gap defaults to 24) is a form whose Fields share one label column, as wide as the longest label up to `--psi-field-label-max-width` (240px). Under 480px of its own width, its labels return above their controls. A Field's own `labelPosition` wins, and a `start` Field inside a `"top"` stack keeps two columns of its own.
  - **A group Field in the start position** renders `<div role="group">` named by its label, since a fieldset can't share a stack's columns.
  - **New tokens:** `--psi-field-label-align` (`start`; a theme sets `end` to put labels against their controls), `--psi-field-label-max-width` and `--psi-field-column-gap`.
  - **The `table-pagination` and `cursor-pagination` presets** put _Rows per page_ beside its select, so the pager is one line high.

- 20979dd: A page heading in the brand's display face: `PageHeading` (D118).

  - **`PageHeading`**: the page's one `h1`, at 24/32 medium in `--psi-font-display`, with margin 0. Use one per screen, as the first thing in the page. Inside an `AppShell`, it goes after any `banner`, and margin 0 keeps the page one block padding below the header and below a banner alike. It has no `as`, `size` or face prop. Restyle it through `--psi-page-heading-font` and `--psi-page-heading-fg`.
  - **A new text style, `--psi-text-display-24-32-medium`**, with its utility `.psi-text-display-24-32-medium`: 24/32 medium in the display face. Unlike the fluid `--psi-display-*` tier, it has fixed px, no tracking and no uppercase.
  - **The `app-shell` preset** now opens its page with a `PageHeading`.
  - `guidance.json`'s `typographyDefaults` gains `pageHeading`. `heading` is unchanged.
  - `Text` is unchanged. It still stops at `h4`.

- 1a01b14: A `Toast` dismiss button with a name you can set (D117).

  - **New `dismissLabel` prop** on `Toast`, on `show()` and on `ToastProvider`: the dismiss button's accessible name, for a translated app. It stays an icon button; only its name changes. A toast's own value wins, then the provider's, then the default `"Dismiss notification"`, so nothing changes for you unless you set it. The provider reads its value at render, so changing it renames toasts already on screen.
  - It is not `Dialog`'s `closeLabel`, which gives the close button visible text. `Dialog`'s "Close dialog" and `Banner`'s "Dismiss" are still fixed names.

### Patch Changes

- e79533e: Every theme declares its `color-scheme` (D116).

  - **Dark themes now draw the browser's own parts dark.** A theme's CSS declares `color-scheme: light` or `color-scheme: dark` from its base, so a date field's picker icon, a native select's list, spin buttons and scrollbars match the theme. Before, they were drawn for a light page on every theme, which put a near-black calendar icon on a dark date field. **What can change for you:** on a dark theme those parts render dark, and the browser's system colours flip too (for example `LinkText` on unstyled links, `Field` and `ButtonFace` on unstyled native controls), not only pickers and scrollbars. On a light theme nothing changes, unless your page lets the OS choose (`<meta name="color-scheme" content="light dark">`, or your own `color-scheme: light dark` in a layer): the light theme's `:root` now pins `light`. To restore the choice, set `color-scheme` in an unlayered rule. An unlayered `color-scheme` rule of your own, one in a layer declared after `psi.theme`, or an inline style overrides it; one in `@layer psi.base` does not.
  - **Sub-trees follow.** A `data-psi-theme="dark"` element inside a light page, such as `AppShell`'s `sidebarTheme="dark"`, takes the dark scheme with its tokens.
  - **Your own themes too.** `buildThemeCss` and `psi-theme` declare the scheme from the definition's `base`, `light` when none is named; rebuild to pick it up.
  - **`resolved/<theme>.json` gains `colorScheme`**, `"light"` or `"dark"`.
  - The rule stands: a theme still paints no background.

## 0.29.0

### Minor Changes

- 2be8eea: A frame that pads its page, takes a banner and can draw a line at its sidebar (D113, D114).

  - **`AppShell` now pads its page by 24px.** Two new tokens set it: `--psi-app-shell-main-padding-inline` and `--psi-app-shell-main-padding-block`. **What can change for you:** if your page already pads itself inside `AppShell`, it now has both paddings, and a page meant to fill `main` edge to edge, such as a full-width table or a split view, is now inset. Set the two tokens to `0`, or drop your own padding.
  - **New `banner` prop.** Pass one page-level `Banner`, or several. It renders inside `<main>`, before the page, edge to edge, and the page starts one block padding below it. It scrolls with the page, and a value that renders nothing takes no space.
  - **A line at the sidebar's edge.** `--psi-app-shell-sidebar-border-width` is `0` by default; `1px` draws a line on the sidebar's inline-end edge in `--psi-app-shell-sidebar-border`, which defaults to `--psi-border-faint`. Use it when the sidebar shares the page's background.
  - The `WithBanner` and `SidebarLine` stories show both.

## 0.28.0

### Minor Changes

- 29bbc1b: A frame with a rounded surface, with no CSS of your own (D110).

  - **Three new `AppShell` tokens.** `--psi-app-shell-bg` paints the shell's root, `--psi-app-shell-main-bg` paints `<main>`, and `--psi-app-shell-main-radius` rounds `<main>`'s top-start corner. They paint nothing by default, so a shell that sets none looks as it did. `--psi-app-shell-bg` shows only behind the corner and must equal the canvas of the theme on the header and the sidebar. No `var()` reaches a sub-theme from the page's scope, so write the value, in a theme's `componentOverrides` or on the root.
  - **The corner is square unless a header and a sidebar both meet `<main>`.** With the sidebar closed it would be a notch against the viewport's edge. `<main>` takes a class of its own in that case; nothing else changes.
  - **New `--psi-navbar-border-width`**, default `1px`. `0` removes the line and its pixel, so a `--psi-navbar-height` of 56px gives a bar of 56px. A transparent `--psi-navbar-border` hid the line and kept the pixel.
  - The `Frame` story shows the design: one dark theme over the header and the sidebar, with `data-psi-theme` on the `NavBar`. The skip link's inset ring follows the corner.

- 7671af6: `NavBar` sets its own text colour, so plain text in a themed header can be read (D111).

  - **New `--psi-navbar-fg`**, default `var(--psi-fg-primary)`, and `.navbar` paints it. Text in the bar used to inherit the page's colour as a resolved value, so under `data-psi-theme` on the `NavBar` it kept the page's: dark text on a dark bar, 1.11:1 where the Web Portal measured it. It now re-resolves under the bar's theme, as `--psi-app-shell-sidebar-fg` does in the sidebar.
  - **What can change for you.** If your `body`, or an ancestor of the `NavBar`, sets a colour other than `--psi-fg-primary`, plain text and `currentColor` icons in the bar now take `--psi-fg-primary`. Set `--psi-navbar-fg` to keep your colour. Buttons and links in the bar are unchanged.
  - The `Frame` stories show plain text in the header.

## 0.27.0

### Minor Changes

- f9fd47e: A checkbox and radio you can find (D106).

  - **New semantic border `--psi-border-control`** — `fgPrimary` at alpha 0.55 in light-based themes and 0.40 in dark-based ones — for a control identified by its outline alone. The unchecked `Checkbox` box and `Radio` circle bind it. They bound `--psi-border-neutral`, which measured 1.32–1.48:1, and now clear WCAG 1.4.11's 3:1 in every theme (3.24:1 at worst).
  - **The contrast gate has its first non-text pairs**, `nonTextPairs`: `borderControl` on `bgPrimary` and `bgSecondary` at 3:1. `buildThemeCss` and `deriveTheme` apply them too, so a consumer theme whose `fgPrimary` barely clears 4.5:1 could now fail; the error names the pair. Every theme `deriveTheme` can produce passes (3.22:1 at worst).
  - Input, Select and Textarea borders are unchanged.

- 0076c40: A checkbox and radio that show they are in error (D108).

  - **An unchecked `Checkbox` or `Radio` marked `aria-invalid` outlines in the field error colour**, as Input, Select and Textarea do (`--psi-checkbox-box-border-error`, `--psi-radio-group-circle-border-error`, both `--psi-fg-danger`). A checked or mixed one keeps its accent.
  - **`Checkbox` joins an invalid group `Field`:** inside `<Field group error>` every checkbox is now `aria-invalid`, as every `Radio` already was. It doesn't become `required`, because on a checkbox that would mean this particular box must be ticked. An `aria-invalid` you pass yourself still wins.

- a343102: A column and a line of text for pattern trees: `Stack` and `Text` (D109).

  - **`Stack`**: a column with a gap from the space scale (`gap={4|8|12|16|24|32}`, default 16) and `align="stretch|start|center|end"`. It's a plain `<div>` with no role and no wrap: Toolbar's vertical counterpart.
  - **`Text`**: one line or paragraph at a Psi text style. `as` takes p, span, div or h2–h4; `size` takes 12, 14, 16 or 18; `weight` is regular or medium; `tone` is primary or secondary. Margin is 0, so a Stack's gap does the spacing. Tokens `--psi-text-fg` and `--psi-text-fg-secondary` alias the gated foregrounds.
  - **The `empty-state` and `feedback-form` presets** now lay out as columns. Before, empty-state ran its headline, explanation and button together on one line, and feedback-form stacked its fields and button flush.

- 83646d6: Set the page's type at your app root (D107).

  - **The consumer contract now says to set the font as well as the background.** At your app root, in `@layer psi.base`: `background: var(--psi-bg-primary)` and `color: var(--psi-fg-primary)`, `font: var(--psi-text-14-20-regular)` on `body` (never on `html`: Psi's scales are rem, so a root font size resizes every control), and `font: inherit` on native `button`, `input`, `select` and `textarea`. Components set their own type, but text you place in a `Panel`, `Dialog`, `Card` or tab panel inherits the page's, which is the browser's serif until you set it. See the README's "App root" section.
  - No stylesheet changes. The Storybook stories now set the same app-root type, so they show what an app shows.

- 98d7010: A tooltip you can move onto (D105).

  - **`Tooltip` stays open while the pointer is on it** (WCAG 1.4.13, hoverable). Hover is handled by the wrapper that holds the trigger and the bubble, the bubble now takes the pointer, and a transparent bridge covers the gap between them. Leaving both still closes it at once; Escape and the 150ms open delay are unchanged.
  - The trigger is no longer cloned with mouse handlers, so a child's own `onMouseEnter`/`onMouseLeave` run natively. No pixel changes.

## 0.26.0

### Minor Changes

- 48f68a7: An indeterminate checkbox you can see (D103).

  - **`Checkbox` takes `indeterminate`.** It sets the input's DOM property, which the platform exposes as `aria-checked="mixed"`, and draws a dash in the checked colours (`check-fg` on the checked fill, the pair the checkmark already uses, so no new contrast pair). While the prop is passed it is written on every render, because a click clears the property before you re-render. When the prop is absent the property is left alone, so a state you set through the ref keeps working.
  - `Table`'s select-all checkbox now uses the prop, so its mixed state no longer goes stale after a click.

- 0244081: A dialog that opens on the right control (D101). Every default is unchanged.

  - **`initialFocus`**: a ref to the element to focus each time the dialog opens, after the platform's own focusing. React's `autoFocus` cannot do this, because the content mounts while the `<dialog>` is closed.
  - **`closeOnEscape`**: whether Escape reports `onClose("esc")`, separately from the close button and the backdrop. It defaults to `dismissible`. A consequential confirmation is `<Dialog dismissible={false} closeOnEscape initialFocus={cancelRef}>`: focus starts on Cancel, Escape cancels, and there is no close button and no backdrop dismissal.
  - **`closeLabel`**: visible text for the close button, which then renders as a ghost `Button` instead of the icon-only "Close dialog" button.

- 1109743: A menu with the full menu-button keyboard (D102).

  - **The trigger names the menu it controls**: `aria-controls` with the menu element's id, which is generated unless you pass `id` to `Menu`.
  - **Arrow Down / Arrow Up on the closed trigger open the menu** on its first / last enabled item. `Menu` cannot open itself, so it clicks the trigger, which is what Enter and Space already do. Your trigger's `onClick` must toggle `open`, as it already does for a click.
  - **Tab and Shift Tab inside an open menu report `onClose("tab")`** and let focus move on to the next control. Before, the menu stayed open over the page.
  - **Type change:** `onClose`'s reason union gains `"tab"` and is exported as **`MenuCloseReason`**. A handler that takes `(reason) => …` or ignores the reason is unaffected. A handler annotated with the old union now fails to type-check: annotate it with `MenuCloseReason`, as this repo's own promo Playground had to. An exhaustive `switch` over the reason needs the new case.

- 5906b2a: Two more form controls: Textarea and RadioGroup (D104), and a `feedback-form` pattern that demands both.

  - **`Textarea`**: the Input recipe on a native `<textarea>`, wired by a `Field` like `Input`. `minLength` and `maxLength` are native. With `maxLength`, a counter under the control shows `{length} / {maxLength}`. It is not a live region; it joins `aria-describedby`, so it is read with the field on focus. `showCounter={false}` hides it. There is no `size`: the height is `rows`, 3 by default.
  - **`RadioGroup` and `Radio`**: native radios sharing one name, so the browser supplies Tab and the arrow keys. Controlled (`value`, `onValueChange`) or uncontrolled (`defaultValue`), with `disabled` and `orientation`. Inside `<Field group>` the fieldset and legend name the group and `RadioGroup` adds no role. Standalone, it is `role="radiogroup"` and needs `aria-label`. A required or invalid Field makes every radio `required` and `aria-invalid`.
  - **Tokens** `--psi-textarea-*` and `--psi-radio-group-*`, all aliases of existing gated semantics, so no new contrast pair. `FieldContextValue` gains an optional `group` flag.
  - **Pattern `feedback-form`**: a required category as radios, a bounded description with a counter, and a submit button. 50 components, 24 patterns.

## 0.25.0

## 0.24.0

### Minor Changes

- f020ee0: `Banner` and `InlineAlert` set the margins of the paragraphs in their body (D95). No prop changes.

  - **A direct `<p>` child has no block margin.** It used to keep the browser's `1em` margin, so its first line sat 14px below the top of the icon and the alert was about 28px taller than the same message as bare text. A paragraph now starts on the icon's line, as bare text does.
  - **Consecutive paragraphs are 8px apart** (`--psi-space-8`), so a message of several paragraphs still reads as several.
  - Only direct `<p>` children are affected. Bare text renders exactly as before, and a `<p>` nested inside other markup keeps its own styling.
  - If you strip the margin yourself with `psi-m-0`, you can drop it. To change the gap before one paragraph, set a margin on that paragraph: since D94 a utility or your own unlayered class beats the component rule.

- a84fc5f: A button sizes the icon inside it (D97). **This changes how an icon in a `Button` renders.**

  - **New tokens `--psi-button-{24,32,40,48}-icon-size`**, each half the button's height: 12, 16, 20 and 24px. They are derived from `--psi-button-{n}-height`, so a height retuned at the theme root moves the icon with it.
  - **A direct `svg` child of a `Button` takes its size's token**, whatever the icon's own `size` prop: CSS beats the `width` and `height` an icon writes. An icon passed at the default 20 to a size-32 button now renders at 16, the size Psi's own buttons already drew. Pass icons to a `Button` without a `size`.
  - A wrapped icon (`<span><Icon/></span>`) is not sized, just as it gets no optical inset. `IconButton` does not bind the ramp: its icon keeps its own size.
  - `CopyButton` and `CursorPagination` follow the ramp: their icon is 16 at size 32 as before, and 12, 20 or 24 at the other sizes.
  - `guidance.json` gains `geometry.label.iconSize` and `geometry.iconSize`.

- 00f0396: A cap on the width of a button's label (D98). Off by default; no rendering changes unless you set it.

  - **New token `--psi-button-label-max-width`**, default `none`. Set it on your own class, and a label wrapped in a direct `<span>` stops at that width and ends in an ellipsis: `<Button className="account"><IconUser aria-hidden="true" /><span>{name}</span></Button>` with `.account { --psi-button-label-max-width: 12rem; }`.
  - A bare text label is not capped. Wrap it in a `<span>`, as a trailing icon already requires.
  - The full text stays the button's accessible name. Psi adds no `title`; whether a truncated label needs a visible full form is your design.
  - A direct `<span>` in a `Button` now has `overflow: hidden` and `flex: none`. With the cap off, it renders as before.

- 5bb40f4: A menu holds a line of text that is not an action (D99), and a new `account-menu` pattern demands it.

  - **New component `MenuText`**: a line such as a build identifier, inside the `role="menu"` element with no role of its own. It is in the accessibility tree as a child of the menu, never focused, never a `menuitem`, and the arrows, Home, End and typeahead skip it. It is never `aria-hidden`.
  - **`Menu` declares `aria-describedby`.** Give a `MenuText` an `id` and pass that id to make the line the menu's description, which some screen readers speak when the menu opens. It is off by default.
  - **New token `--psi-menu-text-fg`** = `--psi-fg-secondary`, already gated at 4.5:1 on the menu surface.
  - **New pattern `account-menu`**: a ghost trigger with the user's name, account actions, _Sign out_, and a `MenuText` line last. 47 components, 23 patterns.
  - In a menu's focus mode, a screen reader reaches the line by browse mode or the VoiceOver cursor. Placement was measured with axe and Chromium's accessibility tree, not with a screen reader; check it with yours.

- 3de1c28: The navigation tree marks the entry the current screen sits under (D96). No prop changes.

  - **A link in a `NavTree` with `aria-current="true"` now shows as current**: the current foreground colour and medium weight. Before, it looked like any other link, so a screen that sits under an entry, and is not in the tree itself, left no current mark anywhere.
  - **The raised surface and the inline-start bar stay the marks of `aria-current="page"`**, the screen itself, so a parent and its leaf are still distinct when both are visible.
  - `NavItem` still sets only `page`. To mark a parent, set `aria-current="true"` on the link you pass as its child. Links with no `aria-current`, or with `page`, render as before.

## 0.23.0

### Minor Changes

- 07d969e: Utilities win over components (D94). **This changes the cascade for every consumer — check your resets before upgrading.**

  - **Component CSS now ships inside `@layer psi.components`.** Every rule in `@handamade/psi-react/styles` sits in the layer Psi's token stylesheets already order below `psi.utilities`, so a utility on a component root beats the component's own value: `<Tabs className="psi-gap-24">` gets a 24px gap, where it got 16px before.
  - **Unlayered CSS in your app now beats every Psi component rule, whatever its specificity.** A reset such as `button { padding: 0 }`, `* { margin: 0 }` or `a { color: inherit }` used to lose to Psi's class selectors and now wins: an unlayered `button { padding: 0 }` strips a `Button`'s padding. Move resets and element rules into a layer below Psi's, either `@layer psi.base { … }` or your own layer declared first (`@layer reset, psi.base, psi.theme, psi.components, psi.utilities;`). Deliberate component overrides can stay unlayered, and no longer need to out-specify Psi.
  - **CSS in a layer of your own declared after Psi's now beats Psi's component rules**, where before it lost to them.
  - **`styles.css` opens with the layer order statement**, so the five stylesheets can be imported in any order.
  - **New `psi-fg-*` utilities**, one per foreground token (`psi-fg-primary`, `psi-fg-secondary`, `psi-fg-on-accent`, …), each `color: var(--psi-fg-<role>)`, in `@layer psi.utilities` and listed in `guidance.json` → `utilities`.

## 0.22.0

### Minor Changes

- 6cda910: `ToastRegion` is a region landmark, and its live wrappers speak only what is
  new (D90). No prop changes.

  - **The region element sets `role="region"`**, after the spread, so a `role`
    passed in does not displace it. It is always named — `aria-label` defaults to
    "Notifications" — so it is always a valid landmark. Before, it was a `div`
    with a name and no role, which ARIA prohibits; in a real browser axe files
    that as `aria-prohibited-attr` under needs-review (`incomplete`), not as a
    violation.
  - **Both live wrappers set `aria-atomic="false"`.** `role="status"` and
    `role="alert"` carry an implicit `aria-atomic="true"`, so a screen reader
    could speak the whole wrapper on each change; a message added beside another
    made it speak both again. Now it speaks the added node, one `Toast` or one
    `Announcement`.

- 4da3b5f: A filter row whose fields can show an error (D92). The default and `align="end"` are unchanged.

  - **`Toolbar` gains `align="start"`.** Items share their top edge, so every control under a one-line `Field` label starts on one line, and a direct `button` or `a` child drops by `--psi-toolbar-action-offset` onto that line. A field's description or error line hangs below its control and moves nothing else. Every label in such a row must be one line: a label that wraps pushes its control below the others. `align="end"` still requires a `Field` to end on its control.
  - **New token `--psi-field-label-height`** (20px, the label's line box). `Field`'s label holds it as its `min-block-size`, which renders the same height as before.
  - **New token `--psi-toolbar-action-offset`**: `calc(var(--psi-field-label-height) + var(--psi-field-gap))`, 26px. It is derived from `Field`'s tokens, so it moves with them when they are retuned at the theme root.
  - **Pattern `filter-form` is start-aligned.** Its `intent` no longer forbids a description or error line in the row. The error line is the `Field`'s own, with its usual `aria-describedby` wiring, and every label must be one line.

- 31372f2: Tabs and the navigation tree keep their contracts when the consumer's state is not the happy path (D93). No prop changes.

  - **`Tabs`**: a `value` that matches no tab used to leave every tab at `tabIndex={-1}`, so the list had no tab stop. The first enabled tab now takes it (the first tab, when all are disabled). Nothing is selected: the selection stays yours. Development builds warn with the value that matched nothing. A selected tab that is disabled keeps the stop, as before.
  - **`NavItem`**: `current` now also applies to a link you pass as the child. The single element child is cloned with `aria-current="page"`, so a router app no longer clones each link itself. Without `current`, the child's own `aria-current` is left alone.
  - The exported `TabsContextValue` type gains two optional fields, `tabStop` and `registerTab`. A hand-written `TabsContext.Provider` that omits them keeps working: `Tab` falls back to `value`.

- 991b477: One queue for toasts and announcements (D91). Every existing call and default
  is unchanged.

  - **`useToast().announce(message, { politeness })`** speaks without showing
    anything. It renders an `Announcement` into the provider's one region, in the
    wrapper its `politeness` names (default `"polite"`), and returns an id that
    `dismiss()` accepts. It never renders a live region of its own.
  - **An announcement has a lifetime Psi owns.** It leaves one second after it
    was added. A later announcement does not remove it early: removing a node
    just after it was added can cut its speech, and the non-atomic wrappers of
    D90 speak each added node on its own.
  - **Announcements never count against `limit`**, so they cannot evict a visible
    toast. `clear()` removes both kinds, and unmounting the provider disposes
    every timer.
  - **`ToastProvider` forwards region props** to its `ToastRegion`: `aria-label`,
    `ref`, `className` and `data-*` attributes such as
    `data-react-aria-top-layer`.
  - **New type `AnnounceOptions`.** `Announcement`'s docs now state the lifetime
    rule; rendered by hand it is still the owner's to remove, after the same
    one-second dwell.

## 0.21.0

### Minor Changes

- 55c2ca1: Announcements route by politeness, not only by tone (D83). Every default is
  unchanged.

  - **`Toast`** gains `politeness` (`"polite" | "assertive"`): when set, it
    decides which of `ToastRegion`'s live wrappers speaks the toast, so a success
    can interrupt; unset, the variant decides as before. It also gains
    `statusLabel`: a string replaces the visually hidden status word ("Success:",
    "Warning:", "Error:") with a translated one, and `null` drops it.
  - **New `Announcement`**: visually hidden text that `ToastRegion` routes by its
    `politeness`, for an event that must be spoken and has nothing to show. It is
    not a live region and announces nothing outside a `ToastRegion`.
  - **`ToastRegion`** spreads its remaining HTML attributes, `data-*` included,
    onto its root element, so it can carry `data-react-aria-top-layer`.
  - **`useToast().show()`** accepts `politeness` and `statusLabel`.
  - **New pattern `announcer`**: one `ToastRegion` holding visible toasts and
    `Announcement`s. 35 components, 14 patterns.

- 59ae993: An application shell (D88): a skip link, a full-width header, a collapsible dark sidebar holding a navigation tree, and a `main` that scrolls on its own. Every new prop defaults to today's behaviour.

  - **`NavBar` renders `<nav>` only when it has children.** A bar with a brand and actions and no links no longer carries an empty navigation landmark. `navLabel?: string` names the links' `<nav>` (rest props land on the `<header>`, so it could not be named before). `fluid?: boolean` drops `psi-container` for a full-width row that keeps the gutter (`--psi-navbar-gutter`). `actions` keeps the trailing edge without links.
  - **New `SkipLink`**: a plain `<a href="#main">`, visually hidden until it takes keyboard focus, then fixed at the inline-start top corner on a surface with the shared focus ring. No script: native fragment navigation focuses a focusable target. Tokens `--psi-skip-link-*`. Do not place a `ToastRegion` at `top-start` in an app with a skip link.
  - **New `NavTree`, `NavGroup`, `NavItem`**: a `<nav aria-label>` around a list; `NavGroup` is a controlled `<button aria-expanded aria-controls>` over a list that is `hidden` when closed; `NavItem` styles the router link passed to it, with the current page set by weight, a surface and an inline-start bar. `NavItem` also takes `href` and `current` to render its own anchor, for plain links and presets. Native keyboard only, no roving focus. Tokens `--psi-nav-tree-*`.
  - **New `AppShell`**: a grid filling the viewport with the header in its own row and the sidebar and `main` each scrolling on their own, so nothing scrolls under the header (WCAG 2.2 Focus Not Obscured, no `scroll-padding`). Props `skipLink`, `header`, `sidebar`, `sidebarOpen` (controlled, default `true`; closed is `hidden`, not narrowed), `sidebarTheme`, `sidebarId`, `mainId`. `main` is the skip link's target (`tabIndex={-1}`). A desktop frame: no responsive drawer. Tokens `--psi-app-shell-*`.
  - **New pattern `app-shell`**: a skip link, a fluid `NavBar` with a Menu toggle, a dark `NavTree` sidebar and a scrolling main.

- a1ab416: Four feedback components (D86). None of them writes a live region; every default is unchanged.

  - **New `Banner`**: a full-width, page-level message with `variant`, `title`, an `action` slot (a ghost Button), `onDismiss` and `statusLabel`. It shows the message and announces nothing; route the same event through the announcer.
  - **New `InlineAlert`**: a message inside content, bordered in the variant's foreground colour. Despite the name it is not `role="alert"`.
  - **New `Skeleton`**: a loading placeholder, always `aria-hidden`, that stops under `prefers-reduced-motion`. Put `aria-busy` on the region it stands in for.
  - **New `CopyButton`**: a Button with a visible label that copies `value` and reports `"copied"` or `"failed"` through `onCopy`. It never changes its label; the application speaks the result.
  - **Shared status vocabulary.** `Toast`'s icons and hidden status words moved into `Toast/status.ts`, now shared by `Toast`, `Banner` and `InlineAlert`. `Toast` renders as before.
  - **Tokens.** `fgSuccess` and `fgWarning` gain the `border` scope, so the variant's foreground colour can draw a border. Three new contrast pairs are gated by the token build: `fgPrimary` on `fillTintSuccess`, `fillTintWarning` and `fillTintDanger`, each at 4.5:1. New component tokens `--psi-banner-*`, `--psi-inline-alert-*`, `--psi-skeleton-*`.
  - **Patterns**: new `page-banner`, `form-feedback`, `loading-table` and `copyable-id`. 41 components, 20 patterns.

- 563c8b9: Required in text, and custom controls join a Field (D84). Every default is
  unchanged.

  - **`Field`** gains `requiredText`: with `required`, the label shows that word
    — "(Required)" — instead of the asterisk, in the label's colour. It is
    aria-hidden because the control's `required` is the signal assistive tech
    reads. New token `--psi-field-required-text-fg`.
  - **`useFieldControl()`** is exported: inside a `Field` it returns `id`,
    `aria-labelledby`, `aria-describedby`, `aria-invalid`, `aria-required` and
    `required` as the Field sets them, for a control built outside Psi to spread onto its
    focusable element; `{}` outside a Field. `FieldContext` and
    `FieldContextValue` are exported too.
  - **New pattern `required-field`.** 15 patterns.

- cd9d918: A labelled filter form (D87). Every new prop defaults to today's behaviour.

  - **`Toolbar` gains `align?: "center" | "end"`**: `end` lines items up on their bottom edge, so controls under visible `Field` labels and a button without one share a control line. A `Field` in such a row ends on its control — no description or error line under it.
  - **`Toolbar` gains `as?: "div" | "form"`**: `form` renders a real `<form>`, so a submit `Button` and Enter in a field submit it. Labelled, it is a named form landmark and takes no `role="group"`. The ref type widens to `HTMLDivElement | HTMLFormElement`.
  - **`Input` is the size it names.** It is now `box-sizing: border-box`; under the browser's `content-box` every size rendered 4px over (32 → 36) and overflowed a `Field`. Consumers with a global border-box reset see no change; others see text inputs 4px shorter, at their stated size.
  - **`Button` declares `type`**, so the manifest lists it. No runtime change.
  - **New pattern `filter-form`**; `filter-toolbar` and `filter-form` point at each other; `cursor-pagination` is end-aligned, which puts its page-size select and pager on one line (they were 13px apart).

- 0a0da9d: One focus ring (D82): the ring's geometry is now three scale tokens, and
  every focusable part Psi renders binds them on `:focus-visible`.

  - **psi-tokens**: `--psi-focus-ring-width` (2px), `--psi-focus-ring-offset`
    (2px, a ring outside the control) and `--psi-focus-ring-offset-inset`
    (-2px, a ring inside it). Also in `resolved/<theme>.json`
    (`scales.focusRing`) and the DTCG export (`dimension.focusRing`). Menu and
    Dialog gain `--psi-menu-focus-ring` and `--psi-dialog-focus-ring`.
  - **psi-react**: every component's focus rule binds the tokens instead of a
    literal `2px`. Menu items, the `<dialog>` and a drawer's scrolling panel
    draw the Psi ring where the browser's own showed before. `Input` and
    `Select` key the ring on `:focus-visible`.
  - **One visible change**: the ring on `Input` and `Select` sits one pixel
    further in (offset `-1px` → `-2px`), wholly inside the control's box.

- 7d18400: Tables for a token-paged list (D85). Every default is unchanged.

  - **The Table family passes attributes through.** `Table`, `TableHead`,
    `TableBody`, `TableRow`, `TableHeaderCell` and `TableCell` spread their
    remaining HTML attributes onto their element (`aria-label`, `aria-busy`,
    `id`, `data-*`) and take a `ref`; their own attributes win.
  - **New `TableCaption`**: `<caption>` with a name line and a `detail` line for
    the range. It takes `tabIndex` and a `ref`, so focus can move to it after a
    page change; when focused it draws the shared ring.
  - **`TableCell`** gains `colSpan`, and `rowHeader`, which renders
    `<th scope="row">`.
  - **New `CursorPagination`**: a `<nav>` of two ghost Buttons with visible
    words, _Previous_ and _Next_, for a list that pages by opaque token. It holds
    no state.
  - **`Button`** insets a trailing icon (`> svg:last-child`) the way it insets a
    leading one.
  - **Patterns**: new `cursor-pagination`; `data-table` gains a caption with a
    range. 37 components, 16 patterns.

## 0.20.0

### Minor Changes

- dbb0c7a: Portal readiness (D81): Psi can now be the component basis of an application
  with a strict content security policy and a single live-region announcer, and
  can theme a brand it does not ship.

  - **`Field` gains `announce`** (default `true`). With `announce={false}` the
    message line is no longer a live region, for an application that routes every
    announcement through one announcer of its own. `aria-describedby` still links
    the message to the control.
  - **`Select`'s chevron is drawn with CSS gradients instead of a `data:` SVG**,
    so it renders under `default-src 'self'`. It now follows the theme through
    `--psi-select-chevron-fg` rather than a hard-coded `#666`. A new stylelint rule
    forbids `url()` in component CSS.
  - **Four icons:** `IconMenu`, `IconChevronLeft`, `IconLogOut` and `IconSimCard`,
    making 30.
  - **`@handamade/psi-tokens/theme`:** `buildThemeCss(name, definition)` builds a
    theme from a definition kept in the consumer's own repository, through the
    same WCAG AA contrast and D46 scope gates as Psi's shipped themes. The two
    builds run the same code, and a failing theme throws `ThemeGateError`. The
    `psi-theme` bin does the same from a build script. The token builders and
    definition types are re-exported for writing overrides.
  - The D46 `text` scope group now admits `background-image`, so a glyph drawn
    with gradients can bind an `-fg` token.

## 0.19.0

## 0.18.0

### Minor Changes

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

### Patch Changes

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

- 1b7cf8d: Components promote essential native props into the manifest, and the ledger catalog grows from 4 patterns to 13 (D59–D60)

  `IconButton` now declares `aria-label` as a **required** prop. It was always
  accepted — inherited from `ButtonHTMLAttributes` — but the manifest's prop
  filter dropped it, so an agent reading `manifest.json` had no discoverable
  way to name an icon-only control. This is a type-level breaking change:
  TypeScript consumers omitting `aria-label` will now see an error, which is
  the point — the previous state shipped unnameable buttons silently.

  `Input` now declares `type` as a curated union (`text | search | email | tel
| url | password | number | date`), deliberately narrower than the native
  attribute: checkbox, radio, file and submit are separate Psi controls, so
  those values were never meaningful here. This is also a type-level breaking
  change: TypeScript consumers currently passing `type="checkbox"`, `type="radio"`,
  `type="file"`, or `type="submit"` to `Input` will now see a new TypeScript
  error.

  Nine new ledger patterns are authored, taking the catalog from 4 to 13.
  `dist/patterns.json` now carries a machine-readable component backlog for
  the first time, naming five gaps: `Table`, `Pagination`, `Drawer`, `Toast`,
  `Tabs`. `row-actions` switches to the icon-only kebab trigger it always
  wanted. Three patterns — `bulk-action-bar`, `empty-state`, `summary-tiles`
  — were checked against the shipped component set and confirmed to need
  nothing new.

  Also fixed: growing the catalog to 13 patterns pushed the MCP search
  overview past its 6000-character response budget, which was silently
  squeezing components out of the empty-query overview (down to 3). Pattern
  summaries are now capped at 120 characters in the overview projection only
  — the stored summaries used for search ranking are untouched. The overview
  now surfaces all 13 topics, all 13 patterns, and all 6 components.

## 0.8.1

### Patch Changes

- 93f5399: Menu no longer reports a dismissal for a menu the consumer has already closed (D58)

  Two menus sharing one `openId` — the shape of the `row-actions` pattern —
  left **both** closed when you switched between them. Clicking B's trigger
  light-dismisses A at the platform level before the consumer's click handler
  runs, so A's popover was already closed by the time its `open` prop flipped;
  the sync effect then armed no suppression and A's queued `toggle` reported
  `onClose("outside")`, clearing `openId` and closing B milliseconds after it
  opened.

  `onClose` now carries an invariant: a dismissal is only ever reported for a
  menu that is still open according to its own `open` prop. Genuine light
  dismiss, Esc and item-select are unaffected. No API change.

  Also fixed: the trigger wrapper is the anchor box for both placement paths and
  was being stretched to its cell as a grid or flex-column item, so the menu
  anchored to the cell edge instead of the trigger. It now sizes to its trigger.

## 0.8.0

### Minor Changes

- dedb5b2: Control radius is now a token (D56)

  `border-radius` on Button, IconButton, Input, Select, Checkbox and Tooltip
  moves off the raw rungs and onto the `--psi-control-*` family introduced by
  D54–D55, completing it. One size-invariant dial, `--psi-control-radius`
  (default `var(--psi-radius-8)`), drives every control. The layer to
  override per component: `--psi-button-radius` (Button, and IconButton via
  the same token), `--psi-input-radius`, `--psi-select-radius`,
  `--psi-checkbox-box-radius`, and `--psi-tooltip-radius`.

  **No visible change.** Every default resolves to its current value, so the
  change is a rendered no-op by construction — CI's VR gate is what confirms
  that before merge.

  **What this unlocks.** A theme can retune control shape in one line, which
  the `Palette` + `SlotMap` contract could not express before:

  ```css
  [data-psi-theme="acme"] {
    --psi-control-radius: var(--psi-radius-4);
  }
  ```

  Checkbox and Tooltip cap themselves — `min(var(--psi-control-radius),
var(--psi-radius-4))` and `min(…, var(--psi-radius-6))` — so neither ever
  over-rounds a small object. The published radius scale's floor is
  `radius-4`, so Checkbox's cap is a no-op for every on-scale value a theme
  can set; it only bites if a theme reaches for an off-scale value like
  `0px`. Tooltip's higher ceiling does track a sharper theme, down to
  `radius-4`. Tag and Switch keep `--psi-radius-full`: pill-ness is component
  identity, not theme expression.

- e851be0: Control ramp: per-size geometry is now tokens (D54–D55)

  Height, padding, gap and font for Button, IconButton, Input and Select move
  out of CSS Modules into a shared `--psi-control-*` family, aliased per
  component as `--psi-{component}-{size}-{prop}` — the layer to override.

  **Visible changes.** Input and Select were flat at 8px inline padding at
  every size while Button scaled 8/12/16/20. They now bind a shared value ramp:

  | size | Input/Select padding | was |
  | ---- | -------------------- | --- |
  | 24   | 8                    | 8   |
  | 32   | 8                    | 8   |
  | 40   | 12                   | 8   |
  | 48   | 16                   | 8   |

  Input and Select at 48 also switch from `medium` to `regular`, now that
  `--psi-text-18-28-regular` exists.

  Buttons with a leading icon gain an optical inset — the icon sits one step
  closer to the edge than text (12 [icon] 8 [label] 16 at size 40) — and the
  icon/label gap now scales (4/8/8/8) instead of a flat 6px.

  Text-only Buttons are pixel-identical. `--psi-button-font` still overrides
  typography across all sizes.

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

### Patch Changes

- a2dee09: Patterns: fill placeholders now use `[square brackets]`, and the D48 validator
  rejects fill text that isn't JSX-safe (error class 9). The old angle-bracket
  convention (`"confirm-label": "<verb the object>"`) rendered into preset text
  children as `<Button ...><verb the object></Button>`, which a JSX parser reads
  as an unclosed `<verb>` element — all three seed presets in `dist/patterns.json`
  shipped unparseable. `content` values and literal slot text fills may no longer
  contain `<` or `{`; a new test parses every emitted preset with the TypeScript
  JSX parser so a preset can never again validate while failing to compile.

## 0.7.2

### Patch Changes

- Declare the MIT license. All three packages were published with no `license`
  field, which npm reads as all-rights-reserved — the packages were installable
  but not legally reusable, contradicting the open-core intent. Adds
  `"license": "MIT"` to each package and an MIT `LICENSE` at the repo root
  (a copy also sits in each package directory — npm only auto-includes a LICENSE
  from the package's own folder, not the monorepo root).
- cac00e2: NavBar: fix missing gutter padding and typeface (HAN-40). The inner layout div
  still used the pre-D42 `ds-container` class — renamed to `psi-container` so the
  gutter padding and max-width centering apply again. NavBar now also sets
  `font: var(--psi-text-14-20-medium)` like every other text-bearing component
  instead of inheriting the page font (UA serif on hosts that don't set one).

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

### Patch Changes

- 36f2c6c: Checkbox checkmark glyph now binds its ink via `color` + `border: solid currentColor` instead of a direct token binding on `border` — semantically honest under D46 scopes, byte-identical rendering.

## 0.5.0

### Minor Changes

- b30e35c: New `Dialog` component (D50): modal on the native `<dialog>` top layer —
  controlled `open`/`onClose(reason)`, title/footer slots, width 400|560|720,
  dismissible gate over Esc/backdrop/close-button. First D45 slot contracts:
  `manifest.json` component entries now carry `slots` (authored for Dialog,
  explicit `[]` elsewhere), validated at build. New `--psi-dialog-*` tokens.
  The psi-mcp index passes slot contracts through (`get component:Dialog` returns them).
- 3a753a5: New `Field` component (D49): labeled form-row wrapper — label above, one
  message line below (error replaces description, aria-live), fieldset/legend
  group mode. Input and Select now consume FieldContext when wrapped:
  id/aria-describedby/aria-invalid/required are wired automatically (additive —
  standalone behavior unchanged). New `--psi-field-*` component tokens.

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

## 0.3.0

### Minor Changes

- b7b2a1e: D42 — the design system is now **Psi (Ψ)**. BREAKING (0.x minor per semver):

  - Packages renamed: `@handamade/tokens` → `@handamade/psi-tokens`, `@handamade/react` → `@handamade/psi-react`.
  - CSS API renamed: `--ds-*` → `--psi-*` custom properties, `.ds-*` → `.psi-*` utility classes, `data-ds-theme` → `data-psi-theme`, cascade layers `ds.*` → `psi.*`.

  Migration is mechanical: update the two dependency names, then string-replace `--ds-` → `--psi-`, `.ds-` → `.psi-`, and `data-ds-theme` → `data-psi-theme`. No token values, variants, or component APIs changed.

## 0.2.0

### Minor Changes

- fe67817: Site-scale & portfolio readiness (D27–D37): dark-first customer brands + ember
  theme; font roles (sans/serif/mono/display) with brand assignment; fluid
  display tier; serif/mono combos; motion tokens with reduced-motion zeroing;
  layout tokens (container, gutter, breakpoints export, z-index) + .ds-container;
  hairline/scrim alphas; Button href + outline variant + --ds-button-font; Card,
  NavBar, AspectRatio; media-tint recipe; arrow + social icons.

### Patch Changes

- Updated dependencies [fe67817]
  - @handamade/tokens@0.2.0

## 0.1.0

### Minor Changes

- 8c10d4b: AI-readability remediation: component-token layer, pixel-true typography, contrast gate hardening, palette scoping/theme registry, Figma parity, and AI-facing artifacts.

  **@handamade/tokens**

  - Added a component-token layer (`dist/components/*.vars.css` + `dist/components.css`) providing per-component CSS custom properties (button, input, select, checkbox, switch, tag, tooltip) derived from the semantic token layer.
  - Typography combos are now pixel-true, single-property `font` shorthands named `{size}-{lineHeight}-{weight}`. **Migration:** the old `--ds-text-{xs|sm|base|lg|...}-*` variables are replaced by `--ds-text-{size}-{lh}-{weight}` (e.g. `--ds-text-14-20-regular`). Update any consumers referencing the old scale names.
  - Hardened the contrast gate: checks now run over explicit component/label pairs (not just raw foreground/background combinations) and composite alpha colors against their actual backdrop in sRGB before evaluating contrast, closing gaps where translucent tokens previously passed incorrectly.
  - Gamut-clamping now emits explicit `GAMUT WARNING` diagnostics (theme, token, ΔE, clamped hex) during build instead of silently clamping out-of-gamut OKLCH values — surfaced for light, dark, and acme.
  - Packaging fixes: corrected `exports`/`files` so `dist/resolved/*`, `dist/dtcg/*`, `dist/components/*`, `dist/types/index.d.ts`, and `dist/guidance.json` are all resolvable by consumers.
  - Figma plugin parity: alpha channel support, number-valued variables, and text style generation now match the CSS output.
  - Added palette scoping and a customer theme registry so per-customer themes (e.g. `acme`) can be layered without leaking into the base semantic palette.
  - New AI-facing build artifacts: `guidance.json` (machine-readable usage guidance), DTCG-format token exports (`dist/dtcg/*.json`), a component `manifest.json`, generated per-component `docs/*.md`, and `llms.txt` files at the repo and package roots.

  **@handamade/react**

  - Consumes the new component-token layer and pixel-true typography variables.
  - Tooltip accessibility fixes (keyboard/focus and ARIA behavior).
  - Ships `manifest.json` and generated `docs/*.md` alongside the existing `dist/{index.js,styles.css,index.d.ts}` for AI/agent consumption.

  Storybook's token-docs pages (Color/Spacing/Typography) now read the active toolbar theme via Storybook globals, so the Color Tokens table shows swatches and hex values for the selected theme (light/dark/acme) instead of always showing light.

### Patch Changes

- Updated dependencies [8c10d4b]
  - @handamade/tokens@0.1.0
