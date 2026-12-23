# Contrast and forced-colour faults (D197)

Date: 2026-12-23. Status: **Implemented** on branch `claude/nice-jackson-a2dc8b`.

Six small faults left over from earlier decisions: a few colours under WCAG AA where two components meet, a grey tag nobody
can see, and three marks that disappear in forced colours (Windows contrast themes). The scope was approved by the owner; the
defaults below are this spec's.

D197 was checked free on `origin/main` and every remote branch at spec time.

## What was there

Measured with a script on `87cecb5b`, from the resolved themes, each translucent colour blended onto the surface as drawn.
"Generated" is the lowest of 36 brand hues and 5 chroma words through `deriveTheme`. All six reproduce.

**1. A subtle `accent` `Tag` in a table row.** D173 gave the three status labels an ink of their own and held it over every
row. The accent label kept `fgAccent`, gated on the page only.

| `fgAccent` on its tint, over | light | dark | acme | ember | generated, light | generated, dark |
| --- | --: | --: | --: | --: | --: | --: |
| the page | 4.92 | 6.97 | 5.15 | 6.80 | 4.50 | 4.50 |
| a row at rest | 5.34 | 6.14 | 5.61 | 6.59 | 4.85 | **4.00** |
| a hovered row | 4.68 | 5.64 | 4.90 | 5.55 | **4.27** | **3.70** |
| a selected row | **4.47** | 4.61 | 4.58 | 5.00 | **4.03** | **3.28** |

**2. The subtle `neutral` background.** It is `fillNeutral2`, which is the page's own colour in light and a row's own colour
in dark: 1.00:1, no background at all. The status tints read 1.17 to 1.33 on the same surfaces.

**3. Hint text on a status tint.** `fgSecondary` on the danger tint over the page is 4.34 in light and 4.43 in acme, and in
light it is also under on the success (4.48) and warning (4.46) tints. Any secondary text in an `InlineAlert` or a `Banner`
has this, not only a `Field`'s hint.

**4. A hovered `danger` item in `Menu`.** `fgDanger` on `fillNeutral3` passes in Psi's themes (5.98 to 7.13) and falls to 4.32
in dark themes generated from a brand colour, where `fgDanger` is solved to 4.5 on the page and no further. 88 of the 180
sampled are under. D175 left the pair out of the gate for this reason.

**5. Captions on Storybook's token pages** use `fgTertiary`: 2.84 in light, 2.86 in acme.

**6. Forced colours.** The browser replaces every background with the page's own and drops every shadow and gradient. So the
selected tab's marker, a background, became a gap in the list's line; the edge of a `Tag` in a `Combobox`, a shadow, was gone;
and so was `Select`'s chevron, a gradient: the control looked like a text field.

## Decisions

### D197: every label on a tint has an ink held over every row; the neutral tag is a tint; secondary text clears AA on the status tints

#### 1. `fgAccentOnTint`

A fourth on-tint ink beside D173's three, and the label of a subtle `accent` `Tag`. It joins the same gate: 4.5 on its tint over
the page, a Panel, a hovered row and a selected row.

| Lightness, light | light, selected | acme, selected |
| --- | --: | --: |
| 0.48 (`fgAccent`) | 4.47 | 4.58 |
| **0.47** | **4.65** | **4.77** |
| 0.45 (the status inks) | 5.05 | 5.19 |

0.47 is the lightest whole hundredth that passes, so the label moves by one hundredth. In dark it is `fgAccent`'s own formula,
which already passes. For a theme built from a brand, `withOnTintInks` keeps the theme's own `fgAccent` where it passes, and
moves it by hundredths where it does not, as for the status inks. An accent can be any hue, so its chroma is also cut to
what sRGB holds: no theme gets a new gamut warning.

#### 2. `fillTintNeutral`

The background of a subtle `neutral` `Tag` and `StatusTag`: `fgPrimary` at 6%, a tint like the status ones and not a step of
the grey ramp. Measured as the tag against its surface, and `fgSecondary` on the tag, lowest of the four surfaces:

| Candidate | light: page, row, hovered, selected | dark: page, row, hovered, selected |
| --- | --- | --- |
| `fillNeutral2` (was) | **1.00** 1.09 1.06 1.11 | 1.09 **1.00** 1.07 1.31 |
| `fillNeutral3` | 1.06 1.15 **1.00** 1.05 | 1.17 1.07 **1.00** 1.22 |
| `fillNeutral4` | 1.11 1.21 1.05 **1.00** | 1.27 1.16 1.08 1.13 |
| `fillNeutral6` | 1.16 1.27 1.10 1.05 | 1.55 1.42 1.33 1.09 |
| ink at 4% | 1.07 1.07 1.07 1.07 | 1.07 1.09 1.10 1.11 |
| **ink at 6%** | **1.12 1.11 1.11 1.11** | **1.11 1.15 1.16 1.18** |
| ink at 8% | 1.15 1.15 1.15 1.15 | 1.17 1.21 1.22 1.25 |

Every grey of the ramp disappears on one row or another; a tint is the same on all of them. In all four themes, ink at 6% is
between 1.11 and 1.18, under the lowest status tint on the same surface, and its label stays at 4.61 or more. At 4% it is
hard to see, and at 8% the label is at 4.50 with nothing to spare and the tag is as strong as a status.

#### 3. `fgSecondary` is 72% of the ink in light, not 70%

The least that clears 4.5 on the three status tints: 4.34 becomes 4.56 in light, 4.43 becomes 4.69 in acme. 71% reads 4.47.
Dark stays at 70%, where the lowest is 6.27. The fault is in the formula, so it is fixed there: a rule for text inside an
alert would miss every other secondary text in one, and an app's own.

#### 4. `Menu`'s danger item takes `fgDangerOnTint`

D173's ink is already solved for every theme on harder surfaces than this one: on the hover surface it reads 6.71 in light,
7.09 in dark and at least 6.75 and 7.05 in generated themes. Escalating `fgDanger` in the derivation instead would have left
every theme generated before 0.47.0 under 4.5, because a generated file carries its solved colours.

#### 5. The gate

- `wcagAAPairs` gains `fgAccentOnTint` on its tint and `fgSecondary` on `fillTintNeutral`, each over the four tag surfaces, and
  `fgSecondary` on the three status tints over the page and a Panel.
- The component text gate holds `menu-item-fg-danger` on `menu-item-bg-hover` too.
- `nonTextPairs` measures the neutral `StatusTag`'s shape on its new background.
- **New: a tint must be visible.** `fillTintNeutral` against each of the four surfaces is at least 1.1:1 in Psi's own themes.
  No WCAG rule asks for it, since the word carries the meaning, so a consumer's theme gets a warning and still builds.

#### 6. A theme that built on 0.46.0 still builds

- `fgAccentOnTint` is solved. Where a theme's own accent tint is so strong that no lightness passes, the build warns.
- A theme on the light base that does not set `fgSecondary` gets 72%, raised by hundredths if its surfaces ask for more.
- A theme that sets its own `fgSecondary` keeps it. If it is under 4.5 on the neutral tint, the tint is made lighter until it
  passes. If it is under on a status tint, the build warns and does not fail: no version held it there before.
- One case can now fail: a theme whose `componentOverrides` set `menu-item-bg-hover` or `menu-item-fg-danger` to colours that
  do not read together. The note is on `buildThemeCss`.

- A solid danger tint hides the rows under it, so an ink solved on the tint alone can miss on a bare menu row (4.42). The danger
  ink is solved for the menu too. A theme's own `fgDangerOnTint` that misses there is a warning.

Sweeps built random themes with the token code of `87cecb5b` and with this one: own accents, status colours and labels, secondary
text, panels, row fills, and tints both translucent and solid, on both bases. All 550 that built before still build. The review's own
two sweeps, aimed at solid danger tints and at pale secondary text, lose none of 3176 and 2148. None names `componentOverrides`.

#### 7. Forced colours

- **`Tabs`:** the marker is `Highlight`, the system's selection colour, as on `SegmentedControl` (D170) and the rail (D188).
- **`Select`:** a select has no `::after`, and an image by `url()` breaks a strict CSP (D81), so the gradient has to stay. The
  control opts out of the forcing and sets the same system colours itself: text, background, border, focus ring, and `GrayText`
  while disabled. A browser test holds each to what the browser gives a plain `<select>`. The chevron is the text's colour.
- **`Combobox`:** a `Tag` in it has a 1px outline inside its edge. An outline takes no room, so no tag changes size.

#### 8. Storybook

The eight captions on the token pages use `fgSecondary`. A browser test reads every text on those pages in all four themes.

## Defaults chosen

| Question | Default |
| --- | --- |
| How strong is the neutral tint? | 6% of the ink, the same in light and dark |
| Does the solid `neutral` `Tag` change? | No |
| Does a `Tag` in a `Combobox` keep its edge (D191)? | Yes: 1.12 is enough to see a tag, not to find its end beside another |
| What if a tag's surface is not one of the four? | Not gated; a tint still shows there |

## What an app can notice

Secondary text is a shade darker in light and acme. A subtle neutral tag has a visible grey background. A subtle accent tag's
label and a danger menu item are a shade darker in light and acme. An app whose CSS sets `--psi-fg-accent` or `--psi-fg-danger`
directly sets the `-on-tint` token beside it. The changeset lists each.

## Out of scope, follow-ups

- **The solid `neutral` `Tag` and `StatusTag`** sit on `fillNeutral3`: 1.06 on the light page, 1.00 on a hovered row. The label is
  in the primary ink, so it reads, but the shape is lost.
- **A subtle `accent` `Button` in a table row** has the tag's old fault: `fgAccent` on its tint, 4.47 on a selected row in light.
- **A pressed `danger` menu item** is held by no gate; it reads 6.39 or more today.
- **Accent and danger text of another component inside an alert** in a generated theme: a link reads down to 4.25 on the danger tint in
  light, a `Field`'s error down to 4.32 on a neutral alert in dark.
- **A `Tag` outside a `Combobox` in forced colours** is plain text with no edge.
- **A hovered `Menu` item in forced colours** looks like the others, of every kind. The focused one has its ring.
- Compact sizes, and a general review of forced colours.
