---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
"@handamade/psi-mcp": minor
---

The label of a `danger-subtle` `Button` reads at 4.5:1 when hovered and pressed, on the page, a Panel, a hovered row and a selected one, in Psi's themes and in generated ones (D207). It grows stronger with its background, as the `accent-subtle` one does. The background and the look at rest are the same.

**Upgrade notes:**

- `Button`: the text of `danger-subtle` is stronger while hovered and pressed: darker in a light theme, lighter in a dark one. A theme that sets `button-danger-subtle-fg` keeps its label in every state. An app that sets `--psi-button-danger-subtle-fg` in CSS of its own sets `-fg-hover` and `-fg-active` as well.
