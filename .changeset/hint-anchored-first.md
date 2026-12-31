---
"@handamade/psi-react": patch
---

**`Tooltip`** has its anchor before it is shown, and so has a `Menu`, `Popover` or `Combobox` that is open from the start. Without it, now that they open with a movement, Firefox drew a panel that turned over at the window's edge as it should, but went on giving `opacity: 0` as its computed style.

**Upgrade notes:** none
