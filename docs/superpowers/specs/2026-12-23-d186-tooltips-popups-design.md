# Tooltips and popups (D186)

Date: 2026-12-23. Status: **Implemented** on branch `claude/d186-tooltips-b2f73c`.

Twelve small requests about `Tooltip`, `PointTooltip` and the popup layer under
`Menu` and `Combobox`, from limits discussions, a consumer app's work orders and
earlier decisions' follow-ups. The owner approved the scope; the defaults below
are this spec's.

D186 was checked free on `main` and every remote branch at spec time. D184, D185
and D187 are being built at the same time by other sessions.

## What was there

1. **The bubble was cut and left the window.** `position: absolute` inside the
   trigger's wrapper, one fixed side, no flip. In a 120px scrolling box a hint
   above the first row was hidden whole.
2. **Long text never wrapped.** `white-space: nowrap` and no maximum: a
   107-character hint was 624px wide and started 282px left of the window.
3. **Escape closed the hint and the `Dialog` around it.** Both tooltips listened
   on the document in the bubble phase and did not take the key. `Dialog` acts in
   React's handler, which runs first, so `preventDefault()` there was too late.
4. **The trigger lost its ARIA.** `aria-describedby` was replaced by the
   tooltip's id, or by nothing while hidden. `Menu` adds `aria-haspopup`,
   `aria-expanded` and `aria-controls` to its `trigger`; when that was a
   `Tooltip`, all three were dropped.
5. **`left` and `right` only.** In right-to-left a hint meant for the outer side
   of a control opened over it.
6. **`PointTooltip` measured on render only.** A plot that got narrower with no
   render left the bubble past its edge.
7. **The rule that fits a popup into the room beside its trigger had two
   copies**, `menu.module.css` and `combobox.module.css`.
8. **No interaction test of `Menu`'s fallback**, and the docs' plot example let
   the arrow keys scroll the page.

## Decisions

### D186: the hint is a popover that wraps, flips and takes its own Escape; it adds to its trigger's ARIA; the fit rule lives once

#### 1. The bubble is in the top layer

- `Tooltip`'s bubble is a `popover="manual"` on `internal/popup`, still a child
  of the wrapper, and still in the page only while it shows. No ancestor's
  `overflow`, `transform` or `z-index` reaches it. `manual`, so it closes no
  `Menu` and no `Menu` closes it.
- It opens on the asked side, **flips** to the other when there is no room, and
  **slides** along the trigger to stay in the window. A side hint with no room on
  either side opens above, then below, never over its trigger.
- **Two boxes.** The popover is a transparent box 4px larger than the bubble on
  every side; the bubble is the box inside. That edge is the gap to the trigger,
  the margin to the window, and D105's hover bridge, on whichever side the hint
  ends up. A pseudo-element per side could not know that it flipped.
- A press outside hides it, as `Menu`'s and `Combobox`'s popups do. On a touch
  screen that is the only way out while focus stays on the trigger.
- Where the Popover API is missing the `popover` attribute is left out. That is
  jsdom, whose own stylesheet hides every `[popover]`: an app's test that finds
  the tooltip by its role keeps working.
- Taller than the room on both sides, as at 400% zoom, it fills the larger side
  and scrolls: the shared fit rule. While it scrolls the box has `tabindex="-1"`,
  because browsers make a box that scrolls a tab stop, which would swallow a Tab.
  Only then: focusable at other times, a click on the text would take focus.
- **Scrolled out of view with its trigger, the hint closes** (an
  `IntersectionObserver` on the trigger). Hidden but open, it would still take an
  Escape. A trigger not yet in view has a second to get there: focus may be
  scrolling it. `position-visibility: anchors-visible` covers the frame
  before, in Chromium; WebKit 26.5 parses it and does nothing.

#### 2. Below the anchor floor

`usePopupPlacement` takes a side (`top`, `bottom`, `left`, `right`, `start`,
`end`) beside Menu's corners, and for a side its script does what the CSS does:
centre, flip, slide, cap. It measures again on scroll, on resize, and when the
hint or its trigger changes size. **Corners are untouched**: Menu's and
Combobox's fallback still does not flip.

`MenuPlacement` is a public name for the corners, so sides are a type of their own.

#### 3. Width

`--psi-tooltip-max-width: 280px`, padding included. A hint up to 264px of text is
one line, as before. A longer one wraps, reads from the start edge, and breaks a
word that is longer than the line. `PointTooltip` still does not wrap: its lines
are short values, and the chart around it owns the room.

#### 4. Escape

One hook, `useEscapeToDismiss`, for both tooltips. It listens on the document in
the **capture** phase, so before React's handlers, and **prevents** the key.
`Dialog` already leaves a prevented Escape alone, so the next one closes it.

- **Prevented, not stopped.** A pointer can rest on a hint anywhere while the
  keyboard works in an open `Menu` or `Combobox`. Stopped, the key would close the
  hint and leave the popup open, so it would need two.
- `Combobox` skips a prevented key, for its caller's sake. The hook marks the
  events it prevented (`isHintEscape`), and `Combobox` acts on those, so it
  behaves as before, a caller's own `preventDefault()` included.
- What the browser does on Escape is held back with it: a native `<dialog>`, an
  app's `popover="auto"`, a `Menu` whose focus is elsewhere, a search input. Each
  gets the next one.

- Every hint showing at that moment closes on that one key.
- Escape during text composition is left to the input method.
- A menu that closes gives focus back to its trigger, which shows that trigger's
  hint again, as before. In a `Dialog` the next Escape is then the hint's.
- `PointTooltip` takes the key only when it has `onDismiss`. Its owner must then
  close it: one that stays open keeps the key. The JSDoc says so.

#### 5. The trigger's ARIA

- `aria-describedby` is the trigger's own ids, then any the wrapper was given,
  then the tooltip's while it shows.
- Every `aria-*` given to `Tooltip` goes to its trigger, where it wins over the
  trigger's own, as it would if the giver had cloned the trigger itself. That is
  what makes `<Menu trigger={<Tooltip>…}>` right. Other props are still dropped,
  and `TooltipProps` does not list them: an app puts them on the trigger.

#### 6. Placement names

`placement` also takes `"start"` and `"end"`, which follow the reading direction
of the element the tooltip is in. **`"left"` and `"right"` stay physical**: left
is left in every direction, which is what a hint about something on the left of
the screen needs. They are not deprecated. The docs recommend `start` and `end`.

#### 7. `PointTooltip` measures on resize

A `ResizeObserver` on the plot and the bubble while it is open. The API is as it was.

#### 8. One fit rule

`internal/popup/popup.module.css` holds the fallback list and
`@position-try --psi-popup-fit`, with the same rule for a popup that leaves its
anchor's row (`--psi-popup-fit-above`, `--psi-popup-fit-below`). A popup takes its class and says in
`--_psi-popup-chrome` what lies between its box and the room. Menu's surface
stays Menu's and Combobox's stays Combobox's: they differ in margins and box
sizing, and the tokens already share what is shared (D179).

`Menu` and `Combobox` render the same pixels. Each gains one private class.

#### 9. A test below the floor, stylesheet included

`vr/below-anchor-floor.ts` makes a page behave as a browser without CSS anchors:
it fakes `CSS.supports` for the hook **and** rewrites the served stylesheets'
`@supports (anchor-name: --x)` to a condition that is false. `Menu`, `Combobox`
and `Tooltip` each have a test on it.

#### 10. The plot example

ArrowLeft and ArrowRight call `preventDefault()`.

## Measured

Chromium 149 and WebKit 26.5, a 700×400 window, a 60×24 trigger, unless said:

| Case | Result, the same in both |
|---|---|
| Short hint, `top`, room | centred, 4px above |
| 107 characters, `top`, trigger at 8,8 | below, 280px wide, 4px from the window's edge |
| 107 characters, `top`, trigger 10px from the right edge | above, 4px from the edge |
| `left`, 8px of room | right |
| `start` in a right-to-left element, page left-to-right | right |
| `start`, 260px window, no room on either side | above, 252px wide |
| 428 characters, 320×256 window (400% zoom) | fills the larger side and scrolls |

`Menu` and `Combobox`: every story, in a window 800px and one 180px tall (where
the fit rule runs), is the same picture from the old build and the new one. A
short tooltip is in the same place to a sixtieth of a pixel; its edges are
smoothed differently, so its `vr` baselines change.

Firefox did not start on the machine this was built on. It takes the CSS path
from 147 and the script below that.

## Not in this decision

- A public `Popover`, new kinds of `Menu` item, `Combobox` behaviour, chart code.
- **Menu's corners in a right-to-left part of a left-to-right page.** They read
  the page's direction above the floor and the anchor's below it. Tooltip reads
  its own. Menus had to stay as they are here.
- Wrapping in `PointTooltip`.
