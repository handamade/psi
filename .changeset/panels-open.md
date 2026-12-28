---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

Menus, popovers, date pickers and hints open from the control that was pressed (D231).

- **`Menu`** and its submenus, **`Popover`**, **`DatePicker`**, **`DateRangePicker`** and **`Combobox`** grow from the corner where they meet their control, on the `settle` spring, and close quicker than they opened. The corner is the right one above the control, below it, in right-to-left and beside a menu item.
- Nothing waits for it. Focus, keys, a press outside and Escape work at once. A panel closed halfway through opening turns back from where it is. A closing one takes no press, and a screen reader no longer finds it.
- **`Tooltip`** and the names in `AppShell`'s icon rail move less. From one hint to the next nothing is replayed.
- `--psi-popup-open-scale` (0.9) and `--psi-tooltip-open-scale` (0.96) are the size they open from, in a theme or on one element. `1` leaves only the fade.
- Safari and Firefox show the opening. They close a panel at once, as before, until they can animate an element that leaves the top layer. With `prefers-reduced-motion` nothing moves.

**Upgrade notes:**

- `Menu`, `Popover`, `DatePicker`, `DateRangePicker`, `Combobox`: in Chromium a closed panel is still drawn for 200ms (`display` is not `none` until then). It is inert, and `:popover-open` no longer matches it. A browser test that asks for a hidden panel in the same moment needs to wait.
- `Tooltip`, `AppShell`'s rail: in Chromium the hint's element stays in the page for the same 200ms, without the trigger's `aria-describedby`.
- All of them: `getBoundingClientRect()` on a panel that has just opened can give a smaller box, for up to 350ms. A screenshot taken in that time shows it fading in.
- All of them: the panel has `transform-origin` in its `style` attribute, and `transition`, `scale` and `opacity` in its styles. CSS of your own that sets one of those on a panel competes with it.
- `Popover`, `Menu`: content that your app draws only while the panel is open, as in `<Popover open={open}>{open && <Form />}</Popover>`, now leaves an empty panel to fade for 200ms in Chromium. The same goes for menu items made from a row that is cleared on close. Keep the content while the panel is closed.
- A panel removed from the page while it is open goes at once, as before. To see it close, keep it and change `open`.
