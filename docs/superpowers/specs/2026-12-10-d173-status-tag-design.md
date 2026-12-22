# `StatusTag`: a status shown by word, shape and colour, and subtle status labels that pass AA in table rows (D173)

Date: 2026-12-10. Status: **Approved design** (2026-12-10), on the branch of its PR.

D173 was free on 2026-12-10 and again on 2026-12-22, when this was built. D169 (table toolbar) is claimed by an unmerged
spec in PR #261, D170 (SegmentedControl overflow) and D171 (split panes) are on
`origin/main`, and D172 (Table rerender, #262) merged on 2026-12-10. **Check it
again when the PR merges.**

## Why

A consumer app shows the result of a check on every row of a log table: one
of three outcomes, a pass, a pass kept under watch, and a refusal. Its screens
show that outcome three different ways today, by colour and word only, and two
of them disagree on the colour of the middle outcome. An earlier review there
ruled that no status mark may carry its state by colour alone, and that the
shapes are always on for every user.

Psi has the pieces but not the component:

- **`Tag`** has `success`, `warning` and `danger` variants and a `subtle`
  tint, but no shape. An icon can go in as a child, so every app picks its own,
  or none.
- **Toast, Banner and InlineAlert** share the `StatusVariant` axis
  (`neutral | success | warning | danger`, D64, D86) and `statusIcons`, drawn
  at 20px beside a sentence. At 12px, inside a tag, a check, an exclamation mark
  and an alert circle are told apart by their inner mark only, which blurs.
- **A subtle status `Tag` fails AA inside a table row** in the light theme.
  The gate measures tint labels over `bgPrimary` only; `Table` puts rows on
  `bgSecondary`, `row-bg-hover` (`fillNeutral3`) and `row-bg-selected`
  (`fillTintAccent`). Measured on `bc3684e`, label against its tint
  composited onto the row:

  | Subtle label | Row at rest | Hovered row | Selected row |
  | --- | --- | --- | --- |
  | success, light | 4.93 | **4.29** | **4.13** |
  | warning, light | 5.29 | 4.63 | **4.44** |
  | danger, light | 5.50 | 4.80 | 4.59 |
  | success, dark | 6.68 | 6.14 | 5.05 |
  | warning, dark | 6.19 | 5.71 | 4.67 |
  | danger, dark | 5.99 | 5.53 | 4.54 |

  A status in a table is exactly where a tag is read most.

## Options

1. **`Tag` plus an icon child, documented.** No new API, but nothing makes an
   app use a shape, or the same shape, and the contrast gap stays.
2. **A `status` prop on `Tag`.** Mixes two axes on one component: `variant`
   includes `accent`, which is not a status, and `variant="accent"
   status="danger"` would have to be refused at runtime.
3. **A separate `StatusTag` on the `StatusVariant` axis, with its own shapes
   (chosen).** `Tag` keeps its job (a label, a category, a removable chip), and
   a status gets one fixed form everywhere.

## Decisions

### D173: `StatusTag` shows a status by word, shape and colour; status labels on a tint are gated over every table row

**API.**

```tsx
<StatusTag status="success">Passed</StatusTag>
<StatusTag status="warning" size={20}>Under watch</StatusTag>
<StatusTag status="danger" subtle={false}>Refused</StatusTag>
<StatusTag status="success" glyph={false}>Passed</StatusTag>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `status` | `"neutral" \| "success" \| "warning" \| "danger"` | required | The `StatusVariant` axis. No `accent`: it is not a status |
| `subtle` | `boolean` | `true` | Tinted, for tables and lists. `false` is the solid fill, for one prominent status |
| `size` | `20 \| 24` | `24` | Pixel-true. 20 for dense tables |
| `glyph` | `boolean` | `true` | The status shape before the word. `false` gives the same tag without it; the word still carries the status, so WCAG 1.4.1 holds either way |
| `statusLabel` | `string \| null` | `null` | A visually hidden word before the label, as D83. Off by default, because the visible word already names the status |
| `struck` | `boolean` | `false` | As `Tag` (D153): no longer current, with its hidden word `struckLabel` |

No `onDismiss`: a status is read, not removed. The element is a `<span>` with
`data-psi-status-tag`, `data-status`, and `data-subtle` / `data-struck` /
`data-glyph` when set, the stable hooks for tests, as `Tag`'s.

**Shapes.** The outline differs, not only the mark, so a status still reads at
12px. Drawn in a 16-unit box, sized 12px at `size={24}` and 10px at 20,
`aria-hidden`:

| Status | Outline | Mark |
| --- | --- | --- |
| `success` | Filled circle | Check |
| `warning` | Filled triangle | ! |
| `danger` | Filled diamond | × |
| `neutral` | Dashed ring | None |

The outline is drawn in the label's ink (`--psi-status-tag-*-glyph`); the mark
is cut out in the surface colour (`bgPrimary` on a tint, the fill on solid).
The shapes are exported on their own as **`StatusGlyph`** (`status`, `size` in
px, default `12`), so a lamp, a legend or a chart marker can draw the same
shape without a tag. `statusIcons` stays as it is for Toast, Banner and
InlineAlert, at 20px beside a sentence.

**Tokens.** `packages/tokens/src/components/status-tag.ts` adds
`--psi-status-tag-{status}[-subtle]-{bg,fg,glyph}`, each an alias:

| Token | Subtle | Solid |
| --- | --- | --- |
| `-bg` | `fill-tint-{status}` | `fill-{status}` |
| `-fg`, `-glyph` | `fg-{status}-on-tint` (new, below) | `fg-static-white`; `fg-static-black` on warning (D22) |
| neutral | `fill-neutral2` / `fg-secondary` | `fill-neutral3` / `fg-primary` |

**The contrast fix.** Three new semantic tokens,
`fgSuccessOnTint`, `fgWarningOnTint`, `fgDangerOnTint`, the label ink for a
status on its own tint: the same hue and chroma cap as `fg{Status}`, with its
own lightness. In light, `l: set(0.45)`; in dark, a `ref` to `fg{Status}`,
which already passes. The tint itself does not move, so no surface changes.
Measured with the tint unchanged:

| Label at L 0.45, light | Row at rest | Hovered row | Selected row |
| --- | --- | --- | --- |
| success | 5.57 | 4.84 | 4.66 |
| warning | 6.04 | 5.29 | 5.07 |
| danger | 6.17 | 5.40 | 5.16 |

0.45 is the starting value; the gate's sweep over every derivable theme sets
the final one, as D106 did for `borderControl`.

**`Tag` takes the fix too.** `--psi-tag-{success,warning,danger}-subtle-fg`
re-point to the `-on-tint` tokens, so a plain subtle `Tag` stops failing in
table rows as well. Its look changes slightly (labels 0.03 darker in light), so
every story with a subtle status `Tag` gets a new baseline from CI's render
(D89), and the changeset says so. It is not breaking: no prop or name changes.

**Gate.** `wcagAAPairs` gains each status `-on-tint` label against its tint
composited onto `bgPrimary`, `bgSecondary`, `fillNeutral3` and
`fillTintAccent`-over-`bgSecondary`, at 4.5. `nonTextPairs` gains each glyph
outline against its tag background, at 3 (WCAG 1.4.11). Every theme, customer
themes included, runs through the same gate, so a brand whose hue cannot reach
4.5 at 0.45 fails the build rather than shipping.

## Added when built (2026-12-22)

Re-measured with a script on `03b3de83`: the tables above hold to 0.01 (the
script reads success at 4.85 and 4.67 over a hovered and a selected row).
Building it changed five details and took in seven small fixes to `Tag` and to
struck text.

### Changes to the design above

1. **Dark `fg{Status}OnTint` is a formula, not a `ref`.** The shipped dark
   themes render the same colour either way. A theme made by `deriveTheme` does
   not: it solves `fg{Status}` to 4.5 on the page and no further, so a `ref`
   drops to 4.00 on a row at rest, 3.70 hovered and 3.27 selected, and every
   derived dark theme would fail the new gate. With `slot.{status}`,
   `l: set(0.75)` and the chroma cap the shipped `fg{Status}` has, the worst
   derived dark pair is 5.21.
2. **Light stays at `l: set(0.45)`.** The sweep (hue every 5°, five chroma
   words, both modes) puts the worst light pair at 4.60, success on a selected
   row. The chroma caps are each hue's in-gamut maximum at 0.45 (0.1112, 0.0949,
   0.1824), as D39 did at 0.48, so the build warns of no clamping. `acme`
   carries its own three caps, as it does for `fg{Status}`.
3. **A custom theme's inks are solved, not refused.** The design had a theme
   that misses 4.5 at 0.45 fail its build. Measured over white to grey pages and
   Panels, 1028 of 1780 themes that build today would have stopped building: a
   white page with a `#e5e7eb` Panel reads 4.22. A fixed 0.40 would pass them
   all and darken every shipped label by 0.08 to do it. So `mergeCustomerTheme`
   moves a failing ink by hundredths, darker on a light base and lighter on a
   dark one, until it clears 4.5 on that theme's own surfaces, as chart series
   are solved (D162). A theme that passes keeps 0.45, an ink the theme sets
   itself is left alone, and the gate still judges the result. A theme that sets
   its own `fg{Status}` keeps that colour on its tags: exactly, when it passes,
   else its hue at the lightness that does. CSS that sets `--psi-fg-{status}`
   directly no longer reaches a subtle tag, so `Tag`'s page says to set the
   `-on-tint` token too.
4. **A shape's mark is a real hole**, not a second colour: one path with an
   even-odd fill. On a tint it shows the tint, on a solid tag the fill, and
   under a lone `StatusGlyph` whatever is behind it, so there is no mark token
   to keep in step. Forced colours need one rule: a browser does not force the
   colour of an svg that sets its own, so the shape opts back in.

5. **The word gives the tag its baseline.** By default the shape would, as the
   first flex item, and the tag sat 2px high beside text.

A pair in the gate can now name the surfaces under a translucent background
(`over`, topmost first; `bgPrimary` when absent), and a failure names them.

### Defaults chosen

- `StatusGlyph` alone takes the subtle ink of its status
  (`--psi-status-tag-{status}-subtle-glyph`), which reads on the page and on a
  Panel. It is always `aria-hidden`: put the word beside it.
- Both sizes use the 12/16 medium text. A 20px tag has 6px of side padding, a
  24px one 8px.
- `struck` puts its hidden word before `statusLabel`.
- `StatusTag` does not follow `data-psi-density` (D174), as `Tag` does not: set
  `size={20}` in a compact region, whose table rows are 24px.
- Its text can be selected, unlike `Tag`'s: a status is copied with its row.

### Small fixes to `Tag` and struck text

- **`Tag` renders the label's `id` only with a dismiss button**, the one reader
  of it. Two equal trees now serialise alike.
- **`.psi-struck` on a container reaches the labels inside it.** A line does not
  enter an inline-flex box, so a struck row or `<dd>` struck everything but its
  tags. `Tag`, `StatusTag` and `Count` now draw the line themselves inside a
  `.psi-struck`. Buttons do not, nor a `Tag` or `Count` inside one, on purpose:
  an action in a struck group still works. This changes what a `Tag` inside a struck container looks like, so its
  page carries a `Changed in 0.46.0` note.
- **A struck value has a test hook everywhere.** `Text struck` and
  `DescriptionItem struck` carry `data-struck`, as `Tag` does. The docs say to
  read that and not the computed style: the rule sits in a cascade layer, which
  jsdom does not compute. On a struck `Tag` the label's `psi-struck` class is
  public too.
- **The `Text` page says what `.psi-struck` sets** (the line, its thickness from
  the font, its colour from the text). There is no line-only form:
  `struckLabel={null}` already drops the word.
- **`DescriptionItem` takes `struck` and `struckLabel`**, which strike the `<dd>`
  and leave the term.
- **A dismiss button's place in the Tab order travels by an internal context**,
  so `Combobox` no longer sets `tabIndex` from an effect on every render. No
  public prop: a lone `Tag`'s button must stay a tab stop.
- **The 24px dismiss target ends at the tag's edge.** It was centred on the icon
  and reached 2px past, enough to give an `overflow: auto` container a scrollbar.
  Its other end now overlaps the label's last 2px; a narrower box would fall
  under WCAG 2.5.8's 24px, and a wider gap would resize every dismissible tag.
- **Guidance has a status family.** `guidance.json` gains `statusVariants`, and
  a component whose variants include `success` (`Tag`, `Banner`, `InlineAlert`,
  `Toast`), or that takes `status`, prints those meanings. There `danger` means
  failed, contradictory or blocking. The rule that `danger` is for destructive
  actions now names the action components only.

## Tests and gates

- `StatusTag.test.tsx`: each status renders its glyph and `data-status`;
  `glyph={false}` renders none; `subtle={false}` and `size={20}`; `statusLabel`
  string, null and default; `struck`; the glyph is `aria-hidden`; the accessible
  text is the label alone by default.
- `StatusGlyph.test.tsx`: the four outlines differ with colour stripped.
- Axe over every status × subtle × size × glyph.
- Token build: the new pairs pass in light, dark, acme and ember.
- Stories `StatusTag/Statuses`, `Sizes`, `InTable` (rest, hover, selected rows);
  baselines from CI. Every subtle `Tag` story re-baselined from CI.
- Docs: the component page and JSDoc (manifest, MCP `get`), guidance
  (`StatusTag` for a status, `Tag` for a label or category), the docs specimen,
  `llms.txt` and README counts (`check-docs-drift`), a minor changeset.
- All five gates: `pnpm build && node tools/check-docs-drift.mjs && pnpm test
  && pnpm lint && pnpm --dir apps/site build && pnpm test:site`, and `vr` in CI.

## Out of scope

- How a consumer maps its own outcomes onto the four statuses. Psi knows
  statuses, not outcomes.
- An `accent` or `info` status. `Tag` stays the place for a label that is not a
  status.
- Changing `statusIcons` in Toast, Banner and InlineAlert.
