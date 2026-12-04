---
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Chart colours: six categorical series, `--psi-chart-series-1` to `--psi-chart-series-6`, solved for each theme from six fixed hues. Every series clears 3:1 on the page and on a Panel or Card, and every pair stays apart with normal vision and with protanopia, deuteranopia and tritanopia simulated; the build fails a theme that would break either rule. The values live in `--psi-data-series1` to `--psi-data-series6`. Chart role tokens alias tokens Psi already has: `--psi-chart-muted`, `-axis`, `-grid`, `-baseline` and `-surface`, and `--psi-chart-up`, `-down` and `-warning` for meaning, which should always come with a sign or an arrow. The `theme` tool lists a generated theme's series. (D162)
