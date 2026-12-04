---
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Chart colours: six categorical series, `--psi-chart-series-1` to `--psi-chart-series-6`, solved for each theme from six fixed hues. Every series clears 3:1 on the page and on a Panel or Card, and every pair stays apart with normal vision and with protanopia, deuteranopia and tritanopia simulated; Psi's build fails any of its own themes that would break either rule. A theme built with `buildThemeCss` or derived for the `theme` tool still fails when a series cannot reach 3:1, but when two series land closer than ΔE 7 on its canvas it ships the best solve with a warning naming the pair, the view and the value. The values live in `--psi-data-series1` to `--psi-data-series6`. Chart role tokens alias tokens Psi already has: `--psi-chart-muted`, `-axis`, `-grid`, `-baseline` and `-surface`, and `--psi-chart-up`, `-down` and `-warning` for meaning, which should always come with a sign or an arrow. The `theme` tool lists a generated theme's series. (D162)
