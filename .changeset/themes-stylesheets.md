---
"@handamade/psi-tokens": minor
"@handamade/psi-react": minor
---

**A theme check that helps.** A contrast warning from `buildThemeCss` or `psi-theme` ends with what cures it: which entry of the theme to set, and a value that passes. A `ThemeGateError` ends with the values that cure it together, and holds them in `cures`; `partial` says that some color has none. A ratio just under its limit reads under it: 4.49, where it said "4.5 (need 4.5)".

**Accent text that reads in an alert.** A theme that leaves `fgAccent` to Psi gets it made darker, or lighter on a dark base, until a link reads at 4.5:1 on the backgrounds of `InlineAlert` and `Banner`. Psi's own four themes passed and do not change. (D219)

**Warnings a tool can read.** `buildThemeCss` returns `details` beside `warnings`: the same list as objects, with a `code`, its parts and the text. New warning codes in this release, the first ones: `gamut`, `contrast`, `tint-separation`, `chart-distance`, `market-distance` and `unchecked`. `THEME_WARNING_CODES` lists them, and a release that adds one names it here. New exports: `THEME_WARNING_CODES` and the types `ThemeWarning`, `ThemeWarningCode` and `ThemeCure`.

**A tree menu that follows the app.** `--psi-nav-tree-item-fg-current` and `--psi-nav-tree-item-bg-current` set on any element reach the parent of the current screen and the current entry under the pointer, as they did before 0.47.0. `--psi-nav-tree-item-fg-parent` and `--psi-nav-tree-item-bg-current-hover` still win where you set them.

**One stylesheet stays the choice.** The Installation page says so, with the sizes: leaving out the date pickers, `Combobox` and charts would save 3 kB of 38 with gzip.

**Upgrade notes:**

- `NavTree`: where your CSS sets `--psi-nav-tree-item-fg-current` or `--psi-nav-tree-item-bg-current` on an element, and not the parent's or the hover's own token, the parent entry and the current entry under the pointer take your color. They had the theme's.
- `NavTree`: `--psi-nav-tree-item-fg-parent` and `--psi-nav-tree-item-bg-current-hover` have no value until something sets them. A rule of your own that reads one needs a fallback: `var(--psi-nav-tree-item-fg-parent, var(--psi-nav-tree-item-fg-current))`.
- Themes you build: when you build one again, `--psi-fg-accent` can be darker (lighter on a dark base), and with it links, the focus ring, `--psi-fill-tint-accent` and the label of an accent tag. It happens where a link missed 4.5:1 in an alert and the theme does not set `fgAccent`. On a page near Psi's own it is one to three hundredths of lightness, and more where the theme makes an alert's tint stronger. Set `overrides.fgAccent` to keep a color.
- Themes you built earlier: build one again if its `componentOverrides` give another token `var(--psi-nav-tree-item-fg-parent)` or `var(--psi-nav-tree-item-bg-current-hover)` as its value. The old file names them without the fallback.
- Themes you build: a contrast warning's text is longer, and a few themes that were refused now build. If your check compares the text, compare `details[].code`.
