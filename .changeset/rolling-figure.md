---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

A figure that rolls to its new value (D233).

- **`RollingFigure`** is a number whose digits turn to the new one when it changes, like a counter: `<RollingFigure value={total} format={{ kind: "money", currency: "EUR" }} />`. It is for a total or a headline figure on a dashboard, not for live prices.
- It is ordinary text in the font, size and colour around it, written by `useFormat`'s formats in the app's language. The new number is there at once to copy, print and read aloud, and the turning digits are only drawn over it.
- Its digits are of equal width, so while there are as many of them nothing beside the figure moves. A new value halfway goes on from where the digits are. It does not roll when it first appears, and not under `prefers-reduced-motion`.
- It announces nothing by itself. Its page shows how to say a change that matters, and when not to use it.

**Upgrade notes:** none
