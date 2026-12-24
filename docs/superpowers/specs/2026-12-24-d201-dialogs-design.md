# Dialogs that scroll inside, open wider and leave quietly (D201)

Date: 2026-12-24. Status: **Implemented** on branch `claude/d201-dialogs-a733e2`.

Provenance: three requests against `Dialog`, collected from consumer apps. In an
earlier product with 105 dialogs, 73 scrolled their body under a fixed header,
and about a third were wider than 720px.

D201 was free on 2026-12-24: no spec, branch or changeset names it, on `main` or
any remote branch. **Check it again when the PR opens.**

## What's there today

Read at `a645c36a` (0.47.0).

1. **A long centred dialog scrolls whole.** The browser's own `overflow: auto` on
   `<dialog>` does it, so the title, the close button and the actions scroll
   away. A drawer scrolls its whole panel (D66). `dialog.module.css` calls that
   "the accepted cost of leaving `center` untouched".
2. **`width` stops at 720.**
3. **Closing has no motion.** A centred dialog fades in and a drawer slides in;
   both vanish.

## Measured before deciding

A bare page with the planned CSS, in Chromium 149 and WebKit 26.5. Firefox does
not launch on this machine.

| Question | Chromium | WebKit |
| --- | --- | --- |
| A body that scrolls, no close button: what takes the first focus? | **the body**, before the footer's button, and even before a field inside it | the first control |
| The same with the scrolling parts at `overflow: hidden` during `showModal()` | the first control | the first control |
| Close, open again: where is the body? | **where it was left** | **where it was left** |
| `flex-basis: content` with a `block-size`: does the body shrink to that size and no further, and stay small when its content is? | yes | yes |
| `overlay` and `interactivity`: can a closed dialog stay on top, and be inert, from CSS? | yes, yes | no, no |
| A closing dialog: does a click reach the page under it? Is focus back at once? | yes, yes | nothing to measure: it vanishes |

## Decisions

### D201: a `Dialog`'s title and actions stay while its body scrolls, `width` also takes 960 and 1200, and closing fades or slides

**1. Only the body scrolls, always. No prop.** `children` sit in a scrolling box
between the header and the footer, for every placement. A dialog that fits its
window looks as it did: 28 of the 32 stories with a dialog, a density or a scroll
box rendered byte for byte the same; three short drawers differ only in how
letters are smoothed, and the long drawer is the change. In CI's fonts the letters
differ in two dialogs, `form-dialog` and `compact-dialog`, and in no short drawer.

- The box is a scroll container only while its content does not fit. One that
  always could scroll would cut the shadow of a `Panel`, or another library's
  popup, in a short dialog.
- A form that wraps the body and its own action row keeps working: the row is
  body content and scrolls with it, as it did. To keep it in place, put it in
  `footer` and join the two with the `form` attribute (D177). So the default
  breaks nothing, and a prop would only bring back the worse layout.
- A short drawer still ends after its footer; the footer does not drop to the
  bottom of the screen. That would change every drawer.
- The header's text never scrolls, so a `description` stays too.

**2. A line shows that there is more.** One at the top edge while content is
above, one at the bottom edge while content is below: the mark `LongList` draws
(D176). A border, so forced colours keep it. Token `--psi-dialog-edge`. A dialog
with no footer has the line too.

**3. The keyboard.** While the body overflows it is a tab stop, with
`role="group"` and the dialog's name, as `ScrollRegion` and `LongList` are. It is
one even with fields inside: text after the last field would otherwise be out of
reach in WebKit. When it fits, it is neither.

- **The first focus does not move.** For the length of `showModal()` the scrolling
  parts are `overflow: hidden` and the body is no tab stop, so no browser picks
  them, on a first opening or a later one.
  In Chromium, a long drawer with a close button used to focus its panel. It now
  focuses the close button, as the docs say.
- **A dialog that opens again starts at the top**, or at its focused control. Until now
  the first focus, in the scrolling header, did that by itself.

**4. Little height.** In a window 360px high or less (400% zoom on a laptop, a
phone on its side with a keyboard that shrinks the page) a fixed header and
footer would leave the body a few lines. There the whole panel scrolls, as
before. In a taller window the body never gets less than 128px, or its own
height if that is less: with a very long title the panel scrolls as well. Where the
scroller changes, because a phone was turned, the reader keeps their place. A
keyboard that only covers the page, the default on phones, changes no size; the
browser pans to the focused field and to the footer, as before.

Actions that do not fit beside each other take a second line, so a narrow
window does not scroll sideways.

**5. Widths 960 and 1200.** The same 16px stays free on each side. In these two,
the description and a `<p>` placed directly in the body stop at 640px
(`--psi-dialog-text-max-width`), about 90 characters. Tables and layouts use the
whole width. Other elements and bare text are not capped.

**6. Closing.** `close()` runs when it did, so `onClose`, the focus return, the
scroll lock and the end of the inert page are all where they were. Only the
picture stays, for 200ms: the `move` preset (D141).

- A centred dialog fades. A drawer slides back to its edge. The backdrop fades.
- The page's scrollbar comes back at once, and a fixed box moves by half its
  width. The closing dialog gets that width back.
- It is CSS on `.dialog:not([open])`: `transition` with `allow-discrete` on
  `display` and `overlay`. In that time the dialog is inert
  (`interactivity: inert`) and takes no pointer.
- **Only where the browser has both properties**: Chrome and Edge 135 and later.
  Elsewhere it vanishes, as today. Without `overlay` the dialog falls out of the
  top layer: it would drop behind the page's own header, or jump inside a
  transformed parent. The two ways around that, moving the element or making it
  a popover for 200ms, both risk focus.
- **It vanishes as before** when the app removes it while open, or Suspense or
  `<Activity>` hides it, and when its content changes size as it closes, in the
  same render or while it fades. That last one is the common
  `open={item != null}` whose body reads `item`, and the search dialog that
  drops its results in an effect: either would shrink on the way out. Holding the old
  content instead was rejected: a nested dialog in it would stay open, and the page
  inert, for 200ms.
- A `Popover` (D198) or another native popover left open in it goes at once. It is on
  the top layer by itself, where the fade does not reach it.
- Gone under reduced motion: the preset's duration is then 0.01ms.
- The browser's rules for a modal's place and height (`:modal`) end at `close()`, so
  Psi states the same values itself.

**7. A drawer slides to its own edge in right to left.** The entrance used one
fixed direction and called it a small defect. A drawer that leaves the wrong way
crosses the page, so the distance is now one variable, turned by `:dir(rtl)`, and
the entrance reads it too.

**8. Print** (D193) is unchanged: the whole content on paper, without lines.

## What an app can notice

- DOM: `children` are inside three more elements.
- Chromium only: a long drawer focuses its first control and not its panel.
- With focus on the close button or a footer button, the arrow keys no longer scroll
  a long dialog. Tab to the body first.
- An element with `position: absolute` in the body is placed against the body,
  not against the dialog.
- A popup off the top layer is cut at the edge of a body that scrolls.
- The dialog element no longer scrolls, so `scrollTo()` on the ref does nothing.
  The body carries `data-psi-dialog-body` for code that needs it.

## Testing

Written first, and seen to fail on `main` where the behaviour is new.

- **jsdom** (`DialogScroll.test.tsx`): the structure, the tab stop and its name, no
  body without children, the new widths, a removed or hidden dialog marked to
  vanish, no mark left on an open one.
- **Chromium** (`dialog-scroll.interaction.spec.ts`,
  `dialog-exit.interaction.spec.ts`): header and footer in view at both ends of
  the scroll, for both placements; the lines; keyboard scrolling; first focus;
  the reopen; a 256px-high window and a phone; a long title; `LongList`,
  `ScrollRegion` and a nested dialog inside; the widths; the fade and the slide,
  right to left too; focus and a click through a closing dialog; Tab during it;
  reopening during it; removal, a content change and reduced motion.
- **WebKit**, by hand: 28 of the 30 scroll tests pass. The other two expect what
  Safari does not do by default: Tab to a button, and focus on a clicked one.
- `vr` in CI: four new stories, and new baselines for the long drawer and, for the
  smoothing alone, `form-dialog` and `compact-dialog`.

Gates: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`.

## Not in scope

- A sheet from the bottom edge for phones.
- Toasts inside a dialog.
- A closing animation in Safari and Firefox. It starts by itself when they ship
  `overlay` and `interactivity`.
- Holding the footer of a short drawer at the bottom of the screen.
