# The whole system on one page: an explorer at `/docs/explore/` (D154)

Date: 2026-12-02. Status: **Approved** 2026-12-02. PR 1 of 3, the wall, is implemented on branch `d154-explore`.
PRs 2 and 3 are not started.

D154 had no `## Decisions` entry in any spec, no mention on any branch on `origin` and no open PR on 2026-12-02
(D153 is the highest claimed). It was checked again on 2026-12-02 and is still free.
**Check it again when the PR opens.**

## Why

The docs site and Storybook both show one component at a time. Nobody can see whether a 32px `Input`, `Select` and
`Button` still line up, or what moves when `--psi-fg-primary` changes, without opening pages one by one. At 60 exports,
429 component tokens and four themes, that no longer fits in anyone's head.

The prompt was PrevUI, a tool Alexander Fandén built for Deel's design system: every component, variant, state and token
at a glance, to spot inconsistencies and see what a change touches. Only the post's text was read, not its video.

Two questions define success:

1. **Is anything inconsistent?** Put like beside like, across components, sizes, variants, states and themes.
2. **What does this token touch?** Pick one and see every token and specimen that depends on it.

The owner chose: a public page on the site, live specimens rather than screenshots or Storybook stories, and a wall with
an inspector plus a comparison table.

## What's there today

Read on `main` at `ba9670b5` (0.41.0).

- `packages/docs` holds `componentPages` (39 pages covering all 60 exports), one or more examples per page, and the
  generators for each docs page's markdown twin.
- `manifest.json` gives each prop's literal values: `Button`'s `variant` is 8 strings and its `size` is
  `24 | 32 | 40 | 48`. `disabled` on `Button`, `Input` and others is a native attribute, so it is not in `props`.
- **The token graph exists in pieces.** `resolved/<theme>.json` carries the formula of each of the 42 semantic tokens:
  20 start from a palette slot and 22 from another token (`ref(fgPrimary) → alpha(0.7)`). `components.css` binds component
  tokens to semantic tokens, scales and each other. `styles.css` and `utilities.css` bind all of them to rules. Nothing
  joins the three.
- **Formulas differ by theme** for 22 of the 42 semantic tokens, and a theme may override component tokens (`ember` sets
  `button-font`, `card-radius` and `media-tint`). So there is one graph per theme, not one graph.
- **Interaction states are CSS only.** `styles.css` (67 KB, 10 KB gzipped) uses `:hover`, `:focus-visible` and `:active`.
  No prop turns them on.
- **A nested theme is not a page theme.** Psi's guidance says so for fonts (`--psi-text-*` substitutes at `:root`), and
  D139 keeps geometry at the page's values on purpose. `ember` nested in a light page would not show ember's fonts.
- Every docs page has a markdown twin, and `test:site` checks that `/docs/llms.txt` lists exactly them. The changelog's
  twin is written by the site and is not in the MCP index.
- `AppShell` is framed in an iframe in its docs example, because it brings its own landmarks.

## Decisions

- **D154 — The site gains `/docs/explore/`, a generated page that shows every component as a live grid of its variants
  and sizes, compares like with like, and traces tokens in both directions.** It is read-only. The sections below are its
  parts.

### 1. Specimens: one small file per docs page

`packages/docs/specimens/<slug>.tsx`, one for each entry in `componentPages`, beside `examples/`. An example is code to
paste; a specimen is a cell in a grid, so they stay separate.

```tsx
import { Button } from "@handamade/psi-react";
import { defineSpecimen, type Axes } from "../src/specimen";

type P = Axes<typeof Button, "variant" | "size" | "type" | "disabled" | "href">;

export default defineSpecimen<P>({
  rows: "variant",
  columns: "size",
  render: (props) => <Button {...props}>Save</Button>,
  extras: { disabled: { disabled: true }, link: { href: "#" } },
  skip: [{ prop: "type", reason: "Form behaviour, not a look." }],
});
```

- **Axis values are never typed in the file.** `rows` and `columns` name props, and their values come from
  `manifest.json`. A new variant appears on the wall with no edit. Either may be left out, so a component with no such
  prop is one cell.
- **`extras`** are named sets of props shown once each, at the defaults: disabled, error, struck, indeterminate. An
  extra sits in the column its own props give, else in the column of the prop's default, else it spans the columns.
  Its name is its row label.
- **A specimen may give its component what it needs to show a difference.** `FieldStack` gets 520px, because a start
  stack stacks its labels below 480px of its own width. `SegmentedControl`'s `fill` gets a width. `Toolbar`'s `start`
  and `end` rows hold a labelled `Field`, which is what those alignments are for. An extra that would look the same in
  its frame is left out (`NavBar`'s `fluid`).
- **`skip`** leaves out an axis value or a whole axis, and requires a reason string.
- **`frame: true`** renders the specimen in an iframe, as the docs example does. For `AppShell` and `NavBar`, and for
  any other component whose media queries answer to the viewport and would read wrongly in a cell. The frame's
  contents are inert and the iframe has `tabindex="-1"`, so it is no tab stop. Its title names the specimen.
- **`hydrate: true`** is for a look that needs JavaScript, such as a checkbox's `indeterminate`.
- **Overlays show closed.** `Dialog`, `Menu` and `Tooltip` sit on the wall as their trigger and open in the inspector.
  `Toast` is drawn in place as a `Toast`, not in a region.

### 2. Wall cells are inert HTML, with one button over each

Several hundred live controls would be several hundred tab stops, duplicate landmarks and one very large hydration.

- Each specimen is rendered to HTML at build, inside an `inert` wrapper. It ships no JavaScript unless `hydrate` is set.
- A sibling `<button>` covers the cell, named by what it shows: "Inspect Button, accent, 32". Pressing it opens the
  inspector.
- Each component's cells are one tab stop, and the arrow keys move between them (roving `tabindex`). So the page has one
  stop per component, not per cell. In PR 1 there are no Inspect buttons, so each section's scroll area is its one tab
  stop, which lets a keyboard user scroll it. PR 2 replaces it with the roving cells.
- Sections use `content-visibility: auto`, so the browser skips drawing what is off screen.

**What this costs:** axe skips inert content, so the wall proves nothing about the specimens' own accessibility. The docs
examples and `a11y.axe.test.tsx` already cover that. The inspector's specimen is live and is covered here.

### 3. Forced states: a second copy of the stylesheets

A build-time route, `/docs/explore.css`, reads the built `styles.css` and `utilities.css` with PostCSS and replaces each dynamic
pseudo-class, leaving every other selector, the order and the `@layer`s as they are:

```css
.button:hover:not(:disabled)
/* becomes */
.button:is(:hover, [data-psi-force~="hover"] *):not(:disabled)
```

The specificity does not change: `:is()` takes its most specific argument, and both are one class-level selector. It is a
whole copy, not a sheet of extra rules, because extra rules loaded last would beat later rules of equal specificity that
they should lose to. `@media (forced-colors: active)` is not a pseudo-class and is not touched; that is why this uses a
parser and not a regular expression.

The wall's state filter sets one attribute: `hover`, `focus-visible`, or `hover active` for Pressed, since a pressed
control is also hovered. The toolbar's Focus option sets `focus-visible`. A forced focus skips `:disabled` elements,
which can never have it, so the copy writes it as `:is(:focus-visible, [data-psi-force~="focus-visible"]
:where(:not(:disabled)))`. `:where()` is 0, so the specificity stays. Only this page loads the copy. The published
packages do not change.

### 4. Theme scopes that match a real page theme

The theme filter changes the specimens, not the site around them. Each specimen area carries `data-psi-theme` and
`data-explore-scope`.

A second generated sheet declares again, under `:where([data-explore-scope])`, every custom property that `base.css` and
`components.css` declare under `:root`, in the same layers. Text styles and geometry then substitute inside the scope,
and the theme's own block still wins. The four `--psi-font-*` roles are left out, so the site's fonts are inherited unless
the theme sets its own.

A framed specimen's document carries the attributes itself. The toolbar sets them in the loaded frame, or in its URL
before it loads, so no filter adds a history entry.

This does not reopen D139. A nested theme in an app should keep the page's geometry; a specimen should show what the
theme looks like as a page. The sheet belongs to this page only.

A theme's webfont shows only if the site ships it. `ember` names Archivo, which the site does not load, so its sans text
falls back to `system-ui`, as it does for any consumer who has not loaded the font.

### 5. The token graph

`packages/docs/src/graph.ts` exports `buildTokenGraph(theme)`, with no DOM and no React. Input: the built files above.

| Node | From | Edges to what it depends on |
|---|---|---|
| slot | the formulas (`accent`, `ink`, `canvas`…) | none |
| scale | `base.css` | other scale tokens |
| semantic | `resolved/<theme>.json` | `slot(x)` or `ref(x)` in its formula |
| component | `components.css`, then the theme's own overrides | each `var(--psi-…)` in its value |
| rule | `styles.css` and `utilities.css` | each `var(--psi-…)` in its declarations |

A **rule** node holds its selector with the dynamic pseudo-classes and pseudo-elements removed, the states they stood
for, and its media condition. The browser asks `matches()` with that selector, so joining tokens to specimens needs no
hand-kept map, and a token used only on hover is still found and labelled "hover".

Two limits, stated on the page:

- A rule that matches may still lose the cascade. The inspector says "bound by", never "painted by".
- A `var()` whose name nothing declares is a **hook** (`--psi-button-font` is a documented one, `--psi-pagination-digits`
  is set inline). It is listed as a hook, not as an error.

**Unused tokens** are component tokens that no rule and no other token binds. On 0.41.0 there are three:
`--psi-select-placeholder`, `--psi-tabs-32-height` and `--psi-tabs-32-padding-x`. A test pins the list, so a fourth needs
a deliberate edit. Removing the three is not part of this decision.

### 6. The page

The route is `apps/site/src/pages/docs/explore.astro`, in the site's own header and `AppShell`, full width, with no docs
sidebar and no "On this page". The header, the phone's bottom bar (now four items) and the docs sidebar's Get started
section each gain an **Explore** link.

Three views, in a `SegmentedControl`:

- **Wall** (default). One section per docs page, in `componentPages` order: the name, linked to its docs page, what the
  grid covers, and the grid. Filters: text, variant, size, state, theme. A filter hides cells, and a section with none
  left is hidden. A status line under the filters says how many specimens are shown and is announced. When nothing is
  left, the page says so and offers "Clear filters". It resets text, variant and size, and keeps state and theme. An
  extra or a one-axis cell matches the size and variant filters by its default.
- **Compare.** A Psi `Table` whose rows are components and whose columns are one axis: size, variant, state or theme. A
  row appears only if the component has that axis. A value the component lacks is an empty cell with "Not available" for
  assistive technology. Columns are the union of the values: sizes ascending, variants in the order first met. For state
  and theme, each row is the component at its defaults.
- **Tokens.** The semantic tokens grouped by kind, then the component tokens grouped by component, with a filter that
  includes "Unused". Picking one shows its chain up to its slot and down to its dependents. The wall beside it dims every
  cell that does not depend on the token, directly or through other tokens. It also says how many cells do, so the
  dimming is never the only signal.

**The inspector** is a `Panel` docked at the end. Below 960px it is a `Dialog` with `placement="inline-end"`, a drawer: Psi
has no bottom sheet (`center`, `inline-start` and `inline-end` only), and this page is not a reason to add one. It shows:

1. the specimen, live, in the chosen theme; overlays open here;
2. its props as JSX, with a Copy button;
3. the tokens bound to it, grouped by state, each expandable to its formula and value in the chosen theme;
4. links to its docs page and its Storybook stories.

On desktop it is not modal: focus moves to its heading when it opens and back to the cell's button when it closes, and
Escape closes it.

**The URL holds the view**, so a link reproduces it: `view`, `q`, `variant`, `size`, `state`, `theme`, `by` (Compare's
axis), `pick` (`button/accent/32`) and `token` (`fg-primary`). Defaults are left out. It is written with `replaceState`,
so Back leaves the page rather than stepping through filters. A value that does not exist is ignored and dropped. The
page's canonical link is the plain address.

**Without JavaScript** the whole wall is there, in light, with its headings linked. The controls that need a script are
not shown.

### 7. The markdown twin

`/docs/explore.md` is written by the site, as the changelog's is: each component with its axes' names and every
specimen's label, and each semantic token with the component tokens that reach it, in light. It joins `/docs/llms.txt`.
It is not added to the MCP index, so no published package changes and **no changeset is needed**. Serving the graph
through the MCP is deferred.

## Where the code goes

| Unit | Does | Depends on |
|---|---|---|
| `packages/docs/src/specimen.ts` | `defineSpecimen`, and expanding one into cells from the manifest | manifest |
| `packages/docs/specimens/*.tsx` | one specimen per docs page | `specimen.ts`, psi-react |
| `packages/docs/src/graph.ts` | `buildTokenGraph`, dependents, unused tokens | built CSS and JSON |
| `packages/docs/src/explore-css.ts` | the two stylesheet transforms | PostCSS |
| `apps/site/src/pages/docs/explore.css.ts` | serves both generated sheets as one file, linked after the bundled CSS | `explore-css.ts` |
| `apps/site/src/explore/state.ts` | parse and write the URL; pure | none |
| `apps/site/src/explore/apply.ts` | filters the static wall and sets the state on scopes and frames | `state.ts` |
| `apps/site/src/explore/registry.ts` | maps each slug to its specimen | `packages/docs/specimens` |
| `apps/site/src/explore/sections.ts` | each page's grid, the filter options and the twin | `specimen.ts` |
| `apps/site/src/pages/docs/explore/frame/[slug]/[index].astro` | one document for each framed cell | the registry |
| `apps/site/src/explore/*.tsx` | toolbar, inspector, Compare, Tokens | all of the above |
| `apps/site/src/pages/docs/explore.astro` | the static wall and the islands | all of the above |

PostCSS is in the lockfile only through other packages. It becomes a direct dependency of `packages/docs`, which is private.

The inspector and Compare load on first use; the specimen registry loads with the first hydrated section scrolled into
view.

## Failures

- **A docs page with no specimen, a specimen for no page, or an axis that is not a prop** fails a unit test and names the
  file. A literal value of the
  page's main export that is neither shown, nor the default, nor skipped with a reason fails it too.
- **A specimen that throws while rendering** fails the site build. It is not caught.
- **A selector or formula the graph cannot parse** throws with the selector or token named. A graph that silently drops
  an edge would answer "what does this touch" wrongly.
- **A specimen that throws in the browser** shows an `InlineAlert` in the inspector. The rest of the page keeps working.
- **A lazy chunk that fails to load** shows an `InlineAlert` with "Try again", as search does for its index.

## Testing

Unit (Vitest):

- `specimen`: expansion over two axes, one axis and none; `extras`; `skip` needs a reason; coverage of every page and
  every manifest value.
- `graph`: `fg-primary` reaches `--psi-button-neutral-fg` directly and `border-strong` through its formula; an ember
  override replaces the base edge; a hook is a hook; the unused list is exactly the three above; a bad formula throws.
- The force transform: `:hover` inside `:not()`, a selector list, `:focus-visible`, `@media (forced-colors: active)`
  untouched, layers and rule order kept.
- `state`: a round trip for every parameter, defaults left out, unknown values dropped.

Real browser (`apps/site/site-gate/explore.spec.ts`):

- **Forced equals real.** For `Button`, `Input` and `Tabs`, the computed styles under forced hover and focus equal the
  styles under a real hover and a real keyboard focus.
- **A scope equals a page.** For all four themes, every `--psi-*` property except the font roles computes the same in a
  scope on a light page as on `<html>` of a page in that theme.
- axe on each view with the inspector open, light and dark.
- Keyboard: one tab stop per component, arrows inside, Enter opens the inspector, Escape returns focus.
- A URL with every parameter restores the view; the page without JavaScript has every component's heading; no horizontal
  scroll at 320px outside Compare's table container; `/docs/explore.md` joins the twin tests' expected list.

The first slice measures the page's HTML, gzipped, and the time to a usable page, and adds a size budget to the gate at
1.25 times the measured HTML. The built HTML is 19494 bytes gzipped and the budget is 25000, the measured size times
1.25 rounded up to the next 1000. Both were measured again after the last fix wave. The time to a usable page is the
time from navigation to a visible toolbar: 144 ms, the median of five runs in headless Chromium against a local server
on 2026-12-02.

`vr` is not extended. Its baselines are Storybook's, and the wall would repeat them.

Gates: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`.

## Building it

Three PRs, each useful without the next:

1. **The wall:** specimens, both generated sheets, the Wall view with its filters, the URL and the twin's component half.
   Cells have no "Inspect" button yet: it would open nothing.
2. **The graph:** `graph.ts`, the inspector and the cells' buttons, the Tokens view and the twin's token half.
3. **Compare.**

D150 applies: each PR goes live when it merges, unless a changeset with a bump is pending. Then it waits for that release.

## Not in scope

- **Editing tokens on the page.** The scopes and the graph are built so that it can come next, with the theme gate's
  contrast checks. Its own number.
- **Visual diffs between releases.** They can start from `vr`'s baselines. Its own number.
- **Usage analytics** across the apps that use Psi. Its own number.
- **A zoomable canvas.** Scaled-down components are hard to read, and the page would be much harder to use from a
  keyboard.
- **The MCP serving the graph.**
- **Pattern specimens.** Patterns stay in Storybook and the MCP, as D121 left them.
- **An index page at `/docs/components/`.** See below.

## Found on the way

- **`/docs/components/` is a 404 on psi.kurkin.de** (checked 2026-12-02), and it is linked from the header, the bottom
  bar, the hero's "Browse components" and the footer. `apps/site` has no index page there. The fix is small, is needed
  before this ships and is separate from it.
- Three component tokens are declared and bound by nothing (section 5).
