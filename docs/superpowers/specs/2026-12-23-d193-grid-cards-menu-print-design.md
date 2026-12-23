# Grid, cards, menu ticks and printing (D193)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d193-grid-cards-14c194`.

Nine small requests about laying out equal boxes, what a card says at its edge, menus that pick a value, and paper.
The owner approved the scope. D193 was checked free on `main` and every remote branch at spec time.

## What was there

1. **Nothing gives equal columns.** `Stack` is one column, `Toolbar` wraps but each item keeps its own width. The
   `summary-tiles` pattern was a `Toolbar` of `Card`s, so a tile was as wide as its figure (189, 110 and 131px in one
   row) and changed width with it. A consumer app wrote `repeat(auto-fill, minmax(196px, 1fr))` on its own `<ol>`.
2. **No way to write a short row.** The `Tag`, `Button` and `IconButton` examples used a flex `div` with an inline style.
3. **`Text` stops at 18.** A headline figure had to bind `--psi-text-24-32-medium` by hand.
4. **`Card variant="featured"` stacked by the window** (960px), so in a 360px column on a wide screen it stayed side by
   side with a body 132px wide.
5. **`hoverLift` lifted any card,** also one with nothing to press, and a keyboard user saw nothing.
6. **A card's edge is always a solid line.** A consumer app overrode `border-style` for the steps that are not built yet.
7. **A menu that picks a value** had only `role="menuitem"`. The caller drew its own tick and its own 16px slot.
8. **An open `LongList` and a `ScrollRegion` print their 320px box,** and the rest of the content is lost.

## Decisions

### D193: equal boxes, honest cards, menus that tick, and whole lists on paper

#### 1. `Grid`

`<Grid minColumnWidth={240} gap={16} stretch={false} as="div">`

- **As many equal columns as fit,** each at least `minColumnWidth` px, then the next row. Default 240. A container
  narrower than one column gets one column of its own width, so the grid never overflows. It takes all the width its
  parent has, in a `Stack align="start"` too.
- **`gap`** is `Stack`'s: 4, 8, 12, 16, 24 or 32, both ways. Default 16.
- **With fewer items than columns, the items keep their width** and the end of the row stays empty: a filter that leaves
  one card does not blow it up to the page's width. **`stretch`** makes them share the whole row, for two columns of text.
- **Items in a row share a height.**
- **`as="ul"` or `"ol"`** makes it a list, for steps whose order is content. The caller writes the `<li>`s. The markers
  and the indent go, and `role="list"` stays, because Safari drops it from a list without markers. A `Card` or `Panel`
  that is alone in its `<li>` is as tall as the row.

#### 2. `Stack direction="row"`

- **A row that wraps,** with the same gaps, also between its lines. For tags, buttons and other small things.
- **`align` is `center` by default in a row** and still `stretch` in a column: a tag beside a button is not pulled tall.
- `Toolbar` stays the one for filters and controls: it sets their width and can be a form.
- The three examples use it.

#### 3. `Text size={24}` and `summary-tiles`

- 24/32, regular and medium. The type scale had only the medium, so `24-32-regular` joins it: one text style,
  `--psi-text-24-32-regular`.
- The pattern is a `Grid` with 200px columns. Each `Card` holds a `Stack` of a secondary label and a 24 medium figure in
  tabular digits (`psi-tabular`), so a figure that changes does not move.

#### 4. `Card`

- **`featured` stacks below 640px of its own width,** inside its border, through a container query
  (`containerQueries.cardFeatured`). At 640
  the body's text has about 207px. Wide, the layout is as before to the hundredth of a pixel.
- Inline-size containment collapses a box in a parent that fits its content, which is why D176 did not use it for
  messages. Here the query measures an inner element, and the card is a grid whose first column is
  `minmax(0, 640px)`: in such a parent the card asks for 640px, and gives way when there is less. Measured in Chromium:
  642px in a wide one, and never past a 400px window in a grid, a flex row, an inline block or an inline flex box. (A
  containment on the card itself with `contain-intrinsic-inline-size` was tried first: it is also the least the card
  asks for, so a plain grid on a phone overflowed.)
- **`hoverLift` lifts a card that holds a link or a button** in it, or that has a link around it: `a[href]`, or a
  `button` that is not `disabled`. An `aria-disabled` one counts, because a busy `Button` is one for a moment and the
  card would drop under the pointer. It lifts under the pointer, and when the keyboard is on that link or button. On any
  other card it does nothing. The card itself is still not clickable.
- **`edge="dashed"`** draws the edge as dashes, for something planned, missing or empty. It is one axis, the style of the
  line: `"solid"` is the default, a later `"none"` fits it, and a later selected or interactive card changes the
  colour and the width, which this leaves alone. Dashes in the hairline's colour cannot be told from a solid line, so
  a dashed edge has a colour of its own, `--psi-card-border-dashed`, on `borderControl` (3:1). It says nothing to a screen
  reader: say the state in words too.

#### 5. `MenuRadioGroup`, `MenuRadioItem`, `MenuCheckboxItem`

- **`<MenuRadioGroup value onValueChange aria-label>`** with `<MenuRadioItem value>`: `role="group"` and
  `role="menuitemradio"` with `aria-checked`. Controlled, like `Menu`. Name the group when the menu holds more than it.
- **`<MenuCheckboxItem checked onCheckedChange>`**: `role="menuitemcheckbox"`.
- **Choosing one closes the menu,** as `MenuItem` does (`"item-select"`). Choosing the value that is already set closes it
  and calls nothing else, as a native radio does.
- **One 16px slot before the label,** with the tick in it. In a menu that has one such item, `MenuItem` and `MenuText`
  leave the same room, so every label starts on one line. A menu without them looks as before.
- The keyboard is `Menu`'s. The menu still opens on its first item.
- The docs site's own colour-mode menu uses them.

#### 6. Printing

- **A `ScrollRegion` prints all of its content,** with a `maxBlockSize` too. An open `LongList` the same.
- **An open `Dialog` or drawer is as tall as its content** on paper. Without this a whole region inside it pushed the
  buttons off the one sheet it had.
- **An open list leaves out "Show less"** on paper, and the lines at its edges. **A closed list prints as it looks,** its
  "Show 17 more" included: the paper then says that something is missing.

## Out of scope

A steps or journey part, selectable or clickable cards, a card without an edge, submenus, `Menu`'s corners in right to
left, compact density, and printing a `TableContainer` or an `AppShell`.

## Verification

- Unit: props, roles, `aria-checked`, which calls are made and in what order, the CSS rules that jsdom cannot compute.
- In a browser: `grid.interaction.spec.ts` (columns at several widths, no overflow, equal heights, a list);
  `card.interaction.spec.ts` (own width, shrink-to-fit parents, lift by pointer and keyboard, dashes);
  `menu-ticks.interaction.spec.ts` (labels on one line, keyboard, the accessibility tree);
  `print.interaction.spec.ts` (a real PDF from Chromium: every row is in it).
- `vr`: new stories, and the ones that hold `summary-tiles` or `hoverLift`.
