---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

Themes of your own (D215).

- `psi-theme check` and `checkThemeCss` also name a value that Psi itself wrote in an earlier release and has changed since, with that release and the value now. A value you chose is not called a fault: one Psi never wrote is never listed, and one you keep on purpose is not listed once the theme is built again. The result has a new part, `outdated`.
- They find a theme behind any selector: `:where([data-psi-theme="x"])`, `body[data-psi-theme="x"]`, a nested rule, a class such as `.dark`, or `:root` for a dark page (`@media (prefers-color-scheme: dark)`) beside a light one. A rule that changes a few colors of `light`, `dark` or `:root` is no longer taken for a theme.
- `serializeCustomerTheme` writes all of a theme's `componentOverrides`, not only the corner radius.
- The label of a `danger-subtle` button reads at 4.5:1 or more in every theme, on a hovered and on a selected row too. In themes made from a brand it was as low as 3.59:1.
- New token: `--psi-disabled-opacity`, `0.4`, how much of a disabled control shows. A theme sets it in `componentOverrides` as `"disabled-opacity"`, and every control Psi fades follows, a control of your own with `psi-control` too.
- `.psi-control`: a disabled control is the system's grey at full strength in forced colours (a high-contrast mode), as Psi's own controls are. It was faded to 0.4.
- The motion docs list the three motions that no preset covers, with their times.

**Upgrade notes:**

- `psi-theme check`: a theme file that passed can fail, for a value Psi has changed or for a theme it did not find before. Build the theme again.
- `checkThemeCss`: each result has `outdated` beside `missing`, and there is one more result for each theme behind another selector. It has `condition` too when the CSS has that theme more than once. A test that compares the whole result needs the new part.
- `Button`: in a theme you build again, a `danger-subtle` label can be a stronger red. Psi's own themes keep theirs.
- `Button`: a theme that already sets `button-danger-subtle-fg` to `var(--psi-fg-danger-on-tint)` gets a stronger label under the pointer and pressed, once it is built again.
- `serializeCustomerTheme`: the file it writes can have `button-danger-subtle-fg` in `componentOverrides`. Keep it: without it Psi's own token build refuses the theme.
- A built theme has one more line, `--_psi-defaults`. It paints nothing.
- `.psi-control`: in forced colours a disabled box, its text and what it holds are `GrayText`, not faded. This also beats a colour of your own inside the box.
