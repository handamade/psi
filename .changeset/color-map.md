---
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Themes from colors you already have. A brand for `deriveTheme` takes `anchors`: an `accent`, a `paper` for the page and an `ink` for the text, each optional. The accent is kept exactly wherever it can be a button, with a white or a dark label; where it cannot, only its lightness moves, as little as it can. The light tints and the dark surfaces take those colors too, so that they do not turn grey or near black. Both themes still pass every contrast check.

`serializeThemeScript(pair)` writes a build script for your own repository, with both definitions, that builds them into one stylesheet.

The docs have a new page, Color map: colors sorted by how well they read, to press and to copy, and eight combinations of three colors that become a light and a dark theme to take with you.

**Upgrade notes:** none
