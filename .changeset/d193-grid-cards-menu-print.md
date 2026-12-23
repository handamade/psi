---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

A grid, cards that read their own width, menus that tick a value, and long lists that print whole (D193).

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
