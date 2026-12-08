# `SegmentedControl` overflow: trailing segments move into a More menu (D170)

Date: 2026-12-08. Status: **Approved design** (option A below, opt-in), on
the branch of its PR.

D170 was free on 2026-12-08. D168 is claimed by the unmerged
`d168-vr-shards` spec and D169 by an unmerged table-toolbar spec outside
`origin`. **Check it again when the PR merges.**

## Why

`SegmentedControl` (D132) never wraps. When its container is narrower than
its labels, every segment shrinks together and every label truncates. D132
measured it: four one-word labels at size 40 already truncate at 288px on CI's
font, and four two-word labels (`Last 7 days | Last 30 days | This quarter |
All time`, 390px at size 32) truncate on any phone. A row of four `Last 3…`
stubs makes every option unreadable at once, the selected one included, and
`fill` only shares the shortage.

## Options

- **A. Priority+ with a More menu.** Trailing segments move, one at a time,
  into a menu behind a More button at the end of the pill. Keeps one-click
  switching for as many options as fit. Most code: measurement, a second Tab
  stop, a menu, and a radio-checked menu item `Menu` did not have.
- **B. Collapse the whole control into a menu button** when the segments do
  not fit. Half of A's logic, but at a width where three of four fit you lose
  all four.
- **C. Scroll horizontally with edge fades.** No affordance on desktop, a
  scrolling pill looks broken, and `TabList` declined overflow scrolling for
  the same reason.
- **D. Stay CSS-only** and step down padding and font before truncating. Buys
  30–50px; two-word labels still truncate.

The user chose **A, opt-in**, with B's collapse as A's floor.

## Decisions

### D170: `SegmentedControl overflow="menu"` moves trailing segments into a More menu; `MenuItem checked` is a menuitemradio

**API.** `overflow?: "truncate" | "menu"`, default `"truncate"`, which is
D132's behaviour unchanged, so this is additive: no existing VR baseline
moves. `moreLabel?: string`, default `"More"`, for localisation, as
`Pagination` has `previousLabel` and `Toast` `dismissLabel`. The 2–4 segment
cap stays: overflow is for narrow containers, not a licence for more options.

**Fit.** Segments keep their order and hide from the end. If the selected one
is hidden, the More button carries its label and the selected look (tint,
accent label, inset ring; `Highlight` in forced colours), so the current value
is always on screen. Reordering to keep the selection visible was rejected:
the order would change under the pointer. Below two shown segments the button
stands alone: one segment beside a More button is not a choice between
segments. With `fill`, a count fits while the equal share holds the widest
shown segment, and a collapsed button takes the whole pill.

**Structure and roles.** A `radiogroup` owns only radios and a `tablist` only
tabs, so the More button sits beside the group, not in it. With `"menu"` the
control renders an outer box (`data-psi-segmented-overflow`) that takes the
container's width, which is what the fit is measured against; inside it the
pill; inside the pill the group (the `radiogroup` or `tablist`, as before) and
the More button. `className` and `style` go on the outer box; the ARIA props,
`ref` and everything else on the group. Hidden segments stay mounted with
`hidden`, so the group owns every radio or tab, and in `Tabs` a hidden tab's
`aria-controls` and its panel's `aria-labelledby` still resolve.

**Name of the button.** "More" plus a chevron, named "More, <group name>".
Carrying a moved selection it shows that label and is named "<label>, More":
the visible text leads (WCAG 2.5.3) and "More" says it opens a menu. Menu adds
`aria-haspopup="menu"`, `aria-expanded` and `aria-controls`.

**Keyboard.** The arrow keys rove the shown segments only and wrap among them;
Home and End go to the first and last shown. While the selection is in the
menu, the first shown enabled segment holds the group's Tab stop. The More
button is the control's second Tab stop. Enter, Space or Arrow Down open the
menu on its first item, Arrow Up on its last (Menu's D102). Choosing an item
selects it and Menu returns focus to the button (D147). Rejected: the button
in the roving set, because arrowing onto it would have to select something,
and radios select on focus.

**Menu items.** `MenuItem` gains `checked?: boolean`. Given, the item is
`role="menuitemradio"` with `aria-checked`, and keeps a 16px column with a
check mark in the checked one, so a set's labels line up. Left out, it is
`role="menuitem"`, as before. The More menu lists the moved segments, all of
them when collapsed, with `checked` on the selected one; a disabled segment is
a disabled item.

**Measurement.** One render shows every segment with nothing shrinking
(`data-measuring`). A layout effect reads each segment's natural width, the
More button's width, and what its chevron adds, caches them, and fits. A
`ResizeObserver` on the outer box re-fits from the cache, so a resize never
measures. The cache is rebuilt when the labels (string labels; Segments must be
direct children), `size`, `fill`, `moreLabel` or `document.fonts` change. Both
run before paint. A server render shows every segment. A segment comes back
only with 4px to spare, so a width on the boundary does not flicker.

## Tests and gates

- `fitSegments.test.ts`: the arithmetic, including a moved selection sizing
  the button, `fill`, the collapse floor and the hysteresis.
- `SegmentedOverflow.test.tsx` with stubbed geometry: segments move and come
  back as the box resizes; moved ones stay in the DOM, hidden; the collapse
  shows the selection; the button's names; the menu lists only moved
  segments as menuitemradio and selects; the Tab stop leaves a moved
  selection; the arrows skip hidden segments; a moved tab keeps its panel;
  `"truncate"` renders as before.
- `MenuItem.test.tsx`: `checked` gives menuitemradio and `aria-checked`, the
  mark only on the checked item, the name stays the label.
- Stories `OverflowMenu` (480 / 320 / 200px, selection shown and moved, fill)
  and `OverflowMenuTabs`. New VR baselines come from CI's render (D89).
  `Narrow` is unchanged, since the default is.
- Docs: the D132 spec's Overflow section, the JSDoc (manifest, docs pages,
  MCP), the a11y notes, the guidance rule, a minor changeset.
