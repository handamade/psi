# Gradients that stay clean (D234)

Date: 2026-12-28. Status: **Implemented** on branch `d234-gradients`. Release: 0.51.0.

Promos and landing pages want a gradient, and a gradient is where a design system usually ends: two colours picked by eye, grey in the middle, white
text that reads at one end. Psi's colours are formulas and its build is the contrast gate, so its gradients follow both. The scope is approved; the
defaults below are this spec's. D234 was checked free on `main` and every remote branch.

## Decisions

### D234: three gradients, worked out from the theme, with their text measured the whole way

#### Which, and why three

Candidates were drawn in the four themes on a landing page's header, on a promo with a heading, text and buttons, and on a row of small cards.

| Name | For | From, to | Direction | Text |
|---|---|---|---|---|
| `hero` | the header of a landing page | a tint of the accent, to the page | down | the page's own |
| `promo` | the one loud surface of a page | the accent's fill, to a neighbouring hue as light | 120° | `--psi-fg-on-accent` |
| `feature` | a quiet surface that repeats | two tints of neighbouring hues | 120° | the page's own |

- **Names say what each is for**, not what it looks like, since the look is the theme's.
- **Left out: a deep, dark one.** It looked good and nothing of Psi's matched on it: buttons, links and fields need the dark theme there. An app gets it with `data-psi-theme="dark"` and `hero`.
- **Left out: more promos.** Two loud gradients on a page compete, and a second one would be chosen by taste, not by use.

#### Clean on the way

- **Two hues are mixed in OKLCH**, which keeps the chroma. `hero` is mixed in OKLab: the page is nearly grey, its hue is an accident, and OKLCH would turn through whatever lies between.
- **The second hue is a neighbour**: 60 degrees for `promo`, 80 for `feature`. Further reached a third colour name, the start of a rainbow. It lies away from olive: hues from 110 to 330 turn up, the rest down.
- **Nothing is moved far to fit sRGB**: ΔE 1 at most, and 0.98 is the worst in 144 brand themes (24 hues, 3 strengths, light and dark).
- **No edge.** A green on its way to teal has no red until it leaves sRGB's edge, and where the red starts is a visible line. At 60 degrees that line measured 3 to 7 in 12 of the 144 brands, and 1 or less in the others. The limit is 1. A brand over it gets a nearer hue, 30 to 50 degrees, and not a greyer one or a darker one.
- **No bands.** Between two neighbouring pixels of a 1300px strip the largest step is ΔE 0.64, one step of an 8-bit channel.

Chroma in the middle, Psi's mix and the usual one of the same two colours:

| | `promo`, Psi | usual | `feature`, Psi | usual |
|---|---|---|---|---|
| light | 0.209 | 0.193 | 0.035 | 0.025 |
| dark | 0.209 | 0.193 | 0.044 | 0.035 |
| acme | 0.200 | 0.179 | 0.031 | 0.023 |
| ember | 0.168 | 0.162 | 0.046 | 0.035 |

So the usual mix loses 4 to 11% of the colour on `promo` and 20 to 29% on `feature`. The loss is no larger because the hues are neighbours. Most of what
makes a gradient grey is the choice of two far colours, and Psi does not make it.

#### Written as nine colours, not `in oklch`

The brief was `linear-gradient(in oklch, …)` with computed stops for older browsers. **WebKit draws that wrong**: where the hue passes 0 it puts a thin
rainbow across the gradient, on `acme` and `ember`, and on any red, orange or pink brand. Seen in Playwright's WebKit; Chromium draws it right.

So every browser gets the stops. Each is a `color-mix()` of the two ends in the gradient's own space, and from one to the next the browser mixes as it
always has. The furthest point is ΔE 0.58 from the true mix, in 144 brands and four themes, whether the browser goes from stop to stop in OKLab or in sRGB.

- It is one rule for every theme, in `base.css`: it reads the two ends the theme declares. A theme file grows by six custom properties.
- No browser that draws Psi's themes lacks it. `color-mix()` is older everywhere than the relative colours the themes are written in.

#### The gate

`checkGradients` measures each text at 65 points of what is drawn, for both ways a browser goes between stops. The build fails under 4.5, or 3 for the
focus ring. The worst points:

| | `hero`: primary, secondary, accent | `promo` | `feature`: primary, secondary, accent |
|---|---|---|---|
| light | 10.79, 4.92, 5.40 | 5.02 | 10.92, 4.93, 5.46 |
| dark | 13.75, 7.30, 7.56 | 5.02 | 13.68, 7.29, 7.52 |
| acme | 11.12, 4.98, 5.80 | 5.36 | 11.40, 5.06, 5.95 |
| ember | 14.85, 7.73, 7.34 | 7.52 | 14.76, 7.75, 7.30 |

The lowest text in the 144 brands is 4.56.

- **A brand always gets three that read.** `withGradients` works them out: a tint weakens, and a promo's second colour moves away from its label, until every text passes. It runs in `buildThemeCss`, `psi-theme`, the MCP's `theme` and `deriveTheme`.
- **A brand may set an end itself**, `gradientPromoTo` and the like in `overrides`. That is measured, and a theme that hides its own text does not build. The message says to leave the end out.
- A text that already misses on the flat colour is reported there and not again.
- An accent outside sRGB is held to it where the gradient starts, so what is drawn is what was measured.

#### Using one

`.psi-gradient-hero`, `.psi-gradient-promo` and `.psi-gradient-feature` set the background and the text colour. Padding and corners stay the author's.

- **A class and not a prop**: it goes on a header, a section, a `Stack` or a `Panel`, and it needs no change to a component.
- **On `promo`, Psi's parts take its text colour by themselves**: `Text`, `PageHeading`, `Link`, and the `outline` and `ghost` buttons. The main button is `neutral`; an `accent` one would disappear. A popup, a dialog, another gradient or an element with `data-psi-theme` on it has the page's colours.
- **In your own CSS**: `--psi-gradient-promo` for `background`, with `--psi-gradient-promo-from` and `-to` for its ends.
- **Forced colours and print**: no gradient, and the page's text colour.

#### For tools

`gradient` in the DTCG files, with the stops worked out; `gradients` in `resolved/<theme>.json`, with stops and worst contrast; the topic `gradients` in
`guidance.json`, which the MCP serves; the utility roster; `llms.txt`; a section on the Color page.

## Known limits

- **A `Card`, `Panel`, field or table on `promo` needs `data-psi-theme`** with the theme's name, or its text keeps the promo's colour. The docs say so.
- A theme that overrides the text or link colour of `Text` or `Link` through `componentOverrides` gets Psi's default for it inside a popup opened from a promo.
- A theme file built before 0.51.0 has no ends: the classes show a flat colour, with `light.css` loaded or not. For that, `light.css` sets its own ends in a rule of their own, and `base.css` unsets them on every themed element. `psi-theme check` lists six missing custom properties.

## Out of scope

Animated and mesh gradients, gradient text, Psi's own front page.

## Not tested

Firefox: it is not installed here, and nothing used is new to it. A real Safari, a wide-gamut screen and a printer: WebKit and print were checked in Playwright.
