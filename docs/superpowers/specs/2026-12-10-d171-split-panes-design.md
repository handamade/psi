# Split panes and pane focus: `Split`, `SplitPane` and F6 in `AppShell` (D171)

Date: 2026-12-10. Status: **Approved design, spec in review**, on branch
`d171-split-panes`.

D171 was free on 2026-12-10: D168 is the highest decision a spec on `origin/main`
claims, D169 is claimed by an unpushed table-toolbar draft and D170 by open PR
#257. **Check it again when the PR opens.**

## Why

`AppShell` has a header, a sidebar and one `main`, and nothing divides `main`. A
work screen that shows several things at once (a list beside its detail, a
blotter beside prices and charts) needs panes the user can resize, and a quick
way to move between them by keyboard.

A consumer built both on Psi 0.45.0: a splitter between two panes, nested to make
three, and F6 to move focus from pane to pane. It ran under live data (300 rows
at 200 updates a second, eight price tiles, four charts redrawn four times a
second) and passed headless keyboard and screen-reader checks. This decision
brings that design into Psi, with the changes below.

## Decisions

### 1. Two components: `Split` and `SplitPane`

```tsx
<Split orientation="horizontal" label="Resize positions and prices" defaultSize={55}>
  <SplitPane label="Positions" minSize={30}>…</SplitPane>
  <SplitPane label="Prices" minSize={20} collapsible>…</SplitPane>
</Split>
```

- A `Split` holds **exactly two** `SplitPane`s and draws one handle between them.
  Development builds warn when it holds anything else. A third pane is a
  `Split` inside a `SplitPane`, so three columns are two splits, and the inner
  split's percent is of the space its pane has.
- Two panes, not N in one group: the ARIA window-splitter pattern defines one
  separator with one primary pane and one value. N panes need rules for which
  neighbour gives up space on a drag, and a sizes array; about three times the
  code, for a layout nesting already gives.
- The name is `SplitPane`, not `Pane`, beside the existing `Panel`, after Psi's
  part naming (`TabPanel`, `TableRow`, `NavItem`).
- `orientation`: `"horizontal"` puts the panes side by side, `"vertical"` one
  above the other. Required: no default, because neither reads as obvious.

### 2. Size: one percent, the app keeps it

- The size is the **first pane's** share of the split, a whole number from 0 to
  100.
- Uncontrolled: `defaultSize`, default `50`. Controlled: `size` with
  `onSizeChange(size: number)`. `onSizeChange` fires on every change, including
  each step of a drag.
- `minSize` on each `SplitPane`, a percent, default `10`. The first pane's is
  the handle's lowest value; 100 minus the second pane's is its highest. A size
  from the app outside those limits is clamped when drawn, and the next change
  reports the clamped value.
- **Psi stores nothing.** `AppShell` keeps no state either, and keeping
  preferences is a separate request (a pattern for theme and density across
  windows). The docs page shows keeping the size in `localStorage`:

  ```tsx
  const [size, setSize] = useState(() => Number(localStorage.getItem("orders.split")) || 55);
  <Split size={size} onSizeChange={(s) => { setSize(s); localStorage.setItem("orders.split", String(s)); }} …>
  ```

- Sizes are percent only. A minimum in pixels is the likely next ask; it is
  left out until a consumer needs it.

### 3. Collapse, opt in per pane

- `collapsible` on either `SplitPane`. A collapsed first pane is size `0`; a
  collapsed second pane is size `100`.
- **Enter** on the handle collapses the collapsible pane, and Enter again
  restores the size it had before. When both are collapsible, Enter collapses
  the first. Enter restores the last open size, however the pane collapsed (by
  key, drag or the app's `size`), clamped to the current limits.
- A drag that takes a collapsible pane below half its minimum snaps it shut;
  between half and the minimum it holds at the minimum. An arrow press at the
  minimum, toward the pane, collapses it. Moving the handle back out of a
  collapsed pane opens it at its minimum; a pane whose minimum is 0 opens by
  the step pressed.
- With a collapsible pane, the handle's range reaches the collapsed end:
  `aria-valuemin` is `0` for a collapsible first pane and `aria-valuemax` is
  `100` for a collapsible second one, and Home or End goes there.
- The handle stays where the pane was, so a collapsed pane can always be
  brought back, by key or by pointer.
- A collapsed pane is `hidden`: it leaves the accessibility tree and the tab
  order. If focus is inside it when it collapses, focus moves to the handle.
- `.pane[hidden]` is `display: none !important`. This sets a precedent:
  `!important` is allowed in component CSS only for `[hidden]` state rules.
  Component CSS is layered (D94), so unlayered consumer CSS beats any
  specificity there, and a collapsed pane must leave the tab order and the
  accessibility tree whatever a consumer's class sets.
- `aria-valuetext` says "Collapsed" at a collapsed end, and the size in percent
  otherwise.

### 4. The handle

- `role="separator"`, `tabIndex={0}`, named by the `Split`'s `label`, or by
  `aria-labelledby` passed to the `Split`. `aria-controls` names the first
  pane. `aria-orientation` is the line's: `"vertical"` for side-by-side panes.
  `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-valuetext` ("55%")
  follow the size.
- **Keys.** Arrow keys along the split move it by 2, by 10 with Shift. Home and
  End go to the lowest and highest values. Enter collapses and restores (§3).
  Keys across the split do nothing and are not prevented.
- **Right to left.** Arrows follow the screen. In a right-to-left page the first
  pane is on the right, so ArrowRight shrinks it: the line moves right. Read
  from the element's computed `direction`.
- **Pointer.** A drag on the handle, with pointer capture. The cursor is
  `col-resize` or `row-resize`, on the handle and on the page while dragging.
  Text selection is off during a drag.
- **Looks.** An 8px hit area holding a line of `--psi-border-width` in
  `--psi-border-control`: the line alone identifies a control, so it takes the
  border Psi gates at 3:1 (WCAG 1.4.11), not the decorative
  `--psi-border-neutral`. Forced colours draw it in `CanvasText`. The line turns accent on hover, while dragging and on focus, and
  focus also draws the shared focus ring. Component tokens
  `--psi-split-handle-*` in `packages/tokens/src/components/split.ts`.
- **Layout.** A grid whose tracks are `minmax(0, <size>%)`, the handle, then
  `minmax(0, 1fr)`, so a wide child never pushes the line. Each `SplitPane`
  scrolls on its own and has `min-inline-size: 0` and `min-block-size: 0`. A
  `Split` fills its container's block size; in `AppShell`, set main's padding
  tokens to `0` for an edge-to-edge desk.

### 5. `SplitPane`

- A `<section>` named by `label` or `aria-labelledby`, with `tabIndex={-1}`: a
  named region landmark and a target for focus, not a tab stop. Focused, it draws
  the shared focus ring inside its box, as `main` does.
- A pane that holds a `Split` is a frame, not a region: left unnamed, its
  `<section>` has no landmark role, and it is not an F6 stop. It stays a
  `<section>`: switching the element would remount the split inside it.
  Development builds warn when a pane that holds no `Split` has no name.

### 6. F6 in `AppShell`

- **F6** moves focus to the next stop, **Shift+F6** to the previous one. Both
  wrap around.
- The stops, in page order: the header, when there is one; the sidebar, when it
  is shown; then `main`, or, when `main` holds `SplitPane`s, each `SplitPane`
  that does not hold another `Split`, in place of `main`. Content in `main`
  outside the panes stays reachable by Tab.
- Focus lands on the stop itself, so a screen reader announces the region. The
  header wrapper and the sidebar get `tabIndex={-1}` for that.
- The listener is on the document while an `AppShell` is mounted, so F6 works
  before anything has focus. It does nothing when the event was prevented, or
  when focus is in an open modal `Dialog`.
- `AppShell` gains no props. A `Split` outside an `AppShell` works the same, with
  no F6.
- **Measured in desktop browsers (2026-12-10):** desktop browsers use F6
  themselves to move focus to the address bar, and the consumer's check ran
  headless, with no browser UI. So F6 and Shift+F6 were pressed by hand in the
  `InAppShell` story. In desktop Chrome, Safari and Firefox 162 on macOS the
  page received F6 while focus was in it: focus moved header → Positions →
  Prices → Charts → header, each with its ring, and Shift+F6 moved it back. No
  browser kept the key, so there is no Ctrl+F6.
- **The header draws its ring on a layer over its content.** The same check
  found the header showed a tint, not a ring: a `NavBar` fills the header, is
  sticky at `--psi-z-nav` and blurs what is behind it, so the header's inset
  outline sat under it. The ring is drawn again on a `::after` over the content
  at `--psi-z-nav`, which paints later in tree order.

## Not in this decision

- N panes in one group, pixel minimums, a double-click to reset, and stored
  sizes.
- A column resize handle for `Table`: its own request; it may reuse the handle's
  keys and looks.

## Testing

- Unit tests: keys in both orientations and in RTL, values and their limits,
  controlled and uncontrolled, collapse and restore with focus, the snap, the
  warnings, F6 and Shift+F6 order with a hidden sidebar, a slid-shut sidebar,
  nested splits, and a modal `Dialog`.
- `a11y.axe.test.tsx` and `a11y-meta.ts` entries for both components.
- Stories for `Split` (both orientations, nested, collapsible) and an `AppShell`
  story with panes; VR baselines from CI.
- Acceptance: the consumer's desk replaces its own splitter with `Split` and
  `SplitPane` from a local build, and its 17 headless checks still pass.

## Gates

`pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint &&
pnpm --dir apps/site build && pnpm test:site`, then CI's `vr`. The component
count changes, so `check-docs-drift` will name every file that states it. A
changeset (minor): two new components and a new key in `AppShell`.
