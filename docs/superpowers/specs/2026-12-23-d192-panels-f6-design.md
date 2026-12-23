# Resizable panels, F6 and parts that stay hidden (D192)

Date: 2026-12-23. Status: **Approved scope, defaults set here**, on branch `claude/eloquent-rhodes-29aecc`.

Faults and gaps left by D171 (`Split`, F6) and D188 (the icon rail). The owner approved the scope; the defaults below are
this spec's. Nothing visible at rest changes.

D192 was checked free on `origin/main` and every remote branch at spec time.

## What was there

Rechecked on `origin/main` at `93ff1637`.

1. **A hidden part could be shown by accident.** Psi's CSS ships in `@layer psi.components` (D94), so any unlayered rule of an
   app that sets `display` beats a plain `[hidden] { display: none }`. D171 fixed this for `Split`'s pane alone.
2. **Enter on a `Split`'s handle** always aimed at the first pane when both could collapse, and after a drag it brought a
   pane back near its minimum: every step of the drag counted as "the last open size".
3. **A drag** went on when the browser took the pointer away; it told an app that ignores `onSizeChange` the same value on
   every move; and the resize cursor showed only over the split.
4. **The handle's "55%"** was fixed English. "Collapsed" could be replaced through `PsiProvider` only (D180).
5. **F6** went to the first stop from anywhere outside the stops, stopped at `inert` and invisible regions, did nothing in a
   dialog that is not modal, and saw nothing of focus inside a shadow root.
6. **In the rail an open `NavGroup` said it was expanded** while none of its entries was drawn.
7. **Two docs examples** taught the weaker way, and four browser tests failed now and then.

## Decisions

### D192: a hidden part stays hidden, a drag ends when it ends, and F6 follows the page

#### 1. Hidden parts

- **Every rule in component CSS that hides a part by its state is `!important`.** An important declaration in a layer beats
  every unlayered one. This widens D171's exception from `[hidden]` to closed parts: `AppShell`'s sidebar (closed, and kept off a
  phone's first paint) and its scrim in a wide window, `NavGroup`'s list, `Combobox`'s listbox and popup, `Menu`,
  `SegmentedControl`, `TabPanel` and a closed `Dialog`. The last two had no rule of their own. Also the form `Pagination` does
  not show at this width, the arrow of a `TabList` that fits, and the empty wrappers of a banner and a message.
- `FileTrigger`'s file input and `NumberInput`'s hidden unit name have no class a rule could sit on: an inline `display: none`.
- **A lint rule, `psi/hidden-wins`,** fails a `[hidden]` rule in a CSS Module whose `display: none` is not important.

#### 2. `Split`: Enter and the drag

- **Enter restores the pane that is collapsed,** whichever it is. With none collapsed it collapses the first that can.
- **A drag counts as one change for Enter.** The size from before the drag is kept until the drag ends with both panes open.
- **A drag ends** on pointer up, on cancel, when capture is lost, and at the first move with the main button up. That move
  resizes nothing. One pointer drags at a time, the first pressed on the handle.
- **During a drag `onSizeChange` never gets the same value twice in a row,** whatever the app does with it. So a size
  the app or a key sets in the middle of a drag stands until the pointer reaches another percent.
- **While dragging, the whole page shows the resize cursor and selects no text.** In CSS, from `data-dragging` on the split,
  so nothing is left behind when the split goes away in the middle of a drag. In a shadow root the split does it for itself only.

#### 3. `Split`: the value text

- **`valueText?: (size, collapsed) => string`**, a prop and a word of `PsiProvider`. `collapsed` is `"first"`, `"second"` or `null`.
  Named as `Meter`'s is. A function, because an uncontrolled `Split` alone knows its size.
- Order: the prop; for a collapsed pane the provider's `collapsedText`; the provider's `valueText`; English. So an app that set
  `collapsedText` on 0.46.0 keeps it.

#### 4. F6

- **From focus outside every stop, F6 goes to the next stop in document order** and Shift+F6 to the one before; past the
  end both wrap. From the handle of a `Split`, that is the pane after it. With focus nowhere: the first, or the last.
- **A stop that is `inert` or not visible is skipped.** `main` takes over when none of its panes can be reached.
- **Only an open modal dialog blocks F6,** Psi's or another library's native one. A sidebar over the page still does (D188).
- **Focus inside an open shadow root counts as being where its host is,** also when the whole shell is inside one.

#### 5. `NavGroup` in the rail

- The shell tells its groups when it is a rail. A group is then closed for everyone: `aria-expanded="false"` and its list
  `hidden`, whatever `open` says. When the sidebar opens, both follow `open` again.
- Pressing a group whose `open` is already `true` opens the sidebar and does not call `onOpenChange`: the app's state is right.
- A `Dialog` or a popover inside the sidebar is no part of the rail, so a group in it follows `open`, and a press on it is its own.

#### 6. Docs

- The basic example names each pane by its visible heading, through `aria-labelledby`.
- The kept-size example reads the stored size before the first paint, and keeps the split invisible until then, so a page rendered on
  a server does not show 55 first either.

#### 7. Tests

- Colours are read with `expect.poll` or `toHaveCSS`. A slide is measured with its animation paused at a chosen time, not after a
  wait. A box's far edge is read, not added up from two rounded numbers: that sum, not the timing, was the tenth of a pixel.
- `explore`: real states are awaited (`:hover`, then the end of the control's animations), not waited for.
- No tolerance is raised and no fixed wait is added.

## Defaults worth a second look

- `Dialog` and `Menu` are in the first group although the request names neither: the same fault, found on the same search.
- An arrow or Home that collapses a pane still counts each press: Enter restores the size of the press before.
- The key presses of an app that ignores `onSizeChange` still repeat the value: each press is a new request.

## Not in this decision

More than two panes, stored sizes, a new layout part, density. The ring F6 draws on a dark `NavBar` in a light page without
`frameTheme` measures 2.90:1; D185's `frameTheme` is the answer to it.

## Gates

The five in `CLAUDE.md`, then CI's `vr`. No baseline should change.
