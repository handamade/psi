---
"@handamade/psi-react": minor
---

The mark of the chosen item travels to the new one (D230).

- **`Tabs`**: the line under the selected tab, or beside it in a vertical list, slides to the new tab and takes its length. In a list that scrolls it scrolls along.
- **`SegmentedControl`**: the pill slides to the new segment. Its ends stay round and its ring stays one line wide, and each letter takes the selected colour as the pill passes over it.
- **`NavBar`**: the line under the current link slides when `aria-current` moves while the bar stays, as with a client-side router. After a full page load it is simply there.
- It moves on the `settle` spring. A new choice halfway goes on from where the mark is. It never passes the first or the last item.
- Nothing waits for it: the value, the focus, the panel and what a screen reader hears change at once.
- It is simply there on the first render, after a resize, a new theme or a new density, and when an item comes or goes. With `prefers-reduced-motion`, in forced colours and on paper nothing moves.
- At rest nothing looks different.

**Upgrade notes:**

- `Tabs`, `SegmentedControl`, `NavBar`: for 350ms after a new choice the tab list, the track or the `<header>` holds one more element, `aria-hidden`, and the items carry `data-psi-mark`. In a `SegmentedControl` it holds a copy of each label. Look for tabs and segments by role: a browser test that finds one by its text, or counts the children, can find too many in that time. A test DOM without animations (jsdom) sees nothing of it.
- All three: a screenshot taken in those 350ms shows the mark on its way.
- `Tabs`, `SegmentedControl`: for that time the tab list and the track are `position: relative`, and the track is a stacking context of its own. Something you place absolutely inside them is then placed from there.
- All three: CSS of your own for the selected item's mark (`::after` of a tab, the background and `box-shadow` of a segment, `text-decoration` of a link) holds when the mark has arrived. The travelling one takes its colours from `--psi-tabs-indicator`, `--psi-segmented-*` and the link's own style.
- To have it as it was: `--psi-motion-settle-duration: 0s` on the control or around it.
