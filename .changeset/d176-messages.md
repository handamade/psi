---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Messages can hold a long list, fit a narrow column, and give focus back. (D176)

**New:** `LongList` is a list that starts as its first item and a button, "Show 17 more". Pressed, it shows every item and "Show less", and past 320px the items scroll above the button. Use it in an `InlineAlert` for the rows an upload refused. Pass every item as an `<li>`; it keeps its own state. `moreLabel` and `lessLabel` take translated words.

**New:** `ScrollRegion` is a box that scrolls once its content is taller than 320px, or than `maxBlockSize`: a log, or terms. It has a required name, is a tab stop and draws the focus ring. `--psi-scroll-region-max-height` sets the height for a theme.

**Changed in `Banner` and `InlineAlert`:**

- Below 480px of its own width, the action moves under the message, and so does an action too wide to leave the message room. The dismiss button stays at the top.
- The action and the dismiss button are centred on the first line of text. A short message with an action is up to 12px shorter, and one without an action has 12px more room for its text.
- A `ghost` action lines up by its label: with the text when it is under the message, with the padding when it is at the end. It used to sit 12px further in. An action of any other variant is where it was. The same holds at the end of a `Toast`. `Button` carries `data-variant`.
- Every block in the message is 8px from the next: lists, `<div>`s, a `LongList` and a `ScrollRegion`, not only paragraphs. If you spaced them yourself, remove your margins.
- When the message goes away with focus inside, or the pressed action does, focus returns to the element that had it before. It used to fall to the page. `onFocusReturn` can redirect it.
- The message and the action share a new `<div>`, so a selector for a direct child of the root no longer finds them.

**Fixed:**

- The X of a `Banner`, a `Toast` and a `Dialog` lines up with the padding. It was 10px further in than the icon or text at the start, and 22px in a `Toast` without an action. In a `Dialog` it is now as far from the top as from the side. A `Dialog` without a title has it at the end, not the start, and a long title no longer squeezes it.
- A string of 30 or more characters with no space in it, such as an identifier, wraps in the label and the message of a `Field`, and in `Banner`, `InlineAlert` and `Toast`. It used to run out of the box, and in a `Field` it took the control with it.
- `Banner` has an edge in Windows high contrast mode.
- `ToastRegion` remembers where focus came from when you switch to another window and back, and no longer takes the page itself for that place.

**Upgrade notes:**

- `Banner` and `InlineAlert`: the message and the action share a new `<div>`, so neither is a direct child of the root.
- `Banner` and `InlineAlert`: below 480px of its own width the action is under the message, and an action that would leave the message less than 160px is under it at any width.
- `Banner` and `InlineAlert`: the action and the X are centred on the first line of text. A short message with an action is up to 12px shorter.
- `Banner` and `InlineAlert`: a message with no action has 12px more room for its text, so it may wrap later.
- `Banner` and `InlineAlert`: every block in the message is 8px from the next, also a list or a `<div>`. Remove margins you added for that.
- `Banner` and `InlineAlert`: when the message, or the control in it that has focus, is removed, focus goes back to the element that had it before. It used to fall to the page. `onFocusReturn` redirects or declines it.
- `Banner`: has a border in forced colours.
- `Banner`, `InlineAlert` and `Toast`: a `ghost` action at the end, with no X after it, sits further out, so its label ends at the padding.
- `Banner`, `Toast` and `Dialog`: the X is 10px nearer the end edge, and 22px in a `Toast` with no action. An action before the X moves with it. In a `Dialog` the X is also 10px higher.
- `Dialog`: without a `title` or a `description`, the X is at the end. It was at the start.
- `Dialog`: a long title or description no longer squeezes the X, so its text may wrap sooner.
- `Banner`, `InlineAlert`, `Toast` and `Field`: a string too long for its line wraps instead of running out of the box. In a `Field` only a string of 30 or more characters with no space does, and that label or message has `data-long-word`.
- `Button`: has `data-variant`. One you pass yourself wins.
- `ToastRegion`: after a switch to another window and back, a removed toast still returns focus to where it came from, and never to the page itself.
