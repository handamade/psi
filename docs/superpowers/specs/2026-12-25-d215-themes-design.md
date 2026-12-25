# Themes: an honest check, a readable light red button, one disabled look (D215)

Date: 2026-12-25. Status: **Implemented** on branch `claude/d215-themes-2bf465`.

Five small pieces for apps that build a theme of their own. The owner approved the scope; the defaults below are this
spec's. D215 was free on `main` and every remote branch at spec time.

## What was there

Measured on `a0b1ff54`.

| Fault | Measured |
| --- | --- |
| The label of a `danger-subtle` button at rest, in 720 generated themes (72 hues, 5 chroma words, both modes) | Every one is under 4.5:1 on a selected row: down to **4.02** in light and **3.59** in dark. On a hovered row 4.26 and 4.13. The page and a Panel: 4.50 and more |
| The same label in Psi's own four themes | 4.54 and more on all four surfaces, 4.84 and more hovered and pressed |
| `psi-theme check` on a file with an old value | "up to date" |
| The same on a theme behind `:where([data-psi-theme="x"])`, `body[data-psi-theme="x"]`, `.dark` or a nested rule | "no Psi theme", and beside another theme in the file nothing at all |
| A disabled control | 16 rules in 13 stylesheets and one utility write `opacity: 0.4`; three rules and the utility write `0.7` for one that has focus |
| `.psi-control`, disabled, in forced colours | Faded to 0.4 in the text's colour |
| `Skeleton`'s pulse and `.psi-media-tint` | 600ms `ease-in-out`, and 450ms `soft`. The presets are 150, 200 and 350ms |

**How often Psi changes a value.** `light.css` and `dark.css` of all 53 released versions were built from their tags and
compared. Colours were added in seven of them. A formula that was already there changed in one release, 0.47.0: one in light,
eight in dark.

## Decisions

### D215: a theme can be asked whether its values are Psi's old ones, and can set how disabled looks

#### 1. `psi-theme check` finds old values

- **It knows the values Psi used to write.** `src/theme/former-defaults.ts` lists each formula a release replaced, by base
  theme. A colour in the file with exactly that formula is reported, with the release that replaced it. The palette's names
  are the app's own and are not compared; spaces and a minifier's `.48` for `0.48` are not either.
- **What it says is true whether or not the value is deliberate:** "a value that Psi wrote until 0.47.0 changed it". A colour a theme
  sets to anything else is its own, and is never mentioned.
- **A theme that keeps an old value on purpose is told apart once it is built again.** The build now writes a mark,
  `--_psi-defaults: 1`: how many of those changes it knew about. A change the build knew about is never reported, so what
  still stands there is the definition's choice. A theme file with no mark was built
  by 0.48.0 or earlier. The CSS the MCP server prints has none and needs none: its values are worked out, not formulas.
- The function returns `outdated` beside `missing`: `{ name, value, changedIn, now }` for each. The command exits 1 for
  either, because both have the same answer: build the theme again.
- **A test holds the list.** The formulas of both base themes are kept in a fixture. Changing one fails and says to
  put the old one in the list first; nothing stops an edit that rewrites the fixture alone.

**What it still cannot see:** a colour the build works out for each theme (a label on a tint, a chart series, a market
colour), when the way it is worked out changes. Those differ per theme, so no list can hold them. A file without
`color-scheme`, written before 0.30.0, is only told of a value that neither base theme writes today. Between rules of one
theme the last one wins, however specific each selector is. And since the palette's names are not compared, a formula with
Psi's old numbers on another of the theme's own colours is listed too, until the theme is built again.

#### 2. It finds themes behind other selectors

- **The same theme, written another way:** `:where(…)` and `:is(…)` around the attribute, `body` or `*` before it, `:root`,
  `html` or `body` above it, any letter case, an `i` flag, and CSS nesting. It is reported under its own name.
- **Any other selector counts when its rule sets at least a third of what a theme needs,** and is reported under that selector:
  `.dark`, `.desk [data-psi-theme="dark"]`.
- **The same third holds for `light`, `dark` and `:root`,** where a few colours adjust what Psi's own file sets. Before, that
  was reported as a theme with 73 colours missing. Under any other name a few colours are still a theme that lacks the rest.
- **A whole theme under `prefers-color-scheme` beside another for the same selector is read by itself,** with its condition in
  the result. Any other condition is taken to set some of the theme again, as a minifier's `@supports` does.

#### 3. The label of a `danger-subtle` button reads in every theme

- **A theme whose `fgDanger` misses 4.5:1 there takes `fgDangerOnTint`,** the ink a subtle `Tag` has on the same background.
  It is already solved for each theme, over the same four surfaces. After: 5.16 and more in light, 5.01 and more in dark, in
  every state, in all 720.
- **Written as `button-danger-subtle-fg` in the theme's own file.** `fgDanger` itself does not move, so errors and links are as
  they were. Hovered and pressed, the label goes on getting stronger as D207 made it.
- **It holds for a theme generated from a brand and for one an app writes itself,** once it is built again. A theme that sets
  the button's label or its background keeps what it set.
- **A theme saved as source carries it too.** `serializeCustomerTheme` wrote only the corner radius, whatever the theme held;
  it now writes all of them, and a test puts the written themes through Psi's own gate.
- **Psi's own themes do not change.** They pass, so nothing is written for them, and the token build now refuses one that
  would not.

Raising `fgDanger` in the solver was weighed and left out: it would change every error text and border in a generated theme,
and would not reach a theme an app wrote itself.

#### 4. One disabled look

- **`--psi-disabled-opacity`, `0.4`.** Every faded control reads it: `Button`, `IconButton`, `Input`, `Textarea`, `Select`,
  `NumberInput`, `FileInput`, `Combobox`, `Checkbox`, `Radio`, `Switch`, `Chip`, `CardAction`, the date pickers through
  `Input`, and `.psi-control`. Nothing looks different until a theme sets it.
- **A theme sets it in `componentOverrides`:** `"disabled-opacity": "0.6"`. It must be a number above 0 and up to 1, or the
  build is refused: a percentage would drop the rule below, and 0 hides the control.
- **One that keeps focus is at `max(0.7, …)`.** Its ring fades with it and needs 0.7 for 3:1 (D179). With a theme at 0.8 it
  must not fade on focus.
- **Forced colours are untouched:** the system's grey, at full strength.
- **A row of text is not faded and has a colour of its own:** a menu item, a tab, a segment, an option, a day in a calendar.
  `--psi-menu-item-fg-disabled` and its siblings set those, as before. A theme that wants one look for both sets both.
- A lint rule, `psi/disabled-opacity`, refuses a literal in a component's stylesheet.

#### 5. `.psi-control` in forced colours

The box, its text and what it holds are `GrayText` at full strength, focused too, as D207 did for Psi's own controls. The
rules are important: an app's own unlayered colour inside the box would otherwise win, and with the fade gone nothing would
say that the control is off.

#### 6. The two motions outside the presets

They stay on the scale, and so does the loader's turn: moving them would change their timing, which was the condition. The
motion docs named them on the page, in `guidance.json` and in `llms.txt`, but not in the page's Markdown, which had no presets
either. All four now say their timing and that a theme's presets do not reach them.

## Defaults taken

| Question | Default |
| --- | --- |
| Exit code for an old value | 1, as for a missing colour. A deliberate one goes away with the next build |
| A list of old values, or a version in the file? | Both, each for what it can do: only a list says anything about files that exist, only a mark settles a deliberate value |
| The mark | A count, not a version: it changes only when a default does, and needs no version in code that runs in a browser |
| A third of what a theme needs | The oldest release, 0.3.0, wrote 35 of today's 75 colours, and an adjustment sets a few |
| Fade or colour for the disabled token | Fade: it is what the 13 parts do, and it keeps each one's hue |

## Out of scope

`Field` and `AppShell`, the MCP, the disabled colours of text rows, a new motion preset.

## Verification

- Unit: old values in all three forms, a deliberate one, each selector; the shipped themes and every example pass.
- Unit: the button over 24 hours of hue, every chroma word and both modes, and in an app's own theme; Psi's own files are
  byte for byte what they were, but for the mark.
- Unit and lint: no literal is left; the build refuses a value that would break the rule.
- Browser: the default computes to 0.4 and a theme's value reaches each part; `.psi-control` by its pixels in forced colours.
- No `vr` baseline should change.
