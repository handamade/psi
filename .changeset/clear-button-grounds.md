---
"@handamade/psi-tokens": minor
---

A button without a ground answers the pointer (D239).

- **`Button`, `IconButton`**: when a theme takes a button's ground away, with `"button-neutral-bg": "var(--psi-transparent)"` in `componentOverrides`, `buildThemeCss` now writes its hovered and pressed grounds: 8% and 11% of the label's own colour. There was none, or a black one on `accent-subtle` and `danger-subtle`. It works for every variant but `ghost` and `outline`, which have their own.

**Upgrade notes:**

- Themes of your own: a theme that clears a button's ground gets a hovered and a pressed ground when you build it again. To have none, set `button-<variant>-bg-hover` to `var(--psi-transparent)` as well. Any other theme's CSS is the same.
