# One border-width token (D157)

Date: 2026-12-02. Status: **Approved** 2026-12-02 by the user, on branch
`claude/d157-border-width-6ed7de`. Milestone: 0.42.0, "the consumer's own
controls".

On 2026-12-02, after a fetch, no spec, plan, remote branch or open PR used D157.
**Check it again when the PR opens.**

## Why

Psi has a token for a border's colour and for its radius, and none for its
width. Someone who builds a popup or a control beside Psi writes `thin` or
`1px`, next to Psi tokens for everything else. Psi's own CSS writes `1px` too,
so no one value says how wide a Psi line is.

## What's there today

Read on `main` at `18b5ba53`. The growth in decision 2 was measured during
implementation, in Chromium at 2px: `Card` +2px, the `Checkbox` box 18 to 20px, a
centred `Dialog` +2px, `NavBar` 65 to 66px.

- **25 lines** in 17 component CSS Modules are `1px solid <own token>`. All 25
  draw a border. There is no `2px solid`.
- **Eight more places repeat that 1px** without drawing a border:
  - `table.module.css:18`: the corner radius, less the border;
  - `tabs.module.css:80`, `:92`: the selected bar's offset, `-1px`, onto the rule;
  - `combobox.module.css:141-144`, `:155-157`: the control's height, less `2px`
    (two borders);
  - `combobox.module.css:149`: `22px`, which is 24 less two borders;
  - `combobox.module.css:187` and `menu.module.css:34`: the popup's chrome, `+ 2px`;
  - `segmented.module.css:106`: the selected segment's ring, an inset
    `box-shadow` that stands in for a border so selecting moves nothing.
- **`.psi-control`** (D155) writes `border: 1px solid`
  (`emit-utilities.ts:227`).
- **Two component tokens hold a border width**: `--psi-navbar-border-width`
  (`1px`, D110) and `--psi-app-shell-sidebar-border-width` (`0`, D114).
  `NavTree` has two line widths of its own (`guide-width` `0px`,
  `indicator-width` `3px`).
- **The docs site** writes `1px solid var(--psi-…)` 19 times.
- **A theme can already set a scale value.** A `componentOverrides` key is
  emitted as `--psi-<key>` in the theme's block, whether or not a component owns
  it. The scope gate checks such a key only if it ends in `-duration`.

## Decisions

### 1. One token: `--psi-border-width`, `1px`

In `base.css` at `:root`, beside the focus ring, from a new
`src/scales/border.ts`. It is in px, not rem: a line should not grow with the
text size.

```css
border: var(--psi-border-width) solid var(--psi-border-faint);
```

- One token, because Psi draws one width.
- The name reads as the CSS property. It sits under the same `--psi-border-`
  prefix as the colours. So does `focus-ring-width` under `focus-ring`.

**Not taken:**

- *A scale (`--psi-border-width-1`, `-2`), or `-thin` / `-thick`.* Nothing
  needs a second step. The 2px lines in Psi are the focus ring, which has its
  token, and drawn marks (decision 3).
- *`--psi-control-border-width`.* Half of the lines are popups, cards and
  tables, and a popup is one of the things the request is about.
- *One token per component (`--psi-input-border-width`, …).* That is about 17
  aliases of one value. No one has asked to change one component's width. The
  two bars that needed it already have theirs.

### 2. A theme may change it, at 1px or more

`componentOverrides: { "border-width": "2px" }`, or the variable set on any
element. It is inherited, so a nested `data-psi-theme` keeps the page's width
(D139's rule for geometry).

- **All of Psi's arithmetic follows it** (decision 3). Without that, the token
  would look changeable and break `Combobox`, `Tabs` and `Table` when changed.
- **Control heights do not move.** `Input`, `Select`, `Combobox`, `Button`,
  `SegmentedControl` and `.psi-control` are `border-box` with a height token (an
  app gives `.psi-control` its height). The line grows inward, and the content
  loses the same amount.
- **What does grow**, by twice the change in width:
  - a box with no set height: `Card`, `Panel`, `Textarea`, `InlineAlert`,
    `Toast`, `Menu`, the `Combobox` popup, `Table`;
  - the `Checkbox` box and a centred `Dialog`, which are content-box. An app
    with a `border-box` reset does not see this. They stay as they are: changing
    either would move today's render.
  - `NavBar`, by the change once. Its line is added to its height (D110).
- **The theme gate refuses anything but a px length of 1 or more** for the key
  `border-width`. `0` removes the only edge an `Input` has (WCAG 1.4.11, D120),
  which the contrast gate cannot see. A unitless `0` also makes every `calc()`
  above invalid. This is the same kind of rule as the one on `-duration` keys
  (D141). CSS set by hand is not gated, and the docs say so.
- No upper limit. The interaction test runs at 2px, and the docs say that is
  the width Psi checks.

**Not taken:**

- *A constant that the docs say not to change.* Any custom property can be set,
  so the arithmetic has to follow it anyway. After that, a ban buys nothing.
- *No gate.* One key of a theme could then make every field fail 1.4.11 while
  the build prints AA.

### 3. Which lines move

| Moves to `var(--psi-border-width)` | Stays literal |
| --- | --- |
| the 25 `1px solid` lines | `.psi-sr-only` and the hidden `SkipLink`: `1px` is a clipped box |
| the eight places above, as `calc()` of the token | `Checkbox`'s check and dash, `Tabs`' 2px selected bar: drawn marks, not borders |
| `.psi-control`, so `-borderless` with it | `NavTree`'s guide and indicator: own tokens, own design (D138) |
| the docs site's 19 lines that use a Psi colour | the `- 1px` in both `@position-try` rules: slack, not a border |
| | `Switch`'s shadow, `Select`'s chevron offsets |
| | the home page's `--promo-*` lines: not Psi colours |

- Component CSS binds the token directly, as it binds the focus ring's width.
  `psi/component-tokens-only` learns the one name `--psi-border-width`, not the
  `--psi-border-*` colours.
- At `1px` every value computes to what it is today.

### 4. The two existing tokens

- **`--psi-navbar-border-width` becomes `var(--psi-border-width)`.** It computes
  to the same 1px, and a theme that moves Psi's lines moves the bar's too. `0`
  still removes the line and its pixel.
- **`--psi-app-shell-sidebar-border-width` stays `0`.** It is a switch that is
  off. The docs that say "set it to `1px`" say `var(--psi-border-width)`. `1px`
  keeps working.
- The scope gate learns that `--psi-border-width` is a scale value. Without
  that, it reads `navbar-border-width` as a colour key and refuses the alias.
- An alias resolves at `:root`, or in a theme that sets `border-width`. Set by
  hand on a narrower element, the token does not reach the bar's own token. That
  is D139's existing rule.

### 5. A lint rule: `psi/border-width`

In a component CSS Module, a `border` width written as a number is an error,
except `0`. `thin`, `medium` and `thick` are errors too. The message names the
token.

- **Worth it, because nothing else can see the mistake.** At the default, a
  literal `1px` renders the same as the token, so `vr` passes. D82's rule exists
  for the same reason: literals are how eleven focus rings came to differ.
- It is about 20 lines in the plugin that already holds `psi/focus-ring`.
- One exception today, `Checkbox`'s check mark, disabled on its line with the
  reason.
- It does not read `calc()` or `box-shadow`. The test at 2px covers those.

**Not taken:** *extending it to apps or to the MCP's `check`.* A consumer's own
`1px` is correct CSS, and Psi has no ground to refuse it.

## Docs

- **Tokens docs page, Spacing:** a "Border width" section after "Focus ring",
  in the site page and in the markdown the MCP serves.
- **`packages/tokens/llms.txt`:** the token under "Scrims and borders": what it
  is, how to bind it, that a theme may set it, and at what limits.
  **`packages/react/llms.txt`:** one line where it lists the global scales.
- **`own-controls.mdx`:** "Let the class draw the border" gains the line for a
  popup or a box the class does not draw. "It always takes its 1px" becomes "its
  width".
- **`theming.mdx`:** the theme override, if it lists such dials.
- **`guidance.ts`:** the `sectionHeader` recipe says `1px`; it names the token.
- **JSDoc** of `AppShell`: the sidebar line (decision 4).
- **Machine artifacts:** `resolved/*.json` gets `scales.borderWidth`, and DTCG
  gets `dimension.borderWidth`.
- **Changeset:** minor. Nothing breaks, so there is no `Changed in 0.42.0` note.
- **`CLAUDE.md`:** the decision log line reads D1–D157.
- `updates.ts` belongs to the release PR.

## Verification

Tests first, each red before its change.

- **`emit-css`, `emit-json`, `emit-dtcg`, `scales`:** the token is there, in px.
- **`scope-gate`:** the `navbar` alias passes; a theme with `border-width` of
  `2px` or `1.5px` passes; `0`, `0px`, `0.5px`, `thin` and `0.125rem` are
  refused.
- **`component-scope`:** `navbar-border-width` stays page-scoped, and a theme
  that sets `border-width` declares it again.
- **`stylelint-border-width.test.ts`:** refuses `1px solid` and
  `border-width: 1px`; allows the token, a component's own token, `0` and `none`.
- **`border-width.interaction.spec.ts` (`@interaction`), Chromium**, existing
  stories with `--psi-border-width: 2px` on the root:
  - `Input`, `Select`, `Combobox` (single and multiple), `Button` outline,
    `SegmentedControl` and a sized `.psi-control` keep their token height at
    every size the story shows;
  - each draws a 2px line, and so do `Card`, `Menu` and `NavBar`;
  - the `Tabs` bar covers the rule, and the `Table` corner is the radius less 2px.
- **`vr`:** **no baseline moves.** If CI shows a difference, the work stops and
  the renders go to the user before anything is committed.
- The five gates on Node 24. `pnpm vr` runs in CI only.

## Out of scope

- A second width, or a width per component.
- The UI SDK bridge. UI SDK has no `--ui-*` token for a border's width.
- A hairline thinner than 1px on dense screens.
- The Figma library. It follows the minor release (D144).
