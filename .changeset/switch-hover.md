---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

`Switch` answers the pointer (D240): under a mouse the thumb leans 2px toward where it goes, on or off, and a press takes it the rest of the way. After a click it is round until the pointer comes back. `--psi-press-give` sets both, and `0px` turns both off. A finger, a disabled switch and `prefers-reduced-motion` get none of it.

**Upgrade notes:**

- `Switch`: while a mouse or a pen is over it, its thumb is 2px wider and its label carries `data-psi-switch-lean`. `--psi-press-give: 0px` on `:root` turns the movement off, with that of the press.
