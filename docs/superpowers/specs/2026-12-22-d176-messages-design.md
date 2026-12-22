# Messages: a scrolling region, one layout for InlineAlert and Banner, and focus that goes back (D176)

Date: 2026-12-22. Status: **Implemented** on branch `claude/d176-messages-d22643`.

Nine small requests from apps built with Psi, all about a message on a page. The
first real use is a message that lists up to a thousand rejected entries after an
upload. The owner approved the scope and the defaults below.

D176 was checked free on `main` and every remote branch at spec time. D178 and
D181 are being built at the same time by other sessions.

## What was there

1. **No bounded body.** A long list made the message as tall as the list. A
   consumer app built its own scrolling box inside `InlineAlert`, with its own
   name, tab stop and focus ring, and borrowed `--psi-popup-max-height` for the
   height, so a theme that retunes popups would move the list too.
2. **Only paragraphs were spaced.** `.body > p + p` got 8px (D95). A list kept the
   browser's 14px margins, and a box beside it got nothing.
3. **The action never moved.** At 360px, Banner's message was 103px wide and six
   lines long.
4. **The action hung low.** A 32px button started at the top of a 20px line, so
   its text sat 6px below the title's.
5. **Banner had no edge in forced colours,** where its tint is replaced.
6. **A long unbroken string ran out of its box** in `Field`'s label and message
   and in the bodies of `Banner`, `InlineAlert` and `Toast`. In a 512px `Field`,
   180 digits made the message and the control 1,380px wide.
7. **Focus fell to the page** when a `Banner` or an `InlineAlert` that held it
   went away, or when only the pressed action did.
8. **`ToastRegion` could remember `<body>` as the place focus came from.** A
   second half of that request, an origin that is never forgotten, had already
   been fixed in D136. One case remained: switching to another window and back
   made the region forget its origin.

## Decisions

### D176: `ScrollRegion`, 8px between the blocks of a message, an action that moves under it, and focus handed back

#### 1. `ScrollRegion`

- A `<div>` that scrolls its content once it is taller than `maxBlockSize`. It can
  sit anywhere: in an alert, a `Panel`, a `Dialog`.
- **The name is required,** as `aria-label` or `aria-labelledby`. The type asks
  for one of the two; a development build warns when both are empty.
- **Always a tab stop** (`tabIndex={0}`), as `TableContainer` is, whether or not
  the content overflows now. A stop that comes and goes with the data would be
  worse, and measuring would need script on every resize.
- **`role="region"` by default; `role="group"` is the one alternative,** for a
  page with many of them, where each would add a landmark.
- **Height:** `--psi-scroll-region-max-height`, 320px. A token of its own, so popups
  and regions are retuned apart. `maxBlockSize` overrides it for one region: a
  number is px, a string any CSS length.
- **Ring:** inside the box, at `--psi-focus-ring-offset-inset`, in
  `--psi-scroll-region-focus-ring`. This is what `.psi-focus-ring-inset` draws
  (D179); a component reads its own token.
- **4px of padding,** so the ring does not cross the first line, the last or the
  sides. Text scrolled past an edge does go under it. In a message, the region
  is pulled out by the same 4px, so its text lines up with the message's.
- It is `position: relative`, so visually hidden text inside scrolls with it.
- A long string wraps. Content that cannot wrap scrolls sideways.
- For a `Table`, `TableContainer` stays the answer.

#### 1a. `LongList`: the first item, then "Show 17 more"

Added after the owner saw the first pictures: a long list in a message starts
collapsed. This is the form for a list of refused rows; `ScrollRegion` stays for a
log, terms, or anything that is not a list.

- **A component, not a pattern.** The app passes `<li>` items and a name and writes no
  state. A preset would copy the state, the measuring and the focus care into every
  app. It is a list only; a general `Disclosure` is another decision.
- **Collapsed by default:** the first item, then a button, "Show 17 more", with the
  number of hidden items. The hidden items are not rendered, so no reader finds them.
  The browser's find in page does not either.
- **Two items show both, with no button:** it would take the hidden item's space.
- **Expanded:** every item, then "Show less" on the same button. Focus stays on it. If
  collapsing moves it out of view, it is scrolled back in.
- **Past `--psi-scroll-region-max-height`, 320px, the items scroll** in the same box as
  `ScrollRegion`'s, with its ring. Here the box is measured, and is a named tab stop
  only while it overflows: the list is often five rows, and the component already
  watches its own size. Until then the name is on the `<ul>`. A box that has focus
  stays a stop until focus leaves it, or the browser would drop the focus.
- **An edge with items beyond it has a line,** at the bottom, and at the top once
  scrolled. It is 40% of the text colour, so it shows on every message tint in every
  theme, and it is a border, which forced colours keep. "Show less" stands 8px under
  it; it used to sit against a row cut in half.
- **The button** is a real `<button type="button">` with `aria-expanded`: a ghost
  `Button` of 24px with a chevron, quieter than the alert's 32px action. It is
  pulled out by its own padding, so its label starts where the text starts.
- **No bullets,** so items, message and button share one edge. `role="list"` keeps the
  list a list in Safari.
- **2px between items.** At 4px exactly 13 one-line rows fill the box, and with
  scrollbars that hide until used it looks complete. At 2px the edge cuts a row,
  which says that there are more.
- **Words:** `moreLabel(hidden)` and `lessLabel`. The default is English and groups
  digits the English way ("Show 1,204 more"). A translation gets the number and
  brings its own plural and notation. Words too long for the message wrap.
- Nothing is announced. The button's own state is what a reader hears.

#### 2. Blocks in a message are 8px apart

- `InlineAlert` and `Banner`, in the direct children of the body. A block's own
  margins are replaced: 8px above, 0 below.
- **"Block" is a list of elements** (`p`, `ul`, `ol`, `dl`, `div`, `section`, `pre`,
  `table` and the like). A `Link`, a `Tag` or a `CopyButton` in a sentence is not
  one. A margin there would push its line apart.
- **The first block has no space above it, and a `p` right after the title stays
  tight to it,** as D95 has it. Anything else after the title gets the 8px.
- **Text with no element of its own counts as a block.** CSS cannot see it, so the
  component checks whether the message starts or ends with text. Text that a
  component renders by itself is not seen; the prop's note says to wrap it.

#### 3. One layout, two widths

- **From 480px of the component's own width,** the action is at the end of the
  first line. **Below it,** the action is under the message, 8px down, and starts
  where the message starts. The dismiss button stays at the top end at every
  width. 480px is `FieldStack`'s number (D115).
- **The action and the dismiss button are centred on the first line of text,**
  whatever the action's height. They reach into the padding and no longer make the
  message taller: a one-line message with an action is 12px shorter than before.
- **No container query.** It needs `container-type: inline-size`, which takes the
  content out of the box's own width. Measured in Chromium and WebKit: an alert in
  a flex row collapsed to 34px. A flex row that wraps does the same job:
  `flex-basis: calc((threshold - 100%) * 9999)` is enormous below the threshold
  and 0 above it. The action's margin uses the same sum.
- The order in the page is unchanged: message, action, dismiss. In the narrow
  layout Tab therefore reaches the action before the dismiss button above it.
- **A `ghost` action lines up by its label,** any other by its box, because a ghost
  shows none. Under the message the label starts where the text starts; beside it,
  with no X after it, it ends where the padding starts. It used to sit 12px in at
  both. Before an X it stays, and the two hover squares are 12px apart. Only a
  `Button` that is a direct child of the action is seen, first or last.
- **How a message knows a ghost:** `Button` now carries `data-variant`, as the naming
  rule for hooks has it (D181), and keeps its own paddings in private variables that
  the message reads. No new prop.
- **Room for the message.** An action that would leave it less than 160px goes under
  it at any width, and several actions wrap, 8px apart. In a parent that fits its
  content, the message keeps at least 120px.
- A message with no action gains the 12px that the old grid kept for one.
- `Toast` keeps its layout. It is never wider than 420px.
- The markup gains one `<div>` around the message and the action.

#### 3a. The X lines up with the padding

Added after the owner saw the first pictures. The status icon started 16px from the
edge of a `Banner`, and the X ended 26px from the other: the button draws 10px around
its X, 6 to the icon and 4 in the icon.

- **One internal `CloseButton`** for `Banner`, `Toast` and `Dialog`, drawers included.
  It is 10px further out, so the X itself ends where the padding starts. The 32px
  target, the hover square and the ring are as before, with at least 6px around them.
- **`Dialog`: as far from the top as from the side,** 24px. The X is therefore higher
  than the title. Centred on the title it was 32px from the top and 24 from the
  side, and the corner looked uneven. Nothing under it moves.
- **Three faults of the same button went with it.** A `Toast` without an action kept
  the X another 12px in, beside an empty column. A `Dialog` without a title had its X
  at the start. A long title or description squeezed the X's button from 32px to 24.
- An action before the X moves with it, 10px, and keeps its distance.
- A `ghost` action at the end of a `Toast` with no X lines up by its label too.
- **Not changed:** `Dialog`'s text close button (`closeLabel`), whose label sits 12px in
  for the same reason; and a filled action at the end of a `Toast` with no X, which is
  12px further in than the padding, beside the same empty column.

#### 4. Forced colours

Banner draws a 1px border there and only there. It is 2px taller in that mode.

#### 5. Long strings wrap

- `overflow-wrap: anywhere` on the bodies of `Banner`, `InlineAlert` and `Toast`.
- **In `Field`, only a label or a message that holds an unbroken run of 30 or more
  characters.** `anywhere` lets an auto-sized column shrink to one letter, so in a
  start-label `Field`, or a row of Fields, ordinary words that fit today would break
  or move. CSS cannot tell the two apart and `Field` can, from its own strings. In
  a start-label `Field` such a label or message keeps at least 80px.
- Text that a consumer's own component renders inside the label or the message is not
  seen, and behaves as before.

#### 6. Focus goes back

- **When a `Banner` or an `InlineAlert` that holds focus is removed,** focus goes to
  the element that had it before focus entered the message. Reasons:
  `"banner-removed"`, `"alert-removed"`.
- **When only the focused control inside is removed** and the message stays, the
  same. Reason: `"control-removed"`.
- When there is no such element, or it is gone or disabled, Psi moves nothing and
  `onFocusReturn` gets `target: null`, as with `Tag` (D153).
- **Messages remember through each other.** If focus came from another message,
  what came before that one is the next candidate, so dismissing three in a row
  leads back to the start. Focus placed as the message mounts (`autoFocus`, a ref)
  has an origin too, and a dialog opened from the action does not erase it.
- **One `preventDefault()` answers for everything that left with it,** such as a
  `Tag` in the alert. `Dialog`'s rescue does not follow: it keeps the keyboard in
  a modal.
- An origin in another dialog than the message's does not count: it cannot take
  focus, or it belongs to a dialog that has closed.
- `onFocusReturn` sees, declines or redirects the move (D147). An app that already
  moves focus in its own `onDismiss` sees no change.
- One internal hook, `useMessageFocus`, serves both. Dialog's rescue (D152, D177)
  is not reused. It holds focus in a container that stays open and waits a frame
  for others to act; a message acts first, and the dialog then finds focus placed.
- `<body>` and `<html>` are nowhere, through one shared `isNowhere()`, in `Tag`,
  `ToastRegion` and the new hook. `ToastRegion` keeps its origin when only the
  window lost focus.

## Out of scope

- Printing an open `LongList`: the paper shows its 320px box. No component has print
  rules yet.
- How messages are announced, and how toasts time out. One announcer (D180) owns
  that. No live region changes here, and a list in a `ScrollRegion` is read when
  the reader gets to it.
- A gap between several banners in `AppShell`.
- Focus when the action is disabled rather than removed: use `aria-disabled` (D179).

## Verification

- Unit: `ScrollRegion`'s attributes and warning; the hand-backs, with take-over,
  opt-out, no origin and `StrictMode`; `<body>` as an origin.
- `LongList`: `long-list.interaction.spec.ts`, by keyboard at 800 and 360px, the lines
  at the edges, measuring again, and the button kept in view. The X and a ghost
  action: `close-button.interaction.spec.ts`, both directions.
- In a browser (`messages.interaction.spec.ts`): the spacing, both layouts and the
  480px edge, centring at three action sizes, right-to-left, the flex row, forced
  colours, wrapping, label columns that must not move, and scrolling by keyboard.
  Focus after each removal is in `message-focus.interaction.spec.ts`.
- `vr`: every story that shows an X in a `Banner`, `Toast` or `Dialog` changes. The
  stories with an action or a list may differ, one without an action may
  wrap later (12px more room), and new ones appear. Any
  other changed baseline is a defect.
