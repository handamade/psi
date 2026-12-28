---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

Movement: a spring, a switch with some weight, and controls that answer a press (D229).

- **A spring** is in the motion tokens: `--psi-ease-spring`, and a preset for it, `settle` (`--psi-motion-settle-duration`, `--psi-motion-settle-ease`), for what travels and lands or what a hand lets go. It is worked out from a stiffness and a damping, never typed. A browser without `linear()` gets `--psi-ease-soft`. A theme sets its own with `motion-settle-ease`, and `prefers-reduced-motion` stills it.
- **`Switch`**: the thumb lands on the spring, and while it is held it stretches a little toward where it goes. It travels with `translate`, so no frame needs a layout.
- **The press**: `Button`, `IconButton`, `Chip` and a `Card` with a `CardAction` give a little while they are held, 2px a side whatever their size, and spring back. Nothing around them moves, and a press on the very edge still clicks. `--psi-press-give` is how far, on an element or in a theme (0px to 4px); 0px turns it off. Buy and sell buttons, buttons in a `ButtonGroup`, and controls that are disabled or busy change colour only.
- Guidance on when to use the spring, and when not, is on the Motion page, in `llms.txt` and in `guidance.json`.

**Upgrade notes:**

- `Button`, `IconButton`, `Chip`, `Card` with a `CardAction`: a press draws them 2px smaller on each side while it lasts. `--psi-press-give: 0px` on `:root` turns it off.
- `Button`, `IconButton`, `Chip`, `Card` with a `CardAction`: after the first press the element has a private custom property in its `style` attribute. A snapshot of the markup taken after a press shows it.
- `Button`, `IconButton`, `Chip`, `Card`: `scale` is in their `transition`, and is set while they are held. CSS of your own that scales a held one competes with it.
- `Switch`: the thumb takes 350ms to land, not 150ms, passes its place by under 1px on the way, and is 4px wider while it is held. At rest it looks the same.
- `Switch`: the thumb is placed with `translate`, not `inset-inline-start`, and moves on the `settle` preset, not on `feedback`. A theme or a region that changed `feedback` to change the thumb, such as `--psi-motion-feedback-duration: 0s`, now sets `settle` too.
- `Card`: it has a `transition` at all times, for `scale`. A `transition` of your own on a card, a button or a chip replaces it: the give is then drawn at once, unless you add `scale` to yours.
