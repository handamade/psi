---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

Prices and trading buttons (D223).

- **`Price`** is new: a market price with the two pip digits large, the last one raised and the rest small, in figures of equal width. It never rounds, follows the locale of `PsiProvider`, and a screen reader hears one plain number. `move` shows the last move, `stale` a price that is out of date, and a missing price is a dash.
- **`Button`** takes `caption`, a small line over its label. The label under it is never cut, so a price in a button is always whole.
- **`Button`** has two new variants, `buy` and `sell`, in the market's blue and red. A theme changes them with `--psi-button-buy-*` and `--psi-button-sell-*`.
- **`Card`** takes `selectedMark={false}`: a chosen card without the check mark and without the room for it. Its edge is thicker instead.

**Upgrade notes:**

- `Button`: the type of `variant` has two more names, `buy` and `sell`, for `CopyButton` and `FileTrigger` too. A `Record` of your own with a key for every variant needs them to compile.
- `psi-theme`: a theme that sets its own market colours, or the surfaces they lie on, can get a new warning, when a buy or sell button would not read under the pointer or pressed. The theme still builds.
