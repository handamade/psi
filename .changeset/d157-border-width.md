---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
---

One border width, as a token (D157). `--psi-border-width` (`1px`) is the width of every border Psi draws, `.psi-control` included. Use it for your own: `border: var(--psi-border-width) solid var(--psi-border-faint)`.

- A theme may set it: `componentOverrides: { "border-width": "2px" }`. The theme gate holds it to a px length of 1 or more. Controls with a height token keep their height.
- `--psi-navbar-border-width` now follows it. Its value is still 1px, and `0` still removes the line.
- `resolved/*.json` has `scales.borderWidth`, and the DTCG export has `dimension.borderWidth`.
- Nothing looks different at the default.
