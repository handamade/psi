---
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

One name for one thing, and documentation that says what the code does (D208).

- `Combobox`: `onValueChange`, the name every other component with a value uses. `onChange` still works until 1.0, and says in development that it was renamed.
- `Chip`: `count` for a number after the label.
- 15 more components, five of them charts, take a `ref`: each item of a `Menu`, `NavGroup`, both pagers and `PointTooltip` among them.
- A new guide, *Keyboard shortcuts*: a hook to copy, which goes by the letter on any keyboard layout, stays quiet behind an open dialog and names its keys to a screen reader.
- The *Focus* guide says where focus goes when a row's action removes the row, and after an Undo. The *Forms* guide says where a filter without a visible label shows its error.
- Each component's page lists the native attributes worth knowing, and which defaults are numbers or booleans.
- The presets `filter-form` and `filter-toolbar` have options in their selects, `date-range-filter` lines up when one date has an error, and `account-menu` keeps a long name on one line.
- No test's types are in the published packages any more.

**Upgrade notes:**

- `Combobox`: with `onChange`, each one warns in development that it is now `onValueChange`. It is called as before.
