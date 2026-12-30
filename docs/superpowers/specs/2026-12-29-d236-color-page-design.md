# A color page: the map, and a combination that becomes a theme (D236)

Date: 2026-12-29. Status: **Implemented**.

The owner approved the scope on 2026-12-28 from a rough playable sketch of both parts. The defaults below are this spec's. D236 was free on `main` and every
remote branch at spec time.

## What was found

| What | Found |
| --- | --- |
| What the theme generator takes | a hue, one of five chroma words, a corner. It chooses the accent's lightness itself, so two swatches of one hue gave one theme, and a page could not have a tint of another hue than its buttons |
| The map's colors against the page, 12 hues × 7 steps, light and dark | each step holds to 0 to 0.11 above its number |
| Swatches with at least 0.01 more chroma on a Display P3 screen | 149 of 168 |
| Brands made from all 168 swatches, both members | all pass Psi's contrast gate |
| 1,000 brands from random colors of their own, two in five with a violet accent, both members, with the market colors and the buy and sell buttons | all pass, and `buildThemeCss` builds all 2,000 with no warning but of clamped colors |
| Psi's subtle accent fill over a paper of another hue, eight combinations, light | chroma 0.001 to 0.040: a grey in five of the eight. 12% of a text color leaves 88% of the page, and opposite hues cancel |
| Psi's dark formulas with the eight inks | page at lightness 0.15 and chroma about 0.025. The two closest pages were 0.6 apart (CIEDE2000) |
| Time to derive one brand | 44 ms on this Mac |
| `serializeCustomerTheme`, what the home page copies | a file for Psi's own repository: its imports do not work in an app |

## Decisions

### D236: a page where a color is chosen by how well it reads

**The page.** `/docs/color-map/`, "Color map" under Get started, after Icons. It is in the search, the sitemap, `llms.txt` and the overview, and has a markdown twin with every value.

#### The map

1. **Rows are twelve hues, 30° apart in OKLCH, from 20,** so that Psi's own blue (260) is one. **Columns are seven WCAG 2 contrast ratios against the page: 1.25, 1.8, 3, 4.5, 7, 10, 14.** 3 is AA for icons, control edges and
   large text; 4.5 is AA for text; 7 is AAA. The lightness is solved, never chosen.
2. **The page is Psi's own light or dark one,** and the map lies on that color. A brand tints the page a little. Were the map solved against that, every value would change at each press, and the pressed color would no longer be in it.
3. **Every value is sRGB,** with as much of chroma 0.2 as the screen has at that step. **A wide-gamut value is an extra:** the same step with up to chroma 0.3 in Display P3, solved for the same contrast, listed where it has at least 0.01 more. The map
   itself paints sRGB, so it shows the color that is copied and worn.
4. **A press makes the swatch the page's brand color,** through the stored brand the theme console uses: it spreads from the swatch (D235), follows light and dark, stays on the next page and goes along to the lab.
   "Back to Psi's colors" takes it off.
5. **A swatch that cannot be a button is moved, and the page says to what.** A fill needs 3:1 on the page and on a card, and a label that reads: a white one at 4.5:1, or a dark one at 4.65:1 while it is pressed. Only the lightness moves, no further than it must, and each of light and dark fits its own.
6. **One Tab stop.** Arrow keys go through the map, and Enter or Space presses (`useGridKeys`). Each swatch is named by hue, contrast and value. The bar under the map shows the swatch used last, with its values to copy.
7. **At 390px the swatches are the seven columns of the width** and their printed values are left out; the bar has them.

#### The combinations

8. **Eight combinations of three colors: paper, ink, accent.** They are original, a proposal for the owner's eye, in one file: `apps/site/src/color/combinations.ts`. No historical collection is used.
9. **Paper tints the light page, ink its text. In the dark they change places.** A page keeps at most chroma 0.03 of its paper and 0.05 of its ink, so text on it still reads. The accent follows 5. The eight inks have to differ in hue, because each is a dark page: a test holds every two at least 5 apart (CIEDE2000; 5.2 measured).
10. **The theme is shown on real components, light and dark side by side,** with a table of what became of each color and the lowest text contrast found. A choice changes the preview only. "Wear it on this page" makes it the page's brand.
11. **It is taken away in two forms:** the finished stylesheet, which `buildThemeCss` writes in the browser, and a build script with the two definitions that `buildThemeCss` and `psi-theme` take.

#### The generator

12. **`BrandVector` has an optional `anchors`: `accent`, `paper`, `ink`.** Without it every theme is what it was, byte for byte. `isBrandVector` checks it, so a stored or received one is safe.
13. **`serializeThemeScript(pair)`** writes the build script of 11.
14. **A brand with a color of its own has tints of its own** (`own-colors.ts`). The accent, success, warning and danger tints are a pale color at 65%, lightness 0.85 in light and 0.34 in dark, in place of 12 to 15% of a text color. In the eight light themes the accent's has chroma 0.037 to 0.070 and the others 0.040 to 0.088.
    The parts that draw a tint at a strength of their own, which are the subtle buttons, a chosen chip and a selected card, get strengths that fit it. A pressed chip is the tint itself, on which its label is held: at 87% a violet accent such as `#9146ff` left it at 4.49 and the theme did not build.
    Weaker, the tint greys. Stronger, an accent tag is lost on a selected row, which is the same tint: there the two are 2.9 to 6.8 apart (CIEDE2000), where Psi's formula has 5.7 to 11.1.
15. **An ink of its own colors the dark theme.** The page is at lightness 0.19 and what lies on it 0.03 lighter than Psi's, with 0.8 to 1.2 of the ink's chroma, and the lines take the ink's hue in place of the paper's. It stays a dark theme: text contrast is what Psi asks for.
    A lift of 0.032 or more makes the market's green and red so pale that they are hard to tell apart with protanopia (D194).

## Left out

- The tints of a brand without `anchors`, and of Psi's own themes, are unchanged. They grey as well where the hues are opposite: in 24 of 120 brands the accent's tint in light has chroma under 0.015, and in 46 the warning tint has.
- A chosen chip is close to its strongest at rest, so that it keeps its color, and answers the pointer less than Psi's: 0.7 to 2.0 (CIEDE2000) from rest to hover in the eight, against 1.3 to 5.4.
- With any color of its own, status text such as `--psi-fg-success` set straight on a selected row can read under 4.5 (4.4 in light), as it can with Psi's formula in dark. No check covers it; the `on-tint` colors are for that.
- The market tints (up, down, buy, sell) keep Psi's formula in every theme.
- A color of the visitor's own, by a field or a picker. The home page has a console for that.
- A switch for the chroma of the map.
- Where Tab first enters the map. It is the first swatch, and the one used last after that; `useGridKeys` has no way to name another, so a worn swatch is not it after a reload.
- What a link to the lab carries is unchanged (D235): hue, chroma word, corner and dark accent. The lab gets the nearest brand, not the tints of a combination.
- The home page's `copy customers/….ts` stays as it is.
