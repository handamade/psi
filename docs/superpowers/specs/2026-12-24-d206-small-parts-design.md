# Small parts (D206)

Date: 2026-12-24. Status: **Implemented** on branch `claude/gallant-wozniak-0828f0`.

A chip that can be selected, a general divider, buttons joined into one group, a
full-width button with named places for its icons, and a card that can be
selected or pressed as a whole. The owner approved the scope; the defaults below
are this spec's.

D206 was checked free on `main` and every remote branch at spec time.

## What was there

- `Tag` is a passive label. `SegmentedControl` is exactly one of two to four,
  always one. `CheckboxGroup` and `RadioGroup` are form values. `Combobox
  multiple` is for a long list. None is a row of quick filters where nothing need
  be on, so apps put `aria-pressed` on small Buttons and marked it by colour.
- `MenuSeparator` draws a line in a menu only. Elsewhere apps wrote a border.
- `Button` takes icons as children, and only a label the app wraps in a `<span>`
  gets the end icon's inset (D85). It had no full width.
- `Card` says in its docs that it is not clickable. Apps wrapped it in a link,
  which puts every word of the card in the link's name and allows no control in
  it, or gave it an `onClick`, which no keyboard reaches.

## Decisions

### D206: Five small parts. State is a real native state, marked by a shape as well as a colour; a card is pressed through one real control inside it

#### 1. `Chip` and `ChipGroup`

```tsx
<ChipGroup aria-label="Status" multiple defaultValue={["open"]}>
  <Chip value="open">Open</Chip>
  <Chip value="paid">Paid <Count value={12} /></Chip>
</ChipGroup>
```

- **`Chip`** is always `<button type="button" aria-pressed>`. Alone:
  `selected`, `defaultSelected`, `onSelectedChange`. In a group: `value`, and the
  group holds the state. `size` 24, 32, 40 or 48, 32 by default and 24 in compact
  density. `disabled`, and `aria-disabled` that keeps focus, as on `Button`.
- **`ChipGroup`** is `role="group"`, a row that wraps, 8px apart. One value by
  default (`string | null`), and pressing the chosen chip clears it. `multiple`
  makes it a `string[]`, with `CheckboxGroup`'s rules: a new value goes at the
  end, one no chip shows is kept. `disabled` and `size` reach every chip. A Field
  names it, as it does `CheckboxGroup`.
- **Toggle buttons, in both forms.** A radio cannot be cleared by a second press
  and moves with the arrow keys; `aria-pressed` is true of both forms. Each chip
  is its own tab stop. A filter acts at once, so nothing is submitted with a form.
- **Look.** A pill. Off: `fg-secondary` text and a `border-strong` edge, as
  outline Button's. On: accent text, an accent tint, a `fill-accent` edge and a
  check mark before the label. The check mark is what does not depend on colour.
  Its room comes out of the padding, so a chip keeps its width and the row never
  moves.
- **Tint.** Half of `fill-tint-accent` at rest, three quarters on hover, all of
  it pressed. Forced colours: `Highlight`, and the check mark stays.

#### 2. `Divider`

An `<hr>`, `orientation="horizontal"` or `"vertical"`. `decorative` takes it out
of the accessibility tree, for a line that only repeats what spacing or headings
say. It has no margin: the parent's gap spaces it, as it does every Psi part. The
line is `border-faint`, `Card`'s and `Panel`'s. A vertical one is as tall as its
row, 16px at least. `MenuSeparator` stays for menus.

#### 3. `ButtonGroup`

`role="group"` with a name, for buttons that act on one thing. It takes `Button`,
`IconButton`, `CopyButton`, `FileTrigger`, and a `Menu`, `Popover` or `Tooltip`
around one, so a split button is a `Button` beside a `Menu`. Inner corners are
square and a line in the label's own colour at 24% stands between two buttons, so
no variant needs a token of its own; an outline button gives up its inner edges, so there is one line between two buttons whatever their variants. `fill`
gives the group its container's width, which the Buttons share evenly; an
IconButton stays square.

Each button keeps its own `variant` and `size`. A row does not wrap. It is for
actions: a choice is `SegmentedControl` or `ChipGroup`. Left out: a vertical
group.

#### 4. `Button`

- `fill`: its container's width, the word `SegmentedControl` and `Tabs` use. A
  long label ends in an ellipsis instead of leaving the button.
- `iconStart` and `iconEnd`: logical, so they follow the reading direction. Button
  wraps the label itself, so both get D55's and D85's insets, D97's size and
  D184's busy rules. An icon as a child still works. IconButton is still the
  button that has only an icon.

#### 5. `Card` and `CardAction`

```tsx
<Card>
  <Text as="h3"><CardAction href="/plans/pro">Pro</CardAction></Text>
  <Text>For teams.</Text>
  <Button>Compare</Button>
</Card>
```

- **`CardAction`** is the card's one link or button, around its title. With
  `href`, `<a>`; with `onClick`, `<button type="button">`; with neither and one
  element inside, that element, the app's router link, cloned as `Link` does. An
  `::after` stretches it over the card. The name is the title, not the whole
  card, and the other controls in the card lie above it and work. Positioned
  content, such as a `StatusTag`, lies under it. A table or a `ScrollRegion` comes
  up whole, because it has to scroll, so it is not part of the press.
- **With D203 and D204 in the tree** (found when the branches met): the box of a
  text, number or date field, a `Combobox`, a `Calendar` and a `TabList` come up
  whole too, because a press between their parts went to the card, and the arrow
  over a tab list lay under it. A `TabPanel` is never part of the press; it was
  one only while it held no control. What a popover holds is left alone: raised
  days of a calendar covered each other's focus ring.
- **Why a part and not `href` on `Card`.** Card cannot know which of its children
  is the name, and a link around it forbids controls inside.
- The focus ring is drawn around the card. Hover and press take
  `fill-neutral3` and `fill-neutral4`; `hoverLift` still works with it. Text under
  the cover cannot be selected with the mouse.
- **`selected`** on `Card`, a boolean. On: a `fill-accent` edge 2px wide, half the
  accent tint and a check mark in the top corner at the end side. `CardAction`
  announces it: a button is `aria-pressed`, a link `aria-current="true"`. A card
  whose own `Checkbox` or `Radio` says it needs no `CardAction`. A selected card
  that holds none of these warns in development, because nothing would announce
  it.
- **The tint does not deepen on hover or press; the edge grows to 3px.** A card
  holds any text and any `Tag`, and on the full tint a success Tag reads 4.31.
- The check mark's room is kept in the first line of a body without `media` as
  soon as `selected` is a boolean, so choosing a card moves nothing.
- Forced colours: a `Highlight` edge and check mark.
- Left out: a card that is a `Radio` over its whole surface.

#### 6. Measured

Every shipped theme (light, dark, acme, ember), and 180 generated ones (18 hues,
5 chromas, both modes).

| Pair | Needs | Shipped, lowest | Generated, lowest |
|---|---|---|---|
| Chip label, half tint, on the page | 4.5 | 5.63 | 5.31 |
| Chip label, three quarters | 4.5 | 5.36 | 5.09 |
| Chip label, all of it | 4.5 | 5.11 | 4.89 |
| Any status text or subtle Tag, half tint, on the page | 4.5 | 4.70 | 4.51 |
| The same, all of the tint (rejected) | 4.5 | 4.30 | 4.17 |
| The same, card hovered (`fill-neutral3`) | 4.5 | 4.85 | 4.32 |
| The same, card pressed (`fill-neutral4`) | 4.5 | 4.65 | 3.99 |
| Selected edge against the page | 3 | 3.91 | 3.50 |
| Selected edge against a Panel | 3 | 3.59 | 3.23 |
| Check mark on `fill-accent` | 4.5 | 5.02 | 4.67 |

The two rows below 4.5 are status text in a dark generated theme, which those
themes already have on any neutral fill; no new gate stops such a theme. On a
Panel, a selected card reads 5.08 in the shipped themes and 4.30 in the lowest
generated one, for the same reason.

#### 7. The MCP overview

`search("")` may answer with 6,000 characters. The five names of this decision
join the six of D203 and D204 there: 98 components with the charts. Words were
enough again: `statusVariants`, `fonts` and `motion` lost a few, and `component:*`
says only `get component:<Name>`. The limit is as it was, and every name is still
written in full. Every pattern keeps at least 25 characters of its own words, and
16 up to 34 patterns, one more than the test asks. If words no longer do for a
later component: the space after each comma in the list of names is 97 characters
that no name needs.

## Not in this decision

- A chip that can be removed, a chip with an icon prop, dragging.
- A vertical ButtonGroup, a divider with a label in it.
