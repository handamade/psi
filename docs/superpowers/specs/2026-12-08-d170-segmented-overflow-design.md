# `SegmentedControl` overflow: the radio group becomes a `Select` when its labels do not fit (D170)

Date: 2026-12-08. Status: **Approved design**, on the branch of its PR.

D170 was free on 2026-12-09. D168 (vr shards) is on `origin/main`, and D169
is claimed by an unmerged table-toolbar spec outside `origin`. **Check it
again when the PR merges.**

## Why

`SegmentedControl` (D132) never wraps. When its container is narrower than
its labels, every segment shrinks together and every label truncates. D132
measured it: four one-word labels at size 40 already truncate at 288px on CI's
font, and four two-word labels (`Last 7 days | Last 30 days | This quarter |
All time`, 390px at size 32) truncate on any phone. A row of four `Last 3…`
stubs makes every option unreadable at once, the selected one included.

## Options

- **A. Priority+ with a More menu.** Trailing segments move, one at a time,
  into a menu behind a More button. Built first on this branch, then dropped:
  - With 2–4 segments, "2 + More" hides half the choices.
  - A screen reader hears a two-option radio group; the rest sit behind a
    second Tab stop, outside the group's arrow keys.
  - Its narrowest form is a menu button, where a native picker serves touch and
    screen readers better.
  - It did solve one concern: the More button carried a hidden selection's
    label, so the value never vanished.
- **B. Segmented control or dropdown, nothing in between.** When the labels
  no longer fit, the whole control becomes a native `Select` of the same
  options. Every choice stays in one control with one Tab stop and the same
  name; it is what iOS and Material do. **Chosen**, as an earlier analysis
  recommended.
- **C. Scroll horizontally with edge fades.** No affordance on desktop, and
  `TabList` declined overflow scrolling for the same reason.
- **D. Stay CSS-only** and step down padding and font before truncating. Buys
  30–50px; two-word labels still truncate.

## Decisions

### D170: `SegmentedControl overflow="select"` turns a radio group whose labels do not fit into a `Select` of the same options

**API.** `overflow?: "truncate" | "select"`, default `"truncate"`, which is
D132's behaviour unchanged, so this is additive: no existing VR baseline
moves.

**Scope.** The radio group only, the setting form. Inside `Tabs` the control is
a tab list, which a `Select` cannot stand in for (it would lose
`aria-controls` and the tab pattern), so it keeps truncating, and development
builds warn.

**When.** Measured against the container, not the screen, so a longer label
or another language still works. The control collapses as soon as the labels'
natural widths stop fitting (with `fill`: the widest label times the count),
and comes back only with 4px to spare, so a width on the boundary does not
flicker.

**The Select.** `Select` at the control's `size`, with the group's
`aria-label` or `aria-labelledby`, the same `value`, and one `<option>` per
segment in order, a disabled segment as a disabled option. A value that
matches no segment shows an empty, unselectable option, as the radio group
selects nothing. Choosing an option calls `onValueChange`. Labels must be text,
since an `<option>` holds only text; a non-text label falls back to the value.

**Structure.** With `"select"` the control renders an outer box
(`data-psi-segmented-overflow`) that takes the container's width, which is
what the fit is measured against. Inside it the radio group, as before, and,
when collapsed, the `Select` in its place; the group stays mounted with
`hidden`, so its segments keep their registration and can be measured again.
`className` and `style` go on the outer box; the ARIA props, `ref` and
everything else on the group. The `Select` is as wide as its longest option,
or the whole box with `fill`.

**Focus.** If focus is inside the control when it switches, it moves to the
`Select`, or back to the segment that holds the group's Tab stop.
The `Select` stays mounted, out of the flow, while the segments are measured
again. It was unmounted for that render until 2026-12-23, so a change of
labels dropped focus to `<body>`, and the switch after it had none to move.

**Measurement.** One render shows every segment with nothing shrinking
(`data-measuring`); a layout effect reads their natural widths, caches them,
and fits. A `ResizeObserver` on the outer box re-fits from the cache, so a
resize never measures. The cache is rebuilt when the labels (Segments must be
direct children), `size`, `fill` or `document.fonts` change. Both run before
paint. A server render shows the radio group.

## Tests and gates

- `fitSegments.test.ts`: the arithmetic, `fill`, and the margin.
- `SegmentedOverflow.test.tsx` with stubbed geometry: the group while the
  labels fit; the Select's options, value, name and disabled option when they
  do not; selecting through it; coming back past the margin; focus following
  the switch; truncating and a warning inside Tabs; `"truncate"` unchanged.
- Story `OverflowSelect` (480 / 320 / 200px, sizes 32 and 24, fill). Its VR
  baselines come from CI's render (D89). `Narrow` is unchanged, since the
  default is.
- Docs: the D132 spec's Overflow section, the JSDoc (manifest, docs pages,
  MCP), the a11y notes, the guidance rule, the docs specimen, a minor
  changeset.
