# Elevation: three shadow levels from a page-wide light, bound by every raised component, and no literal colour left in component CSS (D161)

Date: 2026-12-04. Status: **Designed**, on branch `d161-elevation`.

Provenance: Psi has one elevated surface and no shadow token. `--psi-surface-*`
(`bg-secondary`, `border-faint`, `radius-12`) is shared by `Dialog`, `Menu`,
`Panel`, `Toast` and the `Combobox` popup. `Tooltip` uses the inverted
background. The one shadow that is a shadow is `Switch`'s thumb,
`0 1px 2px rgba(0, 0, 0, 0.16)`, a literal colour no theme can change. The
stylelint plugin did not catch it, because it only checks `var(--psi-*)`
names, not literal colours. The toast spec (D64, D65) drew every elevated
surface as border and background only, and left an elevation scale as a
decision of its own.

The first named consumer is an app that draws a canvas of nodes, pinned views
and floating control islands. Until Psi has levels, it sets its three shadow
variables to `none`. A later request asks for a light direction, so shadows
fall one way across the page and grow with the level. The user chose to build
the levels with that direction in mind now, page-wide only.

D161 was free on 2026-12-04: there is no `### D161` on `origin/main`, no open
PR, and no branch or changeset names it. **Check the number again when the PR
opens.**

## Decisions

### D161: three shadow levels, raised, overlay and modal, built from two theme shadow colours and a page-wide light direction; components bind a level through their own token; the border stays; literal colours are rejected in component CSS

**1. A level is a shadow, not a surface.**

- The surface stays as it is. Every elevated component keeps
  `--psi-surface-*` and its border. A level adds a shadow on top.
- A border is never replaced by a shadow. Forced-colours mode drops
  `box-shadow`, so the border is what keeps a layer visible there.
- There is no surface per level. Dark themes get a stronger shadow instead (see
  part 2). A lighter surface per level, as some dark systems use, would change
  every overlay's background in dark themes. It was weighed and not chosen.

**2. Tokens.**

Four levels, named by role, as `--psi-z-*` and `--psi-scrim-*` are:

| Level | Token | Shadow |
| --- | --- | --- |
| flat | none | no shadow: the page, `Card` at rest, `Table` |
| raised | `--psi-shadow-raised` | small: in-page surfaces and raised controls |
| overlay | `--psi-shadow-overlay` | medium: anything that floats over content |
| modal | `--psi-shadow-modal` | large: a modal, over the heavy scrim |

**Two semantic shadow colours per theme**, in the theme files beside the
scrims:

- `shadowKey`, a tight contact shadow, and `shadowAmbient`, a soft spread.
- Each comes from `ref.bgPrimary` with lightness set to 0.15, chroma capped at
  0.02 and the canvas's hue kept. So it is a near-black that leans toward the
  canvas's tint and never a literal colour.
- **Starting alphas:** light theme, key 0.10 and ambient 0.14; dark theme, key
  0.40 and ambient 0.50. Dark themes need the stronger alpha because a shadow
  barely shows on a dark canvas. The plan's visual check tunes these numbers
  against the stories. The light raised level should land near the consumer's
  hand-set `0 2px 8px #0003`.
- Customer themes (Acme, Ember) and generated themes take both colours from
  the generator's derivation, by the same rule as their scrims.
- **A new property group, `shadow`** (`box-shadow`), in `src/scopes.ts`. The
  two colours are scoped to it, and the contrast gate does not pair them.

**The light direction**, a scale with two tokens, `--psi-light-x` and
`--psi-light-y`:

- Both are unitless and point from the light toward the page. The defaults are
  `0` and `1`: shadows fall straight down, which is how the levels look with no
  light set.
- A page that wants a direction sets both on `:root`, for example `-0.5` and
  `1` for a light up and to the right. A page that wants the light to move, such
  as following the pointer, sets them from its own script. Psi ships nothing
  that moves. The docs say to leave the light at rest under
  `prefers-reduced-motion`.
- **Page-wide only.** A `var()` inside a custom property resolves where that
  property is declared. The levels are declared with the component tokens, on
  `:root` and on every `[data-psi-theme]` element (see below), so a direction
  set elsewhere does not reach them. Scoping the light to one section is not
  part of D161.
- A lit side, a highlight on the face toward the light, is out. It is the part
  closest to decoration, and it would need a second token per level.

**The levels' geometry is shared by every theme.** Each level is two layers,
key then ambient. Each layer's offset is the direction times the layer's
length:

| Level | Key layer | Ambient layer |
| --- | --- | --- |
| raised | offset 1px, blur 2px | offset 2px, blur 8px |
| overlay | offset 2px, blur 4px | offset 8px, blur 24px |
| modal | offset 4px, blur 8px | offset 16px, blur 48px |

For example:

```css
--psi-shadow-raised:
  calc(var(--psi-light-x) * 1px) calc(var(--psi-light-y) * 1px) 2px var(--psi-shadow-key),
  calc(var(--psi-light-x) * 2px) calc(var(--psi-light-y) * 2px) 8px var(--psi-shadow-ambient);
```

- The three levels are declared under `:where(:root, [data-psi-theme])`, as
  component tokens are. So a section with its own theme gets its own shadow
  colours, which a `:root`-only declaration would not give it.
- `--psi-light-x` and `--psi-light-y` are declared on `:root` only, with the
  scales.

**3. Components bind a level through their own token.**

Each gets a `--psi-<component>-shadow` component token aliased to a level. A
consumer can change one component without touching the others, as with every
other component token.

| Component | Token | Level |
| --- | --- | --- |
| `Menu` | `--psi-menu-shadow` | overlay |
| `Combobox` popup | `--psi-combobox-shadow` | overlay |
| `Toast` | `--psi-toast-shadow` | overlay |
| `Tooltip` | `--psi-tooltip-shadow` | overlay |
| `Dialog` | `--psi-dialog-shadow` | modal |
| `Panel` | `--psi-panel-shadow` | raised |
| `Switch` thumb | `--psi-switch-thumb-shadow` | raised |
| `Card` with `hoverLift`, on hover | `--psi-card-hover-shadow` | raised |

- `Card` at rest stays flat. With `hoverLift`, the raised shadow fades in with
  the 6px lift, on the lift's own transition (`--psi-motion-emphasis-*`). Reduced
  motion already zeroes that transition, so the shadow then appears at once.
- `Switch`'s thumb replaces its literal `rgba()` with its token.
- A `Dialog` drawer (`placement="inline-end"`) is still a `Dialog` and takes
  modal.
- **Not bound in D161:** a sticky header that becomes raised once content
  scrolls under it needs scroll detection. A consumer can bind
  `--psi-shadow-raised` to its own sticky element. `SegmentedControl`'s selected
  ring is a border drawn as an inset shadow, not elevation, and stays as it is.

**4. Elevation and z-index stay apart.**

- A level says how high a surface looks. `--psi-z-*` says what paints over
  what. The docs pair each level with its usual z-index (raised with
  `--psi-z-sticky` when it is sticky, overlay with `--psi-z-overlay`, modal with
  `--psi-z-overlay` over the scrim, a tooltip with `--psi-z-tooltip`). A
  component never derives one from the other.
- **The docs answer the consumer's three questions.** A pinned view and an
  always-visible floating control are **overlay**: they float over content,
  even though they are not transient. A node on a canvas is **raised**. An empty
  placeholder is **flat**.

**5. Outputs.**

- **DTCG:** each level is a composite `shadow` token with two layers, resolved
  at the default direction, per theme. The two shadow colours are `color`
  tokens.
- **UI SDK bridge (`ui-sdk.css`):** `--ui-shadow` maps to
  `--psi-shadow-overlay`. The comment that says Psi has no elevation token
  goes.
- **Docs:** a new Elevation section on the token page that already carries
  Focus ring. It lists the four levels, their shadows, their usual z-index, the
  components bound to each, and the light direction with its page-wide rule.
  The guidance index (`guidance.ts`) gains an elevation entry, so the MCP's
  `search` and `get` serve it.
- **Figma** (D144, at the release): the three levels as effect styles at the
  default direction. The direction stays a code-only switch.

**6. Literal colours are rejected in component CSS.**

- `tools/stylelint-plugin-psi-tokens.mjs` gains a check in the existing rule.
  In a `*.module.css` file, a declaration value may not contain a hex colour,
  `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklch()`, `oklab()`, `lab()`, `lch()`,
  `color()` or a CSS named colour.
- Allowed: `transparent`, `currentColor`, `inherit`, `initial`, `unset`,
  `revert`, and forced-colours system colours such as `CanvasText` and
  `Highlight`, which forced-colours rules need.
- The check lands in the same change as `Switch`'s fix, so the tree stays
  green.

**7. Release and notes.**

- A minor bump for `@handamade/psi-tokens` and `@handamade/psi-react`.
- No code that compiled stops compiling, and no prop changes. It does change
  how things look: every overlay, `Dialog`, `Panel`, `Switch`'s thumb, and a
  lifted `Card` gain a shadow. The changeset says so, as D160's did. No
  `Changed in` note, because no documented behaviour changes.

## What changes

| File | Change |
| --- | --- |
| `packages/tokens/src/themes/light.ts`, `dark.ts` | `shadowKey`, `shadowAmbient` |
| `packages/tokens/src/generate/derive.ts` | the two shadow colours for generated and customer themes |
| `packages/tokens/src/scopes.ts` | the `shadow` property group |
| `packages/tokens/src/scales/elevation.ts` | new: the light direction and the three levels' geometry |
| `packages/tokens/src/components/*.ts` | `menu`, `combobox`, `toast`, `tooltip`, `dialog`, `panel`, `switch`, `card`: the shadow token |
| `packages/tokens/src/emit/*` | the levels and the direction in the CSS output; composite shadows in DTCG |
| `packages/tokens/src/bridges/ui-sdk.ts` | `--ui-shadow` → `--psi-shadow-overlay` |
| `packages/tokens/src/guidance.ts` | the elevation entry |
| `packages/react/src/{Menu,Combobox,Toast,Tooltip,Dialog,Panel,Switch,Card}/*.module.css` | `box-shadow` bound to the component's token |
| `tools/stylelint-plugin-psi-tokens.mjs` | the literal-colour check. No allowed name is added: component CSS binds only its own `--psi-<component>-shadow` |
| `apps/site/src/pages/docs/tokens/[group].astro` | the Elevation section |
| `.changeset/d161-elevation.md` | minor for tokens and react |
| `CLAUDE.md` | the decision range becomes D1–D161 |

## Testing

- **Tokens:** each level resolves in all four themes. Dark alphas are higher
  than light. With the default direction, every layer's x offset is 0.
  `--psi-light-x` and `--psi-light-y` appear once, on `:root`. The levels are
  declared under `:where(:root, [data-psi-theme])`.
- **Theme gate:** the contrast gate still passes, with the two shadow colours
  unpaired. A generated theme has both colours.
- **Lint:** rule tests show the check rejects each literal form above and
  allows each allowed keyword. The rule runs over every component's CSS with
  no report.
- **Bridge:** the UI SDK test expects `--ui-shadow: var(--psi-shadow-overlay)`.
- **Components:** a unit test per bound component reads its `box-shadow`
  token. One interaction test, in a real browser, sets `--psi-light-x: -1` on
  `:root` and checks that a `Menu`'s computed `box-shadow` has a negative x
  offset. That proves the page-wide light reaches a component.
- **VR:** every story with an overlay, `Dialog`, `Panel`, `Switch` or a lifted
  `Card` changes. CI's renders replace those baselines (D89 allows 0 differing
  pixels).
- **Docs:** `check-docs-drift` and `test:site` cover the new section.

## Not in scope

- **A surface per level**, lighter in dark themes. Part 1 says why.
- **A light scoped to one section.** Page-wide only. Scoping would mean
  re-declaring the levels wherever a light can be set, such as under
  `[data-psi-light]`.
- **A lit side** on raised surfaces.
- **A point light that follows the pointer** (the consumer's "lamp"). It would
  need a component and a hook. The directional light covers the need.
- **A sticky header that becomes raised on scroll.**

## Follow-ups

- If a consumer needs a section with its own light, scope the levels under an
  attribute, as the second option above describes.
- Figma: add the three effect styles when the library is brought to 0.44.0.
