---
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

Four patterns for the row between a table's filters and the table (D169). `active-filters` shows the filters in force as tags you can remove, with Clear all. `export-menu` offers file formats, waits while the file is made, and shows the server's words when it refuses. `column-settings` is a dialog where a person chooses the columns to show and their order, by pointer or keyboard; it hands back a layout, or `null` for the default. `table-toolbar` is the three in one row, with the actions at the end of their line however it wraps, in both writing directions. They pass data in and out, so they work above any grid, and they follow `data-psi-density`.

Their presets are modules written by hand and tested, marked `"authored": true` in `patterns.json`, because a generated preset cannot loop over data or move focus: paste one whole, as its own file. New icons: `IconDownload`, `IconColumns` and `IconArrowUp`. A search for "download" no longer finds `IconArrowDown`.

In the MCP server's empty-query overview, topic rows are now `{id, kind, summary}`, as pattern rows already were: the title only repeated the id. Searches with words still return titles.

**Upgrade notes:**

- MCP `search` with an empty query: a topic row has no `title`.
- MCP `search` for "download" finds `IconDownload`, and no longer `IconArrowDown`.
