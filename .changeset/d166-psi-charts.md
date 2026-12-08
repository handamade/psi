---
"@handamade/psi-charts": minor
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

New package `@handamade/psi-charts`: `BarChart` (grouped and stacked, vertical and horizontal), `LineChart`, `Sparkline`, `Stat` and `ChartTable`, on visx 4. They take a typed table whose columns say what they hold, so every number and date formats itself, and money is integer minor units with a required currency. Each chart switches to a table, reads by arrow keys through a polite live region, and tells series apart by order, legend, marker shapes and direct labels as well as colour. They draw only with `--psi-chart-*`: six series in order, then Other and comparisons in `--psi-chart-muted`. A page that draws charts imports `@handamade/psi-charts/styles` after the five Psi stylesheets; development builds warn when it is missing. `--psi-chart-muted` now aliases `--psi-border-control` (it was `--psi-fg-tertiary`, under 3:1 in light and acme), and the chart family gains `--psi-chart-focus-ring`. The MCP serves and checks the chart components. (D166)
