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
fall one way across the page and grow with the level, and the side of a
raised surface that faces the light is lit. The user chose to build both into
the levels now, with the light page-wide only.

D161 was free on 2026-12-04: there is no `### D161` on `origin/main`, no open
PR, and no branch or changeset names it. **Check the number again when the PR
opens.**

## Decisions

### D161: three shadow levels, raised, overlay and modal, built from theme shadow colours and a page-wide light that sets their direction and lights one edge; components bind a level through their own token; the border stays; literal colours are rejected in component CSS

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

**Three semantic shadow colours per theme**, in the theme files beside the
scrims:

- `shadowKey`, a tight contact shadow, and `shadowAmbient`, a soft spread.
  The third, `shadowHighlight`, is the lit edge, described with the light
  below.
- The key and ambient colours each come from `ref.bgPrimary` with chroma
  capped at 0.02 and the canvas's hue kept. So each is a near-black that leans
  toward the canvas's tint and never a literal colour. Light uses lightness
  0.15. Dark uses lightness 0.02: the dark canvas sits at 0.15, so a shadow at
  0.15 would be the canvas's own colour and show at no alpha. The visual check
  found this.
- **Alphas:** light theme, key 0.10, ambient 0.14, lit edge 0.6; dark theme,
  key 0.55, ambient 0.70, lit edge 0.14 (from `ref.fgPrimary`). Dark themes
  need the stronger alpha because a shadow barely shows on a dark canvas. The
  light raised level lands near a hand-set `0 2px 8px #0003`.
- Customer themes (Acme, Ember) and generated themes take the shadow colours from
  the generator's derivation, by the same rule as their scrims.
- **A new property group, `shadow`** (`box-shadow`), in `src/scopes.ts`. The
  shadow colours are scoped to it, and the contrast gate does not pair them.

**The light direction**, a scale with two tokens, `--psi-light-x` and
`--psi-light-y`:

- Both are unitless and point from the light toward the page. The defaults are
  `0.5` and `1`: the light sits up and to the left, so every shadow falls down
  and a little to the right, and the top and left edges are lit.
- A page that wants another direction sets both on `:root`, for example `-0.5`
  and `1` for a light up and to the right. `0` and `1` puts the light straight
  above. A page that wants the light to move, such
  as following the pointer, sets them from its own script. Psi ships nothing
  that moves. The docs say to leave the light at rest under
  `prefers-reduced-motion`.
- **Page-wide only.** A `var()` inside a custom property resolves where that
  property is declared. The levels are declared with the component tokens, on
  `:root` and on every `[data-psi-theme]` element (see below), so a direction
  set elsewhere does not reach them. Scoping the light to one section is not
  part of D161.
- **The lit side.** A third theme colour, `shadowHighlight`, draws a 1px inner
  edge on the side of an elevated surface that faces the light. It is an inset
  layer with no blur, offset by the direction, so it moves with the light and
  sits on the edges, never under text. Light theme: from `ref.bgPrimary`,
  alpha 0.6, which reads only on a surface darker than the canvas. Dark theme:
  from `ref.fgPrimary`, alpha 0.14, a dim edge that is brighter than light's, since it carries more of the layer. It is scoped to `shadow` and
  unpaired by the contrast gate, like the other two. A page that wants shadows
  without the lit edge sets `--psi-shadow-highlight: transparent`.

**The levels' geometry is shared by every theme.** Each level is three
layers: the lit edge, then key, then ambient. Each layer's offset is the
direction times the layer's length:

| Level | Lit edge (inset) | Key layer | Ambient layer |
| --- | --- | --- | --- |
| raised | offset 1px, blur 0 | offset 1px, blur 2px | offset 2px, blur 8px |
| overlay | offset 1px, blur 0 | offset 2px, blur 4px | offset 8px, blur 24px |
| modal | offset 1px, blur 0 | offset 4px, blur 8px | offset 16px, blur 48px |

For example:

```css
--psi-shadow-raised:
  inset calc(var(--psi-light-x) * 1px) calc(var(--psi-light-y) * 1px) 0 var(--psi-shadow-highlight),
  calc(var(--psi-light-x) * 1px) calc(var(--psi-light-y) * 1px) 2px var(--psi-shadow-key),
  calc(var(--psi-light-x) * 2px) calc(var(--psi-light-y) * 2px) 8px var(--psi-shadow-ambient);
```

An inset shadow with a positive offset paints the inner top and left edges, so
with the direction pointing down and right, the lit edge is on the side facing
the light.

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
| `Combobox` popup | `--psi-combobox-popup-shadow` | overlay |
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

- **DTCG:** each level is a composite `shadow` token with three layers, the
  first `inset`, resolved at the default direction, per theme. The three shadow
  colours are `color` tokens.
- **UI SDK bridge (`ui-sdk.css`):** `--ui-shadow` maps to
  `--psi-shadow-overlay`. The comment that says Psi has no elevation token
  goes.
- **Docs:** a new Elevation section on the Layout token page, beside Z-index,
  since the docs pair the two. It lists the four levels, their shadows, their usual z-index, the
  components bound to each, and the light direction with its page-wide rule.
  The guidance index (`guidance.ts`) gains an elevation entry, so the MCP's
  `search` and `get` serve it.
- **Figma** (D144, at the release): the three levels as effect styles at the
  default direction, the lit edge as an inner shadow. The direction stays a
  code-only switch.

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
  lifted `Card` gain a shadow that falls down and a little to the right, and a
  lit top and left edge. The changeset says so, as D160's did. No
  `Changed in` note, because no documented behaviour changes.

## What changes

| File | Change |
| --- | --- |
| `packages/tokens/src/themes/light.ts`, `dark.ts` | `shadowKey`, `shadowAmbient`, `shadowHighlight` |
| `packages/tokens/src/themes/customers/*` | no change: customer and generated themes are assembled from the base light and dark themes, so they take the three shadow colours with them; a test confirms it |
| `packages/tokens/src/scopes.ts` | the `shadow` property group |
| `packages/tokens/src/scales/elevation.ts` | new: the light direction and the three levels' geometry |
| `packages/tokens/src/components/*.ts` | `menu`, `combobox`, `toast`, `tooltip`, `dialog`, `panel`, `switch`, `card`: the shadow token |
| `packages/tokens/src/emit/*` | the levels and the direction in the CSS output; composite shadows in DTCG |
| `packages/tokens/src/bridges/ui-sdk.ts` | `--ui-shadow` → `--psi-shadow-overlay` |
| `packages/tokens/src/guidance.ts` | the elevation entry |
| `packages/react/src/{Menu,Combobox,Toast,Tooltip,Dialog,Panel,Switch,Card}/*.module.css` | `box-shadow` bound to the component's token |
| `tools/stylelint-plugin-psi-tokens.mjs` | the literal-colour check. No allowed name is added: component CSS binds only its own `--psi-<component>-shadow` |
| `packages/tokens/scripts/emit-json.ts`, `packages/docs/src/{types,pages,markdown}.ts`, `apps/site/src/pages/docs/tokens/[group].astro` | `scales.elevation` in the resolved JSON, and the Elevation section on the Layout page and its markdown twin |
| `.changeset/d161-elevation.md` | minor for tokens and react |
| `CLAUDE.md` | the decision range becomes D1–D161 |

## Testing

- **Tokens:** each level resolves in all four themes, with three layers, the
  first inset. Dark key and ambient alphas are higher than light. With the
  default direction, every layer's x offset is half its y offset.
  `--psi-light-x` and `--psi-light-y` appear once, on `:root`. The levels are
  declared under `:where(:root, [data-psi-theme])`.
- **Theme gate:** the contrast gate still passes, with the three shadow
  colours unpaired. A generated theme has all three.
- **Lint:** rule tests show the check rejects each literal form above and
  allows each allowed keyword. The rule runs over every component's CSS with
  no report.
- **Bridge:** the UI SDK test expects `--ui-shadow: var(--psi-shadow-overlay)`.
- **Components:** a unit test per bound component reads its `box-shadow`
  token. One interaction test, in a real browser, sets `--psi-light-x: -1` on
  `:root` and checks that a `Menu`'s computed `box-shadow` has negative x
  offsets on all three layers. That proves the page-wide light reaches a
  component, lit edge included.
- **VR:** every story with an overlay, `Dialog`, `Panel`, `Switch` or a lifted
  `Card` changes. CI's renders replace those baselines (D89 allows 0 differing
  pixels).
- **Docs:** `check-docs-drift` and `test:site` cover the new section.

## Not in scope

- **A surface per level**, lighter in dark themes. Part 1 says why.
- **A light scoped to one section.** Page-wide only. Scoping would mean
  re-declaring the levels wherever a light can be set, such as under
  `[data-psi-light]`.
- **A point light that follows the pointer** (the consumer's "lamp"). It would
  need a component and a hook. The directional light covers the need.
- **A sticky header that becomes raised on scroll.**

## Follow-ups

- If a consumer needs a section with its own light, scope the levels under an
  attribute, as the second option above describes.
- Figma: add the three effect styles when the library is brought to 0.44.0.
