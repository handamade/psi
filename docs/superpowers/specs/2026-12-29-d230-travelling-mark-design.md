# The mark of the chosen item travels (D230)

Date: 2026-12-29. Status: **Implemented** on branch `claude/wonderful-williamson-ca0807`. Release: 0.51.0.

In `Tabs`, `SegmentedControl` and `NavBar` the mark of the chosen item slides from the old choice to the new one. The scope is approved; the defaults below are this spec's.
D230 was checked free on `main` and every remote branch.

Builds on D67 and D182 (tabs, and a list that scrolls), D132 and D213 (the pill, its counts), D225 (the current link's line), D229 (`settle`).

## What was there

Each item draws its own mark: a tab's `::after`, a segment's ground and ring, a link's underline. On a new choice one went and another came, in the same frame.

## Decisions

### D230: at rest nothing changes; on the way there is a drawing

#### 1. When it travels

- **Only when the choice changes,** by a click, a key or the app.
- **Simply there:** on the first render and for two frames after it, so a choice that an app restores as it wakes up does not slide; when nothing or more than one item was chosen before; when the item it would leave is gone;
  when the row wraps and the two stand on different lines; in a hidden panel or tab; with `prefers-reduced-motion`; in forced colours; on paper; with `--psi-motion-settle-duration: 0s`.
- **It ends at once,** at its place, when any item changes its size or its place in the row, or one comes or goes. That covers a new window width, a font that arrives, a longer label, a wider neighbour in the bar and a new density. The places are compared before each frame while the mark is on its way: a browser reports no size of a link in a line of text.
- **A new choice halfway** starts from where the mark is, at the length it has.
- **`NavBar`** sees `aria-current` move between links. A bar that stays, as with a client-side router, has the line travel. A page that loads anew has it simply there.

#### 2. How it looks on the way

- **On `settle`,** with its 4% past the target. **Never past the first or the last item:** there the mark becomes a little shorter instead, so it does not leave the track, and a list that scrolls gets no room to scroll into.
- **Tabs:** a line 2px high, moved with `translate` and stretched with `scale`. It is flat, so nothing is squashed. In a list that scrolls it lies in the list and scrolls along.
- **`SegmentedControl`:** the pill is a hole in the shape of the pill, over a picture of the whole track in the selected look. So the ends stay round, the ring stays one line wide, and **each letter has the selected colour where the pill is and the other one where it is not.**
  D229 says not to use the spring on a `clip-path`, since what is past the end is cut off. Here the picture reaches as far as the track, and the walls above keep the pill on it.
- **`NavBar`:** a line under text, in the link's own font, thickness and offset, so each browser puts it at the height it gives the link's own. A CSS rule of the app's for the line holds on the way too. A link with a line that is not solid, or with none, has nothing that travels.
- **The labels** of tabs and links fade in their colour as before. A segment's do not: the pill carries the colour.
- **A `SegmentedControl`'s picture has the colour the track has,** also from a rule of the app's own. On a track that is not opaque, or has a gradient or an image, the pill does not travel: the labels would show through.
- **In a `Card` with a `CardAction`** the track comes up whole while the pill is on its way, so the pill is over the labels that the card raises.

#### 3. What does not wait

The value, `onValueChange`, focus, the panel, the tab order and `aria-*` change when they did. The drawing is `aria-hidden`, takes no pointer, and has no ids; in a `SegmentedControl` it is `inert`, and its labels are no buttons, so a form does not submit one and code that looks for the button under the pointer does not find one. The focus ring shows on it where it shows under it.

#### 4. How

`internal/mark/useTravellingMark.ts` watches the attribute that says what is chosen (`aria-selected`, `aria-checked`, `aria-current`) and not a value in React, since the links in a `NavBar` are the app's.
It puts one element into the row, animates that, and takes it out. **At rest there is no element, no attribute and no script at work,** so the server's HTML, print and forced colours are as they were.

The easing is read from the theme as the browser computes it, and written out as keyframes 8ms apart. That is what keeps the mark within the row: a transition cannot be told where to stop.
Meanwhile the chosen item carries `data-psi-mark="awaited"` and the one before it `"left"`, for the stylesheet. Both are private.

For that time the list and the track are `position: relative`, to place the drawing, and carry `data-psi-mark="row"`. At rest they stack as they did.

## Measured

- **Contrast of the letters at every 5ms of the way,** in the four themes (Chromium). The lowest per theme, for tabs, segments and links:

  | | Tabs | SegmentedControl | NavBar |
  |---|---|---|---|
  | light | 5.08 | 4.88 | 5.15 |
  | acme | 5.29 | 5.11 | 5.30 |
  | dark | 7.98 | 6.99 | 8.07 |
  | ember | 8.32 | 6.86 | 8.44 |

  The 4.88 is the selected label on its tint, as at rest. The floor is 4.5.
- **The last moment of the way against the picture at rest,** for each story, in Chromium and WebKit, in both directions of writing, and in compact density in Chromium. Tabs: 4 pixels at most. Links: 2 to 4, a column at an end of the line. Segments: 41 at most, faint, at the round ends.
- **On a busy page** (16,000 cells, the processor slowed four times, Chromium), from a press until the page is ready again: tabs 23ms (20 before), segments 25ms (19), links 20ms (8). The usual frame stays at 8 to 9ms. The longest task is 56ms (50), the first press of a `SegmentedControl` or a link.

## Left out

- A row that an app has scaled with `transform` has the mark land up to a pixel beside its place, and then it is there.
- `NavTree`, `Pagination` and `Breadcrumb`: their marks stay as they are.
- A page change with a view transition is the site's own.

## Checks

- Unit: the way (`way.test.ts`): the ends, the walls, a turn halfway, what counts as opaque.
- `travelling-mark.interaction.spec.ts` in Chromium, Firefox and WebKit: each control, both directions, vertical, a list that scrolls, a change halfway, rapid changes, focus and the panel at the moment of the press, a tab that closes, a resize, a neighbour that grows, a choice restored as the page opens, an animation that an app stops, a pressable card, reduced motion, forced colours, print, a theme, and the picture on arrival.
- `vr`: no picture may change.
