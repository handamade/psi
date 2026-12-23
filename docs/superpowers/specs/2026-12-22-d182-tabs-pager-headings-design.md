# Tabs, pager, copying and page headings (D182)

Date: 2026-12-22. Status: **Implemented** on branch `claude/d182-tabs-headings-15acb3`.

Nine small requests from apps built with Psi. The owner approved the scope and
the defaults below. D182 was checked free on `main` and every remote branch at
spec time; D176 and D181 were open pull requests.

## What was there

1. **A caller's callback ref lost its cleanup.** Eighteen components keep a ref
   of their own beside the caller's and merged the two by hand. Most did it
   in a new function on every render, so React called the caller's ref with
   `null` and then the node each time, and dropped a cleanup the caller's ref
   returned (React 19). `Select`, `Textarea` and `Table` returned it, and then
   never cleared their own ref.
2. **No way to move focus to a tab.** `Tabs` forwards a ref to its wrapper
   only and keeps the tab ids private, so an app collected every tab's button.
3. **Nested tabs took the outer orientation.** The vertical rules matched
   through any ancestor: a horizontal `Tabs` inside a vertical one drew as
   vertical while its arrows stayed horizontal, and the reverse for a bar.
4. **A tab list that did not fit wrapped.** The rule is under the list and the
   indicator is under the tab, so a selected tab on an upper row had its
   indicator a row away from the rule.
5. **A page change was silent.** Focus stays on the arrow, whose name does not
   change, so a screen reader said nothing.
6. **`CopyButton` took no `ref` and no accessible name**, so in a table every
   row's button was "Copy".
7. **`copyable-id` covered one inline identifier at 24px** and had no form for
   a table cell.
8. **`PageHeading` had no place for actions**, so apps built the line and
   restated its type.

## Decisions

### D182: one merged ref, tabs that scroll and take focus by value, a pager that says its page, a named CopyButton, and a heading with actions

#### 1. `useMergedRef(own, ref)` in `internal/`

- The callback is the same function while the caller's ref is the same, so a
  re-render does not detach and attach. A caller who passes a new function each
  render still gets one call per render, as on a plain element.
- It always returns a cleanup, which clears `own` and then either runs the
  caller's own cleanup or, when there was none, calls the ref with `null` or
  clears the object. That is what React does for one ref.
- All of them use it, and so do `Banner` and `InlineAlert`, whose focus hand-back
  (D176) needs a ref of its own. Nothing public changes, except that a caller's
  cleanup now runs.

#### 2. `Tabs` `handleRef`

- `handleRef` takes a `Ref<TabsHandle>`; `ref` stays the wrapper `<div>`.
- `focusTab(value)` focuses that tab, scrolls it into view, and makes it the
  list's tab stop, as the arrow keys do. **It does not select**: `value` is the
  app's (D67). Set `value` too to do both, in either order.
- It returns `true` if it found the tab. A tab rendered in the same update is
  found from an effect, not from the event handler. A disabled tab takes focus,
  as it does from the arrows (D131). It also works when a `SegmentedControl` is
  the tab list.

#### 3. Orientation comes from the nearest `Tabs`

`TabList`, `Tab` and `TabsBar` carry `data-orientation` from their own context,
and the stylesheet selects on the element itself.

#### 4. A horizontal list scrolls

- One row, always. When the tabs do not fit, the list scrolls sideways; tabs
  keep their full labels.
- **Tabs that fit look the same, to the pixel.** A scroll container clips at its
  padding, and the indicator rides 1px below the tabs, so the list's rule is now
  an inset shadow over 1px of bottom padding instead of a border. Position, size and
  colour are the same; in forced colours the rule is `CanvasText`.
- **What shows that there is more:** the end that hides tabs fades over 24px,
  and an arrow points to it (section 11); the rule and the selected tab's marker
  do not fade. `TabList` marks itself `data-overflow="start"`,
  `"end"` or `"both"` while it overflows and carries no mark otherwise, so
  nothing is masked when the tabs fit. A CSS scroll-driven animation was the
  alternative; Firefox has none. The scrollbar is hidden: a classic one would
  take 11px between the tabs and the bar's rule. The fade, the tab that peeks
  out, the arrow keys, a trackpad and Shift with the wheel all still scroll.
- **The selected tab is scrolled into view** when the list mounts, when another
  tab becomes the selected one, when the list changes width, and when tabs come,
  go or change width. In the last case the list stays put if the user has
  scrolled the selected tab away, so a ticking count does not pull it back. Only the list
  scrolls, never the page, and the scroll is instant. A re-render that changes
  none of these leaves the user's scroll position alone. 56px stay clear beside
  it: the arrow (below) and 32px more, so the next tab peeks out and can be
  clicked. A tab too wide for that shares what room there is, the arrow's side
  first.
- While it overflows, the list has `tabindex="-1"`: Firefox makes a scroll
  container a tab stop, and the list has one stop (D67).
- A horizontal `Tabs` takes `min-width: 0`, so as a flex or grid item it lets
  the list scroll instead of widening the page. An ancestor further out that
  sizes to its content needs the same, as for a wide `Table`. The cost: such a
  `Tabs` can now be narrower than a panel's content that cannot shrink, which
  used to hold it open. That is in the upgrade notes.
- In a `TabsBar` the list takes a line of its own when it does not fit beside
  the title, as before, and scrolls when it does not fit the line.
- A vertical list is unchanged. A `SegmentedControl` in `Tabs` still truncates (D170).
- An app that removed the rule with `border-bottom: none` on the list sets
  `--psi-tabs-list-border: transparent` instead. The rule is no longer a border.

#### 5. The pager says its page

- `Pagination`: after Previous or Next, a polite live region says "Page 3 of
  10". `pageMessage={(page, pageCount) => …}` translates it, and
  `announce={false}` removes the region, as in `Select`.
- `CursorPagination` is never told which page it shows, and between two middle
  pages none of its props change. So it takes an optional `page`, a 1-based
  position the app counts, and says "Page 3" when that changes after a press.
  Without `page` it stays silent, because it cannot know that the page arrived.
- From a press on, each new page is said once, until focus leaves the pager or a
  page number is pressed. So two quick presses that bring two pages are both
  heard, and so is a page whose data the app empties before it loads.
- Nothing is said when focus has gone elsewhere: to a caption the app focuses,
  or to the current page's button when an arrow disables itself (D127). Those
  speak for themselves. In `CursorPagination` a disabled arrow hands focus to the
  other one, which does not name the page, so there the page is still said. A
  page number that is pressed is not announced either:
  its own name is the page.
- The patterns do not change. `table-pagination` announces by default;
  `cursor-pagination` moves focus to the caption.
- Under a `PsiProvider` (D180) both pagers have no region of their own: the
  provider says the line, or hands it to `onAnnounce` when it is off. A pager's
  own `announce` still wins, and `words` can set `pageMessage` for the whole app.

#### 6. `CopyButton`

- `ref` reaches the `<button>`.
- `aria-label` replaces the accessible name and must begin with `label`
  ("Copy invoice number INV-204"), so that speech control finds the button by
  the word it shows (WCAG 2.5.3). Development builds warn when it does not.

#### 7. Patterns

- `copyable-id` takes `term` and `value` as inputs, `layout` (`inline`,
  `stacked`) and `size` (24, 32) as parameters, and `onCopy`, so the app can say
  the result. Its phrases cover any short value, not only identifiers. The id
  stays, since agents hold it.
- `copyable-cell` is new: a table whose cell holds a value and its copy button,
  named after the row. 30 patterns.

#### 8. `PageHeading` `actions`

- With `actions`, the `h1` and the actions share a row: the heading at the
  start, the actions at the end, centred, 16px apart; several actions sit 8px
  apart. When the two do not fit in one row, the actions go under the heading,
  at the start.
- `className`, `ref`, `id` and every other prop stay on the `h1`.
- Without the prop the output is the same bare `h1`. Passed as `null`, `false`
  or `undefined`, the row is there and empty, so that actions which appear later, once a
  permission loads, do not rebuild the `h1` and drop focus from it.

#### 9. `SegmentedControl` honours `hidden`

- An app's `hidden` never worked. In 0.45.0 it reached the element, where the
  pill's own `display` beat it. D170, not yet released, dropped it, because the
  control sets `hidden` itself while its `Select` stands in. It now takes the whole control away with its space, in the
  pill and in the `Select` form; with `overflow="select"` it goes on the outer
  box, as `className` and `style` do.
- A control that is not laid out, by its own `hidden` or in a hidden panel,
  measured every label as 0 wide and then never collapsed. It now keeps the form
  it has and measures its labels when it is first shown.
- The upgrade note in D170's changeset described the fault as a change to
  expect. It is gone; this changeset says that `hidden` now hides.

#### 10. The MCP overview

- One more pattern left some summaries in the empty search at a word or two. The
  summaries now fill the 6,000 characters to the last one, instead of in steps
  of ten per row, which leaves room for four more patterns.

#### 11. An arrow on a list that scrolls

The owner asked for `<` and `>` icons on a scrolling list, one side at a time.

- **`>` at the end edge while more tabs are hidden there; at the end, `<` at the
  start edge.** In the middle both sides hide tabs: only `>` shows, and both
  sides fade. A list that fits has no arrow and looks the same, to the pixel.
- **It also works.** A press on `>` brings the first tab that is cut off or hidden
  at the end to the start, so none is stepped over, whatever the labels' widths. A press on `<` goes back to the very start: one
  page back would stop in the middle, where the one arrow is `>` again, and a
  mouse could not reach the first tabs. The selected tab does not change. The scroll is
  smooth, and instant under `prefers-reduced-motion`.
- **For the pointer only.** A `<div aria-hidden>` beside the `tablist`, never in
  it: not a tab stop, not announced. The arrow keys, Home and End reach every
  tab. A press does not take focus from a tab.
- **A second press where the arrow was does nothing.** When a press reaches the
  end, the arrow leaves and a tab is under the pointer; the second half of a
  double click or tap would select it. So a press within 500ms and 24px of the
  last one is dropped, and with it its click, however late the release. The browser's own click count would not do: WebKit counts
  every tap as the first.
- **A tab that takes focus without being selected** (a disabled one, or
  `focusTab`) is scrolled clear of the arrow by script. Chromium leaves a tab
  where it is once most of it shows.
- **24px wide, as tall as the tabs, on no background of its own.** The surface
  behind a list is not known to it (a page, a panel, an app's own colour), so
  instead the tabs are masked out completely under the arrow and fade over the
  next 24px. No text can show through, on any surface and in any theme. On hover
  it takes the tabs' hover fill, down to the marker. In forced colours the icon is `CanvasText`.
- The arrow lies over the list, so nothing moves when it appears. The marker and
  the rule run on under it.
- One icon, `IconChevronRight`, mirrored for `<` and for right-to-left.
- **The list now sits in a box**, which holds the arrow and draws the rule. A
  frame in the box lays the two out, so a `display` from the class, as in
  `hidden md:flex`, moves neither.
  `className` goes on that box, because what an app sets on a `TabList` is
  mostly its place in a layout (a margin, `flex`, `position: sticky`), and the
  arrow must follow it. Its `gap` passes on to the list;
  `justify-content` does not, because a centred list that overflows cannot be
  scrolled to its first tabs. `ref`
  is still the `tablist`. In forced colours the list draws the rule, so that a
  background from the class is forced like any other. The box is always there, so that a list that starts to
  overflow is not rebuilt, which would drop focus.
- The arrow does not repeat while it is held down, and a swipe that starts on it
  does not scroll the list.

## Not breaking

No prop changes meaning. Three things look or sound different: a tab list that
does not fit, a pager after an arrow, and a ref's cleanup, which now runs. The
first two carry a `Changed in 0.46.0` note, because an app may have relied on
the wrap or announce the page itself.

## Out of scope

- A "more" menu that lists the hidden tabs.
- One place for all announcements (a later decision).
- A `PageHeading` with a back link, a subtitle or a status.

## Verification

- Unit: the merged ref's calls and order; the handle; the announcement and each
  silent case; the heading's two forms.
- In a browser (`tabs-overflow.interaction.spec.ts`): one row, the scroll, the
  selected tab in view on load, on change and on resize, the page not
  scrolling, right to left, the rule and the indicator meeting, focus by value,
  nesting both ways, and geometry equal for tabs that fit.
- `vr`: only `Tabs` / `ManyTabs` if it overflows, and new stories. Any other
  changed baseline is a defect.
