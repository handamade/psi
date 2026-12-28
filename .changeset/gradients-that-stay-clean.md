---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
"@handamade/psi-mcp": minor
---

Gradients for promos and landing pages, in each theme's own colours (D234).

- **Three classes.** `.psi-gradient-hero` for the header of a landing page, which fades into the page. `.psi-gradient-promo` for the one loud surface of a page. `.psi-gradient-feature` for a quiet surface that can repeat. Each sets the background and the text colour; padding and corners are yours.
- **They stay clean.** The colour does not go grey in the middle, turn into a rainbow or show an edge, in any brand.
- **Text on them reads everywhere.** The build measures it along the whole gradient, not only at the ends, and fails under WCAG AA.
- **A brand gets its own.** `buildThemeCss`, `psi-theme` and the MCP's `theme` work out all three from its accent. To choose an end yourself, set `gradientPromoTo` and the like in `overrides`.
- **On a promo**, `Text`, `PageHeading`, `Link`, and `outline` and `ghost` buttons take its text colour by themselves. Make the main button `neutral`.

In your own CSS use `background: var(--psi-gradient-promo)`. The Color page has examples and says when not to use one.

**Upgrade notes:**

- Themes: `psi-theme check` lists six missing custom properties, `--psi-gradient-…-from` and `-to`, for a theme file built before this version. Nothing else changes until you use a gradient; then build the file again.
- Tokens: `resolved/<theme>.json`, `dtcg/<theme>.json` and a theme's `customProperties` have new entries for the gradients.
