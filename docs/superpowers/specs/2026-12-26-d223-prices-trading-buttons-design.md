# Prices and trading buttons (D223)

Date: 2026-12-26. Status: **Implemented** on branch `claude/charming-benz-cc92c5`.

A price drawn the way a dealing screen draws it, a button that holds one with a
label over it, buy and sell buttons, and a chosen card without its check mark.
The owner approved the scope; the defaults below are this spec's.

D223 was checked free on `main` and every remote branch at spec time.

## What was there

- `useFormat` writes a rate as one run of text (D187). Nothing draws the two
  digits a trader reads larger than the rest, so an app cut the text itself, and
  a screen reader heard the pieces: "one point zero eight, fifty-one, two".
- `Button` ends a wrapped label in an ellipsis (D98, D206). It has one line and a
  fixed height, so a tile with "Sell" over a price was a `<button>` of the app's.
- D194 gave buy and sell their colours in a table's cells and kept them off
  buttons: solid blue and red fills are close to `accent` and `danger`.
- A chosen `Card` always draws its check mark and keeps room for it (D206). On a
  small tile that corner belongs to something else.

## Decisions

### D223: A price is one number to a listener and three sizes to a reader. A button has a caption line, and `buy` and `sell` as tinted variants. A chosen card may trade its mark for a thicker edge

#### 1. `Price`

```tsx
<Price value="1.08512" decimals={5} />
<Price value={154.327} decimals={3} move="up" />
<Price value={null} decimals={5} />
<Price value="1.08512" decimals={5} stale />
```

- **Where the large digits are**: `pipDecimals`, the decimal place of the second
  large digit. The digits after it are raised, the ones before are small. By
  default it is the last even place, which is the market's convention for pairs
  with 5, 4, 3 and 2 decimals: 4, 4, 2 and 2. The two digits can stand on both
  sides of the decimal mark (`4,520.5` with `pipDecimals={0}` is 20 large and .5
  raised).
- **Digits are exact.** Zeros are added up to `decimals`; nothing is rounded or
  dropped. More decimals than that are all shown, raised, and warn in
  development: rounding is the market's rule, so it is the app's. A string keeps
  what a JavaScript number cannot.
- **Locale**: the marks, digits and grouping of `PsiProvider formats`, as a
  `rate` has them, with D187's minus (U+2212), "—" for a missing value and "–"
  for one that is not a number.
- **One number to a screen reader**: the drawn part is `aria-hidden`, beside
  hidden text with the whole number, then ", up" or ", down" and ", out of date".
  A missing price says "No price". The words come from `PsiProvider words.Price`.
  It is never a live region: a wall of prices would never stop talking.
- **`move`**, `"up"`, `"down"` or `null`: a small triangle before the figures and
  D194's ink, so it follows the app's direction preset. `null` keeps the
  triangle's room, so a price that starts to move does not shift. It is the last
  move, which the app knows and the part does not.
- **`stale`**: the secondary ink and a dashed line under the figures (dashes are
  what D193 marks an unsettled thing with), and no direction colour. The line
  takes no room.
- **Struck** content (D173) strikes the figures with one drawn line: a text line
  would run under the small digits, which stand lower.
- **`size`** 18, 24 or 30, the large digits' px. 24 by default, 18 in compact
  density. The others take 12, 14 and 16. Figures have equal widths, and the
  drawing runs left to right in a right-to-left page.
- **In a `Button`** the figures take the button's ink, which is the only one held
  on its hover and pressed fills. The triangle keeps its colour on a quiet button
  (`neutral`, `neutral-subtle`, `ghost`, `buy`, `sell`) and takes the label's on
  the others.

#### 2. `Button`: `caption`

A small line over the label: `<Button caption="Sell EUR"><Price … /></Button>`.

- **A prop, not a documented pattern.** A pattern has to undo the button's own
  clipping, fixed height and busy rules in the app's CSS, and each is a private
  rule that may change. The prop is one wrapper span.
- With it the button is as tall as its two lines and at least its `size`.
- **The label under a caption is never cut**, whatever it is: the button does not
  get narrower than it. The caption gives way instead, and ends in an ellipsis
  when the button is narrower (`fill`, or `--psi-button-label-max-width`).
- A `Price` in a one-line button is not cut either.
- The name is both lines, "Sell EUR 1.08512". When the price changes often, the
  docs give the button a steady `aria-label` with the caption's words in it and
  the price as its description.

#### 3. `Button`: `buy` and `sell`

- Two flat variants. They are tinted, not solid: a dealing screen has dozens, and
  solid blue and red are Psi's `accent` and `danger`. D194's reason stands, and
  the words say which is which: a `buy` button's text has to say so.
- Tint: `fill-tint-buy` and `fill-tint-sell` at rest, one and a half times its
  strength hovered and twice pressed. It is a multiple, not a fixed alpha as on
  `accent-subtle`, so a theme that makes the fill solid keeps it solid.
- Label: `fg-buy` and `fg-sell`; 85% of it with `fg-primary` hovered, 55%
  pressed, for the reason D207 gives.
- Focus, disabled, `aria-disabled` and busy are `Button`'s own.
- `IconButton` does not take them: with no words the colour would be the meaning.

#### 4. `Card`: `selectedMark`

`selectedMark={false}` draws no check mark and keeps no room for it. The edge is
then 3px instead of 2, and 4px under the pointer, so it is told from a card at
rest by its thickness as well as its colour. In forced colours, which drop
shadows, the edge is a 3px `Highlight` line. `CardAction` announces the choice as
before. The docs: leave the mark out when the corner holds something else or the
card is a small tile, and on every card of the set.

#### 5. Measured

Lowest over buy and sell in every direction preset, on the page, a Panel, a
hovered row, a selected row and a selected card. Shipped: light, dark, acme,
ember. Generated: 180 (18 hues, 5 chromas, both modes). Canvases: five custom
ones, white, cream, grey, black and navy.

| Pair | Needs | Shipped | Generated | Canvases |
|---|---|---|---|---|
| Label at rest | 4.5 | 5.00 | 5.02 | 4.78 |
| Label hovered, tint 1.5, 85% | 4.5 | 4.78 | 4.98 | 4.72 |
| Label pressed, tint 2, 55% | 4.5 | 4.79 | 5.04 | 4.79 |
| Label pressed, 70% (rejected) | 4.5 | 4.45 | 4.64 | 4.45 |
| Up or down triangle, pressed | 3 | 3.62 | 3.72 | 3.52 |
| Up or down figures, pressed (rejected) | 4.5 | 3.62 | 3.72 | 3.52 |

#### 6. The gate

A `ContrastPair` can now say that its background is drawn at a multiple of its
alpha and its text mixed with another ink, and `checkDirection` holds the table's
passing rows under every preset. Psi's own and generated themes fail on a miss; a
consumer's is warned, as with every market colour (D194), and the message names
the mix. The solver does not
fit colours to them: every theme it was run on passes.

## Left out

- Solid `buy` and `sell`. They can come later under names of their own.
- `Price` as a live region, a flash on change, a spread between two prices.
- `caption` on `IconButton`, or under the label.
