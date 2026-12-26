# Themes and stylesheets: a check that says what to change, coded warnings, a menu that follows the app (D219)

Date: 2026-12-26. Status: **Implemented** on branch `claude/d219-themes-stylesheets`.

Four findings of an app that moved from 0.46.0 to 0.49.0. Each has a way round there. The owner approved the scope; the
defaults below are this spec's. D219 was free on `main` and every remote branch at spec time.

## What was there

Measured on `2b7fa740`.

| Fault | Measured |
| --- | --- |
| A pair that misses by a hair | A ratio of 4.497 is printed `4.5 (need 4.5)`: it is rounded to two places before it is shown |
| The message names no cure | An app has to know that `fgAccent` is a formula with a fixed lightness, 0.48 in a light theme, and that a new accent does not change it |
| Warnings are texts alone | A tool that refuses a shifted colour and lets a contrast warning pass has to read English |
| `NavTree`: a colour set on the tree itself | `item-fg-current` no longer reaches the entry above the current screen, nor `item-bg-current` the current entry under the pointer |
| The size of the stylesheets | `styles` went from 98 to 171 kB between 0.46.0 and 0.49.0, `components.css` from 48 to 75 kB |

**`fgAccent` on the background of an alert.** Psi's own themes read 4.72 (`light`), 6.14 (`dark`), 5.13 (`acme`) and 6.52
(`ember`) at the lowest. An app's theme, with 360 accents (72 hues, 5 strengths) on each page:

| Page, `l` | Misses | Of these, the theme is refused | Lowest | Lightness that passes |
| --- | --- | --- | --- | --- |
| 1.00, 0.98 | 0 | 0 | | |
| 0.97 | 3 | 0 | 4.49 | 0.47 |
| 0.96 (Psi's own) | 67 | 0 | 4.37 | 0.47 |
| 0.95 | 132 | 3 | 4.27 | 0.47, 0.46 |
| 0.94 | 214 | 78 | 4.12 | 0.47 to 0.45 |
| 0.93 | 263 | 146 | 4.01 | 0.47 to 0.45 |

No dark theme misses. "Refused" is a theme whose accent also misses a pair that stops the build, such as the accent on a Panel.

**The stylesheets.** One production build with Vite 6 for each row, all five files, `light` as the theme. kB raw / gzip / brotli:

| What the app imports | All five files | `components.css` | `styles` |
| --- | --- | --- | --- |
| Everything, as now | 268.6 / 37.6 / 30.7 | 75.4 / 8.1 / 6.3 | 171.2 / 25.6 / 21.6 |
| Without the date pickers | 261.1 / 36.3 / 29.6 | 73.8 / 7.9 / 6.2 | 165.2 / 24.5 / 20.7 |
| Without `Combobox` | 256.0 / 36.1 / 29.6 | 70.7 / 7.6 / 6.0 | 162.9 / 24.6 / 20.8 |
| Without the chart tokens | 265.2 / 37.1 / 30.4 | 71.6 / 7.5 / 6.0 | the same |
| **Without all three** | **245.1 / 34.4 / 28.3** | 65.4 / 6.9 / 5.6 | 156.8 / 23.5 / 19.8 |
| Without 13 parts an operations console might not use | 215.1 / 30.5 / 25.3 | 54.4 / 5.9 / 4.8 | 136.8 / 20.7 / 17.6 |
| Twelve parts alone | 85.0 / 12.8 / 10.8 | 18.6 / 2.3 / 1.9 | 39.2 / 6.5 / 5.7 |

The charts' own rules are a file of their own already.

## Decisions

### D219: a theme's check says what to change, and a new token never takes an app's colour away

#### 1. The theme check

- **A ratio that misses reads below its limit.** 4.497 is printed `4.49`. Only where rounding would reach the limit; every other
  number is as it was. In the texts, in `ThemeGateError` and in what the functions return.
- **The message says what cures it:** `… is 4.49 (need 4.5); to cure it, set overrides.fgAccent to token({ from: slot.accent,
  l: set(0.47), c: set(0.1298) })`. The value is the nearest that works, in steps of 0.01 of lightness, or of alpha for a colour
  that has one. It is tried before it is printed: the theme is put together with it and goes through the gate, and it counts
  only if its own warning is gone, no other appeared, and no other colour that misses lost more than 0.1. Where no such value is
  found, the message has no cure. Nor on a page no chart series can be solved for: there the page is what to change.
- **For a component's own text** the cure is an entry in `componentOverrides`: the first one on the way to the colour that the theme set.
  Where the theme set the text or its background and not the other, only that component's text moves.
- **A neutral tint too thin to see** because the build thinned it under the theme's own pale `fgSecondary`: the cure is `fgSecondary`.
- **`ThemeGateError` lists cures too**, at the end, and holds them in `cures`. They are found one after another, each on the theme with
  those before it, so together they pass, and a colour that others are made from is listed alone. `partial` says that some colour has none.
- **`fgAccent` is solved for the backgrounds of an alert, in an app's theme that leaves it to Psi.** Darker on a light base, by
  hundredths, until every pair it is held to passes, as the label of a tag is. A theme that passes keeps its colour to the digit. Psi's
  own four do, so their files do not change. A theme that sets `fgAccent` keeps its own and gets the message.
- **What moves with it:** the focus ring and the accent tint are made of `fgAccent`. A few themes that were refused now build.
- **`fgDanger` is not solved.** None missed in the sweep, and D215 left it alone because it would change every error text.

#### 2. Warnings a tool can read

`buildThemeCss` returns `details` beside `warnings`: one object for each text, in the same order. `message` is that text.

| `code` | Says | Parts |
| --- | --- | --- |
| `gamut` | sRGB cannot show the colour, so it was moved | `token`, `deltaE`, `hex` |
| `contrast` | Text under its limit | `group` (`tints`, `alerts`, `market`), `fg`, `bg`, `over`, `ratio`, `minRatio`, `preset`, `cure` |
| `tint-separation` | A neutral tag cannot be told from its surface | `fg`, `bg`, `over`, `ratio`, `minRatio`, `cure` |
| `chart-distance` | Two chart series look alike | `a`, `b`, `view`, `deltaE`, `minDeltaE` |
| `market-distance` | Up and down, or buy and sell, look alike | The same, and `preset` |
| `unchecked` | The gate cannot compute a value | `token` |

- `warnings` is made from `details`, so the two cannot differ.
- `cure` is a piece of a theme definition, `{ overrides }` or `{ componentOverrides }`, to merge as it is.
- **A code is a promise.** `THEME_WARNING_CODES` lists them. A release that adds one names it in its notes, and the docs say so:
  a tool lets a code it does not know pass, or stops on it, but by its own choice. A test holds the docs to the list.

#### 3. A token that splits off an older one follows it where the part uses it

A custom property with a default is worked out where it is declared, at the theme. `item-fg-parent: var(--psi-nav-tree-item-fg-current)`
there is the theme's colour, whatever the app sets further in.

- **The new token has no value of its own.** `components.css` writes `initial`, and the part reads
  `var(--psi-nav-tree-item-fg-parent, var(--psi-nav-tree-item-fg-current))`. A theme's or an app's own value still wins.
  `initial`, and not nothing: a theme inside another must not take the outer one's value.
- **The registry still says what it follows,** so the docs, the scope gate and the contrast gate read the older token when the new one is not set.
  A theme that writes `initial` for it means the same. A theme's own value that names a split token is written with the older one after it, unless the theme sets the split token too:
  then it has a value, and the fallback could close a circle.
- **What an app loses:** `var(--psi-nav-tree-item-fg-parent)` in a rule of its own, without a fallback, has no value.
- **The rule for the next one** is `SPLIT_TOKENS` in `src/emit/split-tokens.ts`. A test fails when a colour of a component starts to read
  another component token and nobody has said which of the two it is, and when a part reads a split token without its fallback.

**Every component token added since 0.46.0 that takes another's value was looked at:**

| Tokens | Same fault? |
| --- | --- |
| `nav-tree-item-fg-parent`, `nav-tree-item-bg-current-hover` | Yes. Cured here |
| `button-accent-subtle-fg-hover`, `-active`, `button-danger-subtle-fg-hover`, `-active` (0.48.0) | Yes: an app's own label colour on one button is lost under the pointer. `Button` belongs to another change, see *Follow-ups* |
| `app-shell-rail-current-bg`, `-indicator`, `-indicator-width` | New paint, so nothing was lost. But a colour set on the tree does not reach the rail. The same |
| `combobox-default-*`, `chart-table-*` | Sizes. D174 made the default size a row of its own in every sized part; to change it, an app sets that row |
| `popover-*`, `chip-*`, `button-group-*`, `calendar-*`, `pagination-*`, `textarea-*`, `status-tag-*` | No: a new part, or the older token was never read there |

#### 4. One stylesheet stays the choice

Without the date pickers, `Combobox` and charts an app saves **3.2 kB gzip of 37.6, or 2.4 kB brotli of 30.7**: under a tenth, once, in a file the
browser keeps. For that every app would have a list to keep, and a part whose file is missing renders with no style. Parts use each other
(a date picker is an `Input`, a `Popover` and two `IconButton`s), so the list is not the parts the app names. It is not built. The
installation guide says that one file is the choice, with the numbers.

A site of a dozen parts would save 25 kB gzip. If such an app asks, that is the case to weigh again.

## Defaults taken

| Question | Default |
| --- | --- |
| Floor every ratio? | No, only one that would reach its limit. The other numbers in tests and notes stay |
| Name of the new array | `details`. `warnings` keeps its name and shape |
| One code for text on tints, in alerts and in the market | One, `contrast`, with `group`: a tool that lets contrast pass has one name to write |
| Steps of a cure | 0.01, the step of every other solve |
| Which token to suggest | The text's, never the background's: a background carries other text |

**How often a cure is found:** 192 themes (8 accents, 8 pages, light and dark, the accent as Psi has it or 0.02 and 0.05 too pale). 63
are refused and each names a cure. The others have 22 contrast warnings and each has a cure. The slowest took about half a
second, and a theme with no miss takes about 10 ms.

## Out of scope

New themes and colours, `fgDanger`, other changes of `NavTree`, `Button`, `AppShell`, codes on `deriveTheme`'s warnings.

## Follow-ups

- `Button`: the four subtle label tokens in the table above, as split tokens. Their default is a mix with the text colour, so the
  fallback in the part is that mix.
- `AppShell`: the rail's three tokens, the same way.

## Verification

- Unit: a ratio just under its limit, each code, `details` against `warnings`, a cure for each kind applied and built again, and a sweep of
  accents and pages that ends with no accent warning. Psi's own theme files are byte for byte what they were.
- Unit: the split tokens in the CSS, in the gates, and the two rules above.
- Browser: `NavTree` with an app's colours on the tree, a theme's own value, and a theme inside a theme.
- No `vr` baseline should change.
