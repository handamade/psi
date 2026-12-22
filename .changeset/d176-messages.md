---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Messages can hold a long list, fit a narrow column, and give focus back. (D176)

**New:** `ScrollRegion` is a box that scrolls once its content is taller than 320px, or than `maxBlockSize`. Put a long list in one inside an `InlineAlert`, and the count above it stays in view. It has a required name, is a tab stop and draws the focus ring. `--psi-scroll-region-max-height` sets the height for a theme.

**Changed in `Banner` and `InlineAlert`:**

- Below 480px of its own width, the action moves under the message, and so does an action too wide to leave the message room. The dismiss button stays at the top.
- The action and the dismiss button are centred on the first line of text. A short message with an action is up to 12px shorter, and one without an action has 12px more room for its text.
- Every block in the message is 8px from the next: lists, `<div>`s and a `ScrollRegion`, not only paragraphs. If you spaced them yourself, remove your margins.
- When the message goes away with focus inside, or the pressed action does, focus returns to the element that had it before. It used to fall to the page. `onFocusReturn` can redirect it.
- The message and the action share a new `<div>`, so a selector for a direct child of the root no longer finds them.

**Fixed:**

- A string of 30 or more characters with no space in it, such as an identifier, wraps in the label and the message of a `Field`, and in `Banner`, `InlineAlert` and `Toast`. It used to run out of the box, and in a `Field` it took the control with it.
- `Banner` has an edge in Windows high contrast mode.
- `ToastRegion` remembers where focus came from when you switch to another window and back, and no longer takes the page itself for that place.
