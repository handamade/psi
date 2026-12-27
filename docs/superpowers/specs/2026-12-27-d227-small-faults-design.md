# Small faults (D227)

Date: 2026-12-27. Status: **Implemented** on branch `claude/d227-small-faults-3c7775`. Release: 0.50.0.

What was left over from 0.49.0, and an *Escape* that made `main` red in WebKit. Each fault was proven in a failing test or a measurement
before any code changed. The scope is approved; the defaults below are this spec's. D227 was checked free on `main` and every remote branch.

## Decisions

### D227: small faults, each proven first

#### 1. *Escape* with a popover in a `Dialog`

Two specs failed in WebKit on Linux. They have two causes.

**A closed `Dialog` took a key.** WebKit takes the focus out of a closed dialog a frame later, up to 138ms on CI. A key pressed until then still
reached the dialog, which kept it from the page and called `onClose("esc")` a second time. A closed `Dialog` now leaves the key alone.

- Can a person meet it? Hardly: they must press *Escape* within about a tenth of a second of the close, when nothing got the focus back.

**`Dialog` stopped waiting too early.** After an *Escape* that closes an app's own native `popover="auto"`, WebKit asks the dialog to close too, with a
`cancel`. `Dialog` ignores that one (D218), and did so until the key came up. On Linux `cancel` can come after that. In all 239 failures logged on CI the
order was `keydown`, `beforetoggle`, `keyup`, `cancel`, `toggle`. So `Dialog` now waits for the popover's `toggle`, or for the next key or press.

- Can a person meet it? Yes, in WebKit on Linux, when the page is busy while the key is down. On a Mac `cancel` came before `keyup` in all 10 tries.
- Psi's own `Popover`, `Menu` and `Combobox` were not affected: they take the key themselves.

Measured on CI's Linux image, 150 tries of each before and 100 after, 8 workers:

| | Failed before | Failed after |
| --- | --- | --- |
| Key right after the dialog closed | 17 of 150 | 0 of 100 |
| Native popover, idle page | 4 of 150 | 0 of 100 |
| Native popover, page busy for 200ms | 73 of 150 | 0 of 100 |

With 4 workers after it, none of 300 failed either. No retry and no longer wait was added.

#### 2. A disabled link in a `Menu`

- A router's link that turns disabled is replaced by another element. `Menu` already gave the focus to the item in the same place (D131), so the plain case held.
- It went to the **next** item when an item above left in the same update. The focus is now handed from the old element to the new one.
- `Tab` did that already (D211). Both use one hook, `useKeptFocus`.
- `Tab` also gets the tab stop back with the focus. After an arrow key to a disabled link that then came back to life, no tab of the list had one.

#### 3. Keys of an input method

Safari sends the key that ends a composition after the composition, with `isComposing` false and `keyCode` 229. A place that tests `isComposing` alone takes it for a
key of its own: *Escape* to drop a Japanese word closed the dialog around the field. One function, `isComposing`, now tests both in:

- `Dialog`, `Popover`, the sidebar of `AppShell` as an overlay, tooltips and hints: *Escape*.
- `AppShell`'s F6 and `Toast`'s F8.
- `Pagination`'s page field had its own copy of the test.

`Combobox` tested neither. The finding went to the pull request for its long lists, which cured it (D226).

#### 4. `Count` in a row that stretches its items

- An `attention` count was as tall as an app's own flex row or grid: 32px beside a button, where the pill is 16px. It now keeps 16px.
- **At the start of the row**, where a `Tag` is. The middle would need `align-self` or auto margins, and both move it in a row aligned by baseline or at the start.
- A neutral count has no box to see. It still fills the row, so its number stays in the middle.
- Psi's `Stack` centres a row by default, so only `align="stretch"` or a row of the app's own is affected. A `block-size` of the app's own still wins.

#### 5. The line through the spaces of a struck cell

- In a struck `TableCell` with several tags the line also ran through the spaces between them, as small dashes. The tags draw lines of their own.
- The box's own line is now left out where everything in it is a `Tag`, a `StatusTag` or a `Count`, with nothing but blanks between them. The same in a
  struck `DescriptionItem`.
- **Everything else keeps its line**: text, a `span`, text beside tags, and an app's own component, one that renders a `Tag` included. Psi cannot know what it draws.
- CSS cannot do it: it cannot tell a blank between two tags from words between them. So the component compares its children. A cell that is not struck does not.
- It is a `style` on the cell, because `.psi-struck` is a utility and wins over a component's stylesheet. The class stays, since the tags are struck by it, and
  a `text-decoration` in the app's own `style` stays as it is.

#### 6. `position-visibility` in `Tooltip`

- Chromium renamed `anchors-visible` to `anchor-visible`, and warns on every page whose stylesheet has the old word as a value.
- Chromium 149 knows only the old word, 159 warns, WebKit 26.5 knows both. Listing both still warns, and so does the old word inside `@supports not (…)`.
- The old word is now in a custom property, inside such a block. Measured: no warning in either Chromium, and the right computed value in each.

## The browser's own faults, left alone

| What | Proof |
| --- | --- |
| 4px of a text field at the end of a long `Dialog` body lie under the edge, WebKit on Linux | A page without Psi does the same: focus scrolls to the letters of an `input` and not to its edge. With a padding of 0, 4 and 12px, 2, 6 and 14px stay hidden. A `button` in its place shows whole. On a Mac both are right. The two specs stay marked `knownFault`. |
| A growing `Textarea` straight in an app's own grid keeps its height in Safari | A page without Psi does the same: a `textarea` with `field-sizing: content` and a `min-block-size`, in a grid, stays 74px for 292px of text. Without the minimum, or in a block, it is right. |
| A popup that is open while the page moves keeps its side | It does not hold in WebKit 26.5 any more, on Linux or a Mac: `Popover`, `Menu` and a bare page turn over at once, after a jump, a wheel, a scroll in a box and a change of layout. Chromium 149 does keep the side of a `Menu` and a `Popover`, up to 102px out of the window. Chromium 159 does not. |
| The story `components-combobox--open-in-dialog` draws one of two pictures on a Mac | Every box is the same in both. When the popup is painted again, with nothing else changed, 14 of 14 pages end in one picture. So it is the way Chromium draws text on a Mac. Linux, where the baselines are, draws one. |

## Not tested

- A real input method. The keys are the ones Safari is known to send, given by a test.
- Safari itself, by hand.
- Why Chromium 149 keeps the side of Psi's popups but not of the bare page's.
