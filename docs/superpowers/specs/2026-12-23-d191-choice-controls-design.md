# Selects, choice controls and right-to-left (D191)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d191-choice-controls-8538a2`.

Small requests about `Combobox`, `Select`, `Checkbox`, `Radio`, `Switch`,
`SegmentedControl`, `Tabs`, the two pagers and `.psi-control`, from limits
discussions, a consumer app's gap ledger and earlier decisions' follow-ups. The
owner approved the scope; the defaults below are this spec's.

D191 was checked free on `main` and every remote branch at spec time.

## What was there

1. **Tags inside a `Combobox` could not be seen in light.** The chip and the
   control paint the same canvas: contrast 1.00 in light and acme, 1.09 in dark
   and ember.
2. **`Combobox multiple` showed a raw value** for a preset the options never held.
   `valueLabel` is for one value.
3. **A `Combobox` disabled while open opened again by itself** when it was enabled.
4. **At size 24 its two buttons were 20 × 22px**, side by side, under the 24 × 24 of
   WCAG 2.5.8.
5. **`Select` with `loading`, uncontrolled, had two known limits** (D156, *As
   built*): with no `defaultValue` it showed a `""` option that was not first,
   where the browser picks the first; and a `form.reset()` after the load lost the
   default if the user had picked something else while it was held.
6. **A label that wraps** centred the box or track on the whole text.
7. **`Switch`'s white thumb** on Ember's accent track measured 2.62. Neither it nor
   the checked track was gated.
8. **`Switch` had no error look.**
9. **`RadioGroup` in a `Field` that is not a group, and `SegmentedControl` in any
   `Field`, had no name and no message.** A `<label for>` names only an input, a
   select, a textarea or a button. The collapsed `SegmentedControl` was named,
   because its `Select` reads the Field, so the name came and went with the width.
10. **In forced colours** the mixed dash, the radio's dot and the whole `Switch`
    vanished: all are backgrounds, which that mode replaces.
11. **Right-to-left:** `Select`'s chevron sat on the text, `Switch`'s thumb slid the
    wrong way, the pagers' chevrons pointed into the page numbers, and the arrow keys
    in `Tabs` and `SegmentedControl` went against their direction.
12. **`.psi-control` with `aria-disabled`** faded its focus ring with the box, to
    1.91:1 in light.
13. **A box moved when it was ticked**, found during the build. The control's baseline
    was its bottom edge while empty and the mark inside it once there was one. In a
    `Table`'s selection cell at 32, 40 and 48 the empty box sat 2.5 to 3px above the
    middle and the mixed one 2px below. `Radio` did the same in a line of text, and
    `Switch` sat above it in both states.
14. **The toast region** was placed by left and right, so `top-end` was the right edge
    in a right-to-left page too.

## Decisions

### D191: the choice controls keep their marks, their names and their direction everywhere

#### 1. `Combobox`

- **Each Tag inside it has a border**, 1px inside its edge, in `--psi-border-neutral`
  (`--psi-combobox-tag-border`): the hairline a `Card` or a `Table` has. The chip's
  text carries the meaning at 4.5:1, so the edge has no 3:1 to meet. It takes no
  room. `Tag` anywhere else is unchanged.
- **`valueLabels`**, `Record<string, string>`, with `multiple` only. The options win
  when they hold the value, and a label the options have shown stays after they stop
  holding it, as with `valueLabel`. A string that changes is taken as new.
- **Disabled closes it for good.** When `disabled` turns on while the list shows, the
  stored open state is reset and `onOpenChange(false)` is called. With `open` set the
  call is a request, as every other close is: a caller that keeps `open` true gets the
  list back when it enables the Combobox. An unfinished single-select edit is
  cancelled: a disabled input gets no blur, which is what settles it otherwise.
- **At size 24 each button has a 24 × 24 hit area** and the two do not overlap. The
  glyphs do not move. The input gives up 3px at its end, or 7px while the clear button
  shows, so that neither area lies over the text.

#### 2. `Select` with `loading`

Both limits of D156 are gone, for an uncontrolled select:

- **Nobody has picked and there is no `defaultValue`:** the list starts where the
  browser would start it. An empty first option ("Choose…", "All") still shows,
  disabled or not, as D156 has it. An empty option further down no longer does.
- **The default stays the default.** When the load ends, `defaultValue`'s option is
  marked as the form's default even if the user has moved on, without changing what is
  selected. `form.reset()` then returns to it.

#### 3. A label that wraps

- The box, circle or track lines up with the **first line**.
- The label is now an inline **grid**, not an inline flex box. Aligning a flex box to
  its start would also move a one-line label to the top of a taller row, such as one
  beside a 32px button, where it is centred today. A grid centres its one row in the
  height it is given and aligns to the start inside that row.
- **One-line labels do not move** where the label is a flex or grid item, in a row of
  any height. In a line of text they do, because of the baseline (section 9).
  A label whose first line is taller than its own line height (a `Tag` in the label)
  is the exception: the box centres on the label's line height.

#### 4. `Switch`

- **`--psi-switch-thumb-fg-checked`**, `--psi-fg-on-accent`: the thumb on the checked
  track. White in light, dark and acme, so nothing changes there; near-black in Ember.
  It is a text-scoped token, so its key says `fg` and the thumb paints in
  `currentColor`, as Checkbox's tick does.
- **Gated.** The thumb on the track at 3, a theme's `componentOverrides` included: it
  is a mark and not text. The track, `fillAccent`, on `bgPrimary` and
  `bgSecondary` at 3. **An app's own theme whose accent is under 3:1 on its page now
  fails its build**, naming the pair: there the checked track cannot be told from the
  page.
- **In error** (`aria-invalid`, from a Field or the caller) the track has a 1px ring in
  `--psi-switch-track-border-error`, `--psi-fg-danger`, with a 2px gap. The gap is
  needed: touching the track the colour measures 1.95 to 2.51 on the resting track and
  1.10 to 2.11 on the checked one; on the page it is 6.31 or more.
- **On and off alike.** Checkbox outlines only an unticked box, because there an error
  means "tick this". A switch takes effect at once, so either position can be the one
  that failed.

#### 5. A name from the `Field`

- One internal helper, `useGroupWiring`, for a control that is a group and not one
  native element. It names the group with `aria-labelledby`, and joins the Field's
  message to its `aria-describedby`.
- **The group keeps its own `id`.** The Field's `id` belongs to the element its
  `<label for>` names. A `RadioGroup` can share a Field with an `Input` ("Last 7 days",
  "Since" and a date), and with the `id` on the group the first of the two would take
  the label from the Input.
- **The Field wins** (D135): its label replaces the control's own `aria-label` or
  `aria-labelledby`. With no label on the Field, the control keeps its own.
- `RadioGroup` in `Field group` is as it was: the fieldset holds the label and the
  message. `SegmentedControl` in `Field group` keeps the name it is given, because
  the legend names the group and not one control in it.
- `SegmentedControl` also takes `aria-invalid` and `aria-required` on its radio group.
  `RadioGroup`'s radios already carry both, so its group does not repeat them.
- **Collapsed, the `Select` is the Field's control** and takes its `id`. The Select is a native element, so the Field's `<label for>` names it, alone:
  the control's `aria-label` or `aria-labelledby` is passed on only when the Field gives
  no name. It takes the control's `aria-describedby`, `aria-invalid` and
  `aria-required` in every case; they were dropped before. In `Field group` it takes
  only the error, as the pill does.
- `SegmentedControl` may now sit in a `Field`. This changes D132's "never sits in a
  Field". It still submits nothing: a value the browser submits is a `RadioGroup`.
- As the tab list of a `Tabs` it takes nothing from a Field.
- `psi check` no longer asks for an `aria-label` on a `SegmentedControl` that a Field
  names.

#### 6. Forced colours

- The dash and the dot are painted in `CanvasText`. The tick was a border and stays.
- The `Switch`'s track has an edge in the system's colour, `Highlight` fill when on,
  and a thumb in `CanvasText`, or `HighlightText` when on.

#### 7. Right-to-left

- `Select`'s chevron is placed from the left under `:dir(rtl)`. The five sizes now set
  one offset and the position is written once per direction.
- `Switch`'s thumb uses `inset-inline-start`.
- `Pagination`'s and `CursorPagination`'s chevrons mirror under `:dir(rtl)`.
- `useTabsKeyboard` swaps Left and Right when the list computes to right-to-left. Up,
  Down, Home and End do not change.
- The toast region is placed by its logical edges.
- **Left-to-right pixels do not change.**

#### 8. `.psi-control` with `aria-disabled`

At 0.7 opacity while it shows its focus ring, not 0.4: `Button`'s rule from D179. The
ring then measures 3.36 (light) or more on the page and 3.53 or more on a panel.

#### 9. One baseline in every state

The mark holds a zero-width space, so its baseline is that of a line of the label's own
text, centred on it, whatever is drawn inside. A box, circle or track is then level with
the text beside it and in the middle of a table cell, empty, ticked or mixed, and without
a rule in `Table`. **A line that holds one gets shorter:** a 20px line was 24 with an empty
Checkbox and 25 with a Switch, and is 20. A Field with its label beside the control
aligns by baseline too, so there the row is 20 as well and the label moves up 3 to 5px. Labels that are flex or grid items do not move: a baseline is not read there.

## Measured

From the resolved tokens, with the gate's own functions:

| Pair | light | dark | acme | ember |
|---|---|---|---|---|
| white on the checked track | 5.02 | 5.02 | 5.36 | **2.62** |
| `fgOnAccent` on the checked track | 5.02 | 5.02 | 5.36 | 7.63 |
| checked track on `bgPrimary` | 4.35 | 3.91 | 4.77 | 7.55 |
| checked track on `bgSecondary` | 4.75 | 3.59 | 5.20 | 7.40 |
| chip on the Combobox | 1.00 | 1.09 | 1.00 | 1.09 |
| chip border on the Combobox | 1.32 | 1.41 | 1.32 | 1.42 |
| `fgDanger` on `bgPrimary` | 6.31 | 8.27 | 6.47 | 8.32 |
| `fgDanger` on the resting track | 1.95 | 2.51 | 1.96 | 2.44 |
| `fgDanger` on the checked track | 1.45 | 2.11 | 1.36 | 1.10 |
| `.psi-control` ring at 0.4 on the page | 1.91 | 2.29 | 2.15 | 2.19 |
| `.psi-control` ring at 0.7 on the page | 3.36 | 4.72 | 4.05 | 4.53 |

## Not in this decision

- Compact density for these controls (D196), and other forced-colour and contrast
  faults (D197), such as `Select`'s chevron and a Combobox's Tags in forced colours.
- `Menu`'s corners in right-to-left (D193).
- A label click that moves focus into a `RadioGroup` or `SegmentedControl`.

## Verification

- Unit: `valueLabels`, the disabled reset, both loading limits, the Field wiring in
  each form, the arrow keys, the gate.
- In a browser (`choice-controls.interaction.spec.ts`): the hit areas, the first line,
  one-line labels against the old layout, forced colours by pixel, right-to-left
  positions, the ring's contrast.
- `vr`: the stories whose pixels must change are a Combobox with Tags, `Switch` in
  Ember and in error, a selectable `Table`, and a `RadioGroup`, `Checkbox` or
  `Switch` in a line of text or beside its label in a `Field`. Any other changed baseline is a defect.
