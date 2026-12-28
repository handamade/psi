# A figure that rolls to its new value (D233)

Date: 2026-12-28. Status: **Implemented** on branch `claude/heuristic-tesla-e5aed7`. Release: 0.51.0.

For a total or a headline figure on a dashboard. When its number changes, each digit turns to the new one like a counter. Not for live prices.
The scope is approved; the defaults below are this spec's. D233 was checked free on `main` and every remote branch.

Builds on D187 (`useFormat`), D141 and D229 (motion presets), D30 (reduced motion), D124 (`Count`) and D223 (`Price`).

## What was there

- `useFormat` writes a number as text, from `Intl.NumberFormat`. A total is that text inside a `Text`.
- `Stat`, in the charts package, writes one headline figure from a table's first row. `Price` draws a market price. `Count` writes plain digits after a label.
- Nothing moves when a number changes.

## Decisions

### D233: `RollingFigure`, a small part of its own

```tsx
<Text size={24} weight="medium">
  <RollingFigure value={total} format={{ kind: "money", currency: "EUR" }} />
</Text>
```

#### 1. A part, not an option

An option would be needed on `Text`, `Stat`, a table's cell and a card, and `Text` does not know its number. `Price` must not roll. So it is one part with two props,
`value` and `format`, that goes wherever the text of a number goes. It takes its font, size and colour from what is around it, and adds figures of equal width.

- **`format` is `useFormat`'s** (`money`, `count`, `rate`, `percent`), with the locale and defaults of `PsiProvider`. So the text is the same as `format(value, …)` writes.
- **No raw `Intl` options, no duration, no direction, no `onEnd`.** Speed is the theme's.
- `Stat` does not roll. It can take this part later.

#### 2. The text is the real one, always

The number is ordinary text, and the new one is in place as soon as `value` changes. The turning digits are a drawing over it that exists only while they turn: hidden from a
screen reader, not selectable, not printed. The text is at `opacity: 0` for that time, so a copy, a search in the page, a print and a screen reader get the new number at once.
At rest nothing is over the text, so a still picture is that of plain text.

- **No live region.** The docs page shows how an app says a change that matters, with `useAnnouncer`.
- **The first render does not roll**, and the server's HTML has the final number.

#### 3. What turns, and which way

- Digits are matched by their place: units with units, tenths with tenths. A digit that stays the same stays still.
- All digits turn the way the amount goes: up when it grows, down when it shrinks. 9 to 0 is one step when it grows, as on a counter. For a number below zero it is the amount without its sign.
- A place that is gained turns in and fades in; one that is lost turns out and fades out. Anything that is not a digit (a currency, a separator, a unit) fades if it changes.
- **It does not roll** when only the format or the language changes, from or to a missing value ("—"), when it is struck through, out of the window, in a hidden tab, in a page that the browser has translated, and under reduced motion. The new text is there at once.

#### 4. Which motion

`emphasis`, 350ms: "a deliberate, noticeable change that draws the eye to one thing". Not the spring: a figure changes by itself, no hand lets go of it. What leaves is gone by the middle of the same way, before anything glides over it.

#### 5. Changing width, without a layout on every frame

- Digits of equal width: while the number of digits is the same, nothing beside the figure moves.
- When a digit is gained or lost the text gets its new width in one step, and the digits glide to their new places with `translate`. When it shrinks, the old width is held until
  they have arrived, so nothing beside it is run over. Which side the room is on comes from the
  text alignment around the figure. In a flex box, a grid, or a box as wide as its text, it comes from how far the figure itself moved. **One limit:** two such boxes in a row, where one
  gains exactly the width the other loses, can keep the room on the wrong side, and the digits then settle in a step.
- The places are read from the text the browser has laid out, before and after, once for each change. So a currency on either side, a right-to-left page and a font without
  equal figures need no rules of their own.

#### 6. A new value halfway

The turning digits are replaced by new ones that start where the old ones were, half a digit included. There is never more than one set. If the number changes twice before the page is drawn, the digits start from the one that was seen.

#### 7. How

A small class component inside, because `getSnapshotBeforeUpdate` is the one place where React lets a part read the page before it changes. All figures of one update then read
first and write after: a change costs the same few layouts for one figure and for two hundred.

The movement is **one CSS animation for each figure**, bound to the preset. It runs a registered number from 1 to 0, the share of the way still to go, and every digit works its
`translate` and `opacity` out from it. The drawing goes on `animationend` or `animationcancel`, or at once if an app's CSS has taken the animation away.
An animation for each digit, ended with `getAnimations()`, was built first: that call walks every animation on the page, once for each figure, and 200 figures froze a slowed page for 2.1 s.

#### 8. Many at once

Measured in Chromium, every figure gaining a digit in the same update, on a page at full speed and slowed four times. Milliseconds: the first frame, then the median while they turn.

| Figures | Full speed | Slowed 4× | Slowed 4×, not rolling |
|---|---|---|---|
| 20 | 8, 8 | 36, 8 | 10, 8 |
| 50 | 16, 8 | 73, 15 | 11, 8 |
| 200 | 59, 13 | 310, 96 | 22, 9 |

Four layouts for a whole change whatever the number of figures, one without the roll. So a dashboard of up to about fifty is smooth on a slow computer; the docs page says to
keep it to a few for the reader's sake anyway.

#### 9. A known difference

At the end of a roll the drawing and the text under it are the same to the pixel in Chromium, in French, Hindi, Arabic and Hebrew. WebKit rounds where each run of text starts, so
there a digit can settle by up to one device pixel. Placing it with `left`, `translate`, or on a layer of its own gives the same picture.

## Left out

- A blur, a bounce, a soft edge at the top and bottom, digits that start one after another.
- Numbers of other shapes: a time, a duration, a range.

## Checks

- Unit: the parts of a number in many locales; the way and the distance each digit turns; the markup at rest, on the server, and with a missing value.
- `rolling-figure.interaction.spec.ts` in Chromium, Firefox and WebKit.
- `vr`: the new stories, at rest. No other picture changes.
