---
"@handamade/psi-mcp": minor
"@handamade/psi-react": patch
---

The MCP server's `search` finds a token by the name CSS uses, such as `--psi-bg-primary` or `var(--psi-bg-primary)`, and `get` takes it too. Any other `--psi-*` name finds the pages about it.

An empty `search` answers with one row for each kind of page. It names every topic, guide, component, pattern and hook, in fewer characters than before.

`check` reports a chart prop, such as `x` or `series`, that names a column its data does not have, and a `Split` with one or three panes. It reads a snippet of imports followed by several elements without a wrapper, and prose between two elements.

The `app-shell` pattern folds its sidebar with an icon button and has an icon on each top-level entry. `empty-state` asks which heading the list is under. `row-actions` names its row in the menu button.

`PageHeading`'s page says where a description under the title goes.

**Upgrade notes:**

- `search` of the MCP server: the answer to an empty query has one row for all patterns (`pattern:*`) and one for all topics (`topic:*`), where it had a row for each. A program that reads those rows finds the names in the row's `summary`, or with `get pattern:*`.
- `check` of the MCP server: a snippet that passed can have a new finding, `unknown-column`, or a `slot` finding for a `Split` without exactly two panes.
- `Split`: its slot's `cardinality` in `dist/manifest.json` is `2..2`. It was `1..*`. The component is the same.
