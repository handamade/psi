# Panels open from their control (D231)

Date: 2026-12-28. Release: 0.51.0.

`Menu` and its submenus, `Popover`, `DatePicker`, `DateRangePicker`, `Combobox`, `Tooltip` and the names in `AppShell`'s rail had no movement: they were there, then
gone. Now each grows from the corner where it meets its control, and closes quicker than it opened. The scope is approved; the defaults below are this spec's.
D231 was checked free on `main` and every remote branch.

Builds on D53, D130 and D186 (the shared popup layer), D198 (`Popover`), D201 (how a `Dialog` leaves), D204 (submenus), D141 (motion presets) and D229 (the `settle` spring).

## Decisions

### D231: one movement for every popup, in the shared popup layer

#### 1. The movement

| | scale | opacity |
| --- | --- | --- |
| Opening | `--psi-popup-open-scale` (0.9) to full, on `settle` (350ms, the spring) | 0 to 1, on `feedback` (150ms) |
| Closing | back to it, on `move` (200ms, no bounce) | 1 to 0, on `move` |

- **Tooltips move less**: `--psi-tooltip-open-scale`, 0.96.
- Both are ordinary component tokens: a theme or an element sets them, and `1` leaves only the fade. The times come from the presets, so a theme changes those too.
- **A transition with `@starting-style`, not keyframes**: a panel closed halfway through opening turns back from where it is, and one opened again while it closes does too.
- The item-by-item arrival in the sketch is left out. It would hold back the last items of a long menu, and an item must be readable and pressable at once.

#### 2. Where it starts

CSS cannot tell a script or a stylesheet which `position-try` fallback the browser took (only the newest Chromium can), so the shared hook measures once, after the panel is
shown and placed and before it is painted, and writes `transform-origin` (`internal/popup/popupOrigin.ts`).

- Across the gap: the panel's edge that faces the control.
- Along it: the edge the two share, within 8px. When they share both or neither (a `Tooltip`, a `Combobox` as wide as its field) the middle of the control, held inside the panel.
- It is physical geometry, so a flip, right-to-left and a submenu need no case of their own. It is measured again as the panel closes, because scrolling can flip an open one.

#### 3. Nothing waits for it

- `showPopover()`, `hidePopover()`, focus, keys, a press outside and *Escape* are called when they were. Only the picture is late.
- Opening: the panel is in the top layer, in the accessibility tree and under the pointer from the first moment.
- **Closing, as `Dialog` does (D201)**: `display` and `overlay` are transitioned, so the picture stays on the top layer, and `interactivity: inert` takes it from the pointer, the
  keyboard and the accessibility tree at once. A browser that lacks either property closes the panel at once, as before: off the top layer the panel would drop
  behind a page's header, and without `interactivity` a screen reader would still find it. Today that is Safari and Firefox; they get the opening.
- A popup of Psi's left open inside a panel that closes, such as a submenu, fades along with it. Another library's goes at once, as in a `Dialog`: it is on the top layer by itself, where the fade does not reach.
- **The control is gone as the panel closes** (a "Remove" item): the panel has nothing to stand beside and would jump, so it closes at once (`data-psi-still`, D201's word).

#### 4. Tooltips

- A `Tooltip`'s bubble was in the page only while it showed. It stays until it has faded, inert, without `aria-describedby` pointing at it, then leaves. Where nothing moves it leaves at once.
- **From one hint to the next** the opening is not replayed: a hint that opens within 400ms of another one's end is simply there, and the last one goes at once, also when one key moves the focus from the first to the second. The 150ms rest before a hint opens is as it was.

#### 5. Measuring

A panel is drawn smaller than it is while it opens, so nothing may measure its drawn box. The script that places popups below the anchor floor, and the path into a submenu, now
work out the size without the scale. Of a panel that a CSS fallback placed, neither the box nor the style can be believed while it moves, although the picture is right: Chromium 149 gives
the box without the scale, and Firefox 162 a scaled box with a style that says `scale: none`, `opacity: 1` and the last corner. So the scale is the box against `offsetWidth`, which nothing scales. A panel placed by script inside
another that is still growing is placed once more when that one has its size. CSS anchor positioning places the panel by its own box, which a scale does not change. The rows of a long `Combobox` already divide the scale out (D221).

#### 6. What a closing panel holds is out of reach

It is still drawn, so "is it shown?" is no longer the question. Whatever looks for the controls in an element (a grid's cells, the first tab stop, the focus a message hands back) asks
`isShown` (`internal/focus/tabStop.ts`), which also reads the inherited `interactivity`. Without it, an arrow key pressed within 200ms of closing a menu in a grid's cell went to the cell and not to its button.

What Psi's own panels hold stays as it was while they fade (`internal/popup/useLastOpen.ts`): a filtered `Combobox` list would otherwise fill up again, and a half-chosen period
forget its first day. `Popover` and `Menu` draw what the app gives them, at once: an app that empties them on close sees an empty panel fade, which the upgrade notes say.

#### 7. Reduced motion

All of it is inside `@media (prefers-reduced-motion: no-preference)`: with reduced motion a panel is there, then gone, as before.

## Measured

Chromium 149, processor slowed four times, a page with 1,500 table cells of which 60 change ten times a second; one opening and one closing in 900ms, the median of 12.

| | Frames over 25ms, before | after | Work on the main thread, before | after |
| --- | --- | --- | --- | --- |
| The page alone | 9 | 9 | 485ms | 540ms |
| Menu, 13 items | 9 | 9 | 639ms | 727ms |
| Popover, 5 fields | 9 | 12 | 651ms | 817ms |
| DatePicker | 6 | 8 | 439ms | 670ms |

The press itself takes under 1ms in both. The page alone differs by 55ms from run to run, so the movement costs 30 to 180ms of a processor four times slower than this one, spread over 550ms.

## Left out

- `Select`: its list is the browser's own.
- A panel that is unmounted while open goes at once: there is no element left to move. Keep it mounted and switch `open`.
- `PointTooltip`, which follows the pointer over a chart. `Toast` and `Dialog` have their own.

## Checks

- Unit: the origin for each side and corner; the size without the scale; the tooltip's leaving and the quick change.
- `popup-motion.interaction.spec.ts` in Chromium, Firefox and WebKit.
- The specs that measure a panel wait until it stands still (`vr/settled.ts`).
- `vr`: a panel at rest is the same picture, with one known exception. Where a hint stands at a fraction of a pixel, Chromium keeps the rounding of the last frame that was scaled until the hint is laid out again, so its edge can differ by one pixel, or the smoothing of its letters (the two pictures of `tooltip--in-a-scrolling-box`: same place, same size). With reduced motion, or an open scale of `1`, the picture is the old one. A changed baseline of a hint is accepted for this reason only.
