---
"@handamade/psi-react": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

`StatusTag` shows a status by word, shape and colour: `<StatusTag status="success">Passed</StatusTag>`, with `warning`, `danger` and `neutral`. It is tinted by default, solid with `subtle={false}`, 24 or 20px tall. Each status has its own outline, so it reads without colour, and its label passes AA on a table row at rest, hovered and selected. `StatusGlyph` is the shape on its own, for a legend or a lamp. (D173)

Subtle `success`, `warning` and `danger` Tags are slightly darker in light themes, because their labels fell below AA contrast on hovered and selected table rows. They use three new tokens, `--psi-fg-success-on-tint`, `--psi-fg-warning-on-tint` and `--psi-fg-danger-on-tint`. In a theme you build yourself, the ink is solved against your own page, Panel and rows, from your own `fgSuccess`, `fgWarning` or `fgDanger` when you set one. **Changed:** CSS that sets `--psi-fg-danger` directly no longer recolours a subtle Tag; set `--psi-fg-danger-on-tint` as well.

**Changed:** a `Tag` or a `Count` inside an element with `.psi-struck` is now struck too; the line used to stop at it. Buttons there, and a `Tag` or `Count` inside one, are still not struck. `DescriptionItem` takes `struck` and `struckLabel`, which strike the value and leave the term. `Text` and `DescriptionItem` carry `data-struck`, as `Tag` does.

`Tag` renders an `id` on its label only when it has a dismiss button, and the button's 24px target now ends at the tag's edge, so it no longer gives a scrolling container a scrollbar. The guidance gives statuses their own meanings: `danger` on a status is failed, contradictory or blocking, and the rule that it is only for destructive actions names the action components. In `guidance.json` these are `statusVariants`, and the `success | warning` entry has left `variants`.

**Upgrade notes:**

- `Tag`: the label has an `id` only when the tag has a dismiss button.
- `Tag`: the dismiss button's 24px target ends at the tag's edge. It reached past it.
- `Tag`: a theme CSS file you built and saved before 0.46.0 (with `buildThemeCss`, `psi-theme` or the MCP's `theme`) has no `--psi-fg-success-on-tint`, `--psi-fg-warning-on-tint` or `--psi-fg-danger-on-tint`, so subtle status tags take the wrong text colour, unreadable in a dark theme. Build the file again.
- `Tag`: subtle `success`, `warning` and `danger` text is slightly darker in light themes, and lighter in a dark theme derived from a brand colour. CSS that sets `--psi-fg-success`, `--psi-fg-warning` or `--psi-fg-danger` directly no longer recolours it; set the `-on-tint` token as well.
- `Tag` and `Count`: struck through inside an element with `.psi-struck`, except in a button, and a `Tag` in a `Combobox`.
- `Text`: has `data-struck` when it is struck.
- `guidance.json`: `variants` no longer has the `success | warning` entry. `statusVariants` has one entry per status.
