---
"@handamade/psi-react": minor
"@handamade/psi-charts": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

An MCP server that finds more and checks more (D205).

`check` now reports an `aria-*` or `data-*` attribute on a component that drops it, a label on an icon that is still hidden from screen readers, a chart imported from the wrong Psi package, and a wrong or missing field in a chart's `data`. It reads sibling elements that end in a semicolon. It lists 50 problems at most and says how many are left. It stops after 3 seconds on code the parser cannot finish, and no longer breaks on very deep code. It leaves an element alone when the file has a variable or a parameter with the component's name.

`search` finds the utility classes, `psi-sr-only` among them, and the guides about compact density. The word "icon" no longer brings up every icon. `get` takes `guide:*` and the like, and lists that kind's ids. Every component page says what happens to an attribute its table does not list.

`@handamade/psi-mcp/http` also exports `loadIndex`, and loads the JSX parser only when `check` first runs. `@handamade/psi-tokens/generate` exports `ContrastSolveError`, which `deriveTheme` throws for a color that cannot reach WCAG AA. Both manifests have `forwardsRest` for each component, and each utility family in `guidance.json` has a `description`.

**Upgrade notes:**

- MCP `check`: the same code can get more findings than before, `unknown-field` among them, a new rule. One answer lists 50 findings at most.
- MCP `theme`: a name is at most 59 characters. It was 64, but the dark theme's name adds `-dark`.
- MCP over HTTP: a refused `subscriptions/listen` is no longer written to the log.
