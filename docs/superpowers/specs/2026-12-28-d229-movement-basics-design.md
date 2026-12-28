# Movement basics: a spring, the switch and the press (D229)

Date: 2026-12-28. Status: **Implemented** on branch `claude/d229-movement-basics-9e6407`. Release: 0.51.0.

The first piece of a release about how Psi feels. It puts a spring into the motion tokens, gives `Switch` some weight, and lets buttons,
cards and chips answer a press. The scope is approved; the defaults below are this spec's. D229 was checked free on `main` and every remote branch.

Builds on D141 (motion presets), D30 (reduced motion), D122, D191 and D200 (`Switch`), D206 (`Chip`, `CardAction`) and D223 (buy and sell).

## Decisions

### D229: a spring in the tokens, and two things that use it

#### 1. The spring is both an easing and a preset

- **`--psi-ease-spring`**, a new easing. It is a CSS `linear()` curve worked out by `springToLinear()` in `packages/tokens/src/scales/spring.ts` from
  stiffness 420 and damping 29.4, and never typed. Overshoot 3.9%, settled within 0.5% after 345ms.
- **`settle`**, a fourth preset: `--psi-motion-settle-duration` (350ms, the step nearest to 345) and `--psi-motion-settle-ease`. Its intent: something travels
  to a new place and lands there, or is let go.
- Why both: components pick a motion by intent and the lint refuses the raw scale (D141), so the spring needs a preset. A preset aliases a named easing, so it needs that too.
- Why not a new curve inside `emphasis`: that would change every `hoverLift`.
- **For position and size only** (`translate`, `scale`, `rotate`). A colour or an opacity that overshoots is clipped or wrong, and those keep `feedback`.

**A browser without `linear()`** accepts it in a custom property, then drops the *whole* `transition` that reads it. So `base.css` declares
`--psi-ease-spring: var(--psi-ease-soft)`, and the spring itself inside `@supports (transition-timing-function: linear(0, 1))`.

**A theme** changes it through `componentOverrides`: `"motion-settle-ease"` for another curve, `"motion-settle-duration"` for another step, still held by
D141's gate. Reduced motion reaches it through the duration, as every preset.

#### 2. The press is one token: `--psi-press-give`, 2px

How far each side of a pressed control comes in. `0px` turns every give off, in a theme or on any element. The theme gate holds it to a px length from `0px` to `4px`.

**The same distance, not the same share.** Measured, what one control loses in width:

| | 24px icon | 84px button | 140px button | 340px button | 300px card |
| --- | --- | --- | --- | --- | --- |
| A share, 0.97 | 0.7px | 2.5 | 4.2 | 10.2 | 9.0 |
| 1px a side | 2.0 | 2.0 | 2.0 | 2.0 | 2.0 |
| **2px a side, a tenth at most** | 2.4 | 4.0 | 4.0 | 4.0 | 4.0 |

A share is invisible on an icon and a lurch on a wide button. 1px is hard to see. At 2px a common button is near what the owner tried and liked. The cap keeps an
icon button from shrinking by a sixth.

**How.** CSS cannot read an element's own width as a number, so the control writes its own `scale` in a private property when the press starts
(`internal/press/press.ts`): one read of its size, no state, no render, one listener that goes when the pointer leaves. CSS applies it on `:active` and springs back with `settle`; pressing in uses `feedback`.

- **On**: `Button` and `IconButton`, as links too; `Chip`; a `Card` with a `CardAction`.
- **Off**: `buy` and `sell`; disabled, `aria-disabled` and busy; the buttons of a `ButtonGroup`, which would open a gap at their joint; a card's own buttons do not press the card.
- Table rows, menu items and text links have nothing new.
- **Keyboard**: *Space* gives while it is held, as the browser's own pressed state does. *Enter* acts at once and has no held state, so nothing moves.
  In Firefox a button held with *Space* is never `:active`, so there it neither gives nor takes its pressed colour, as before. A `Switch` is, and stretches.

**Traps found, and what is done:**

- **A lost click.** A control that shrinks under a pointer at its very edge is no longer under it, and the browser drops the click: 0 of 1 in Chromium and WebKit.
  So where the control would move from under the pointer it does not give. The browser is asked what is there, because a round corner is not part of the control: a strip
  worked out from the box would still lose about 3% of the places on a chip, at its ends. A pointer that slides off lets the control go, so a release in the strip counts too, once it has grown back (150ms).
- **A popup can shift.** Browsers anchor a popup to its anchor as it is drawn, so one anchored to a scaled button slides while the button springs back. `Menu`, `Popover` and
  `Tooltip` anchor to the wrapper around the button (D58), which does not scale, so theirs stay. A test holds that.
- **A lifted finger leaves the control too**, with a `pointerleave` after its `pointerup`. Only one with a button still down lets go early; else touch would never see the spring.
- **A bare `0` broke the sums** in `Switch`, so the token is registered as a length with `@property`.
- A larger hit area through a pseudo-element was tried on paper and dropped: it can add a scrollbar, clashes with an app's own `::after`, and a `Card` clips it.

#### 3. `Switch`

- The thumb travels by `translate`, not `inset-inline-start`, so no frame asks for layout. It lands on `settle`.
- **Held, it stretches by twice the give, 4px, toward where it goes.** The edge it stands on does not move. It is `scale`, with the corners corrected so the ends stay round. The press
  token turns it off as well.
- Both edges are worked out from one fixed origin. With an origin that changes sides, a switch let go would jump by the stretch.
- Right to left it is mirrored with `:dir(rtl)`.
- The track's colour, the error outline, the focus ring, forced colours and the press target (D226) are untouched. At rest nothing is drawn differently.

#### 4. Reduced motion

`utilities.css` sets `--psi-press-give: 0px` under `prefers-reduced-motion: reduce`, on the page and on every nested theme, so nothing shrinks or stretches, not even in one step. Durations are
0.01ms already (D30). An app's own value on an element would win over that, so the components' rules are off under reduced motion as well.

## Left out

- Dragging the switch, movement on hover, a JavaScript animation library.
- The press on a `Card` that a link of the app's own wraps: `CardAction` is the way to press a card (D206).
- `hoverLift` keeps `emphasis`.
- Chrome 119, which has no `:dir()`: a `Switch` right to left there moves its thumb the wrong way. `Tabs`, `Dialog` and others rely on `:dir()` already.

## Checks

- Unit: the curve against the closed form; tokens in all emitters; the gate; the press helper.
- `press.interaction.spec.ts` and `switch-motion.interaction.spec.ts` in Chromium, Firefox and WebKit.
- `vr`: no picture of a component may change. The Motion page lists the easings, so its four pictures gain a row.
- Measured on a page with 500 buttons, in Chromium slowed four times, for one press and its release:

| | layouts, before | layouts, now | style and layout time, before | now | median frame, before and now |
| --- | --- | --- | --- | --- | --- |
| `Button` | 0 | 2 | 7ms | 30ms | 8.4ms |
| `Switch` | 18 | 0 | 21ms | 28ms | 8.5ms |
| `Card` | 0 | 1 | 2ms | 23ms | 8.4ms, 9.1ms |

The time is spread over some 40 frames. The one or two layouts are for reading its size at the start; the movement itself asks for none.
