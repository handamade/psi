# DescriptionList: one term column for an inline list (D160)

Date: 2026-12-03. Status: **Approved**, on branch `d160-description-list-columns`.

D160 was free on 2026-12-03: D158 is claimed on `d158-file-control` (PR #230)
and D159 on the local branch `d159-combobox-status`, and nothing claims D160.
**Check it again when the PR opens.**

## Why

In `layout="inline"` each `DescriptionItem` is a grid of its own, `auto 1fr`. So
each value starts after its own term, and the values form no column: 46, 56, 77
and 69px in for "Date", "Payee", "Category" and "Amount". A detail summary reads
as a ragged edge. `FieldStack` gave a form's labels one column in D115; a list of
terms and values needs the same.

## What's there today

Read on `main` at `00bd0899`:

- `.list` is a flex column. `.list[data-layout="inline"] .item` is
  `grid-template-columns: auto 1fr` with a 16px column gap. The term has
  `min-width: 0`; the value has `overflow-wrap: anywhere`.
- **A long term squeezes its value to nothing.** Measured on plain HTML with
  Psi's rules, in Chromium 149 and WebKit 26.5, which agreed to the pixel:

  | Layout | Narrowest value, 360px list | Narrowest value, 240px list |
  | --- | --- | --- |
  | Today | 93px | 0px, and the list overflows |
  | One column, as wide as the longest term | 93px | 0px, and the list overflows |
  | One column, at most 200px | 144px | 24px |
  | **One column, at most half the list** | **164px** | **104px** |

  The long set was "Date", "Maximum number of cards per import" and a 40-character
  reference. With short terms all three single-column layouts put every value at
  77px.

## Decisions

### D160: an inline DescriptionList lays its items on one grid, with a term column of at most half its width

**1. One grid.**

```css
.list[data-layout="inline"] {
  display: grid;
  grid-template-columns: fit-content(var(--psi-description-list-term-max-width, 50%)) minmax(0, 1fr);
  column-gap: var(--psi-space-16);
}
.list[data-layout="inline"] > .item {
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
}
```

- The `gap` prop keeps setting the space between pairs, now as the grid's row gap.
  The 16px between term and value is unchanged.
- Each item stays a `<div>` that groups its `<dt>` and `<dd>`, so the markup does
  not change.
- `.list[data-layout="inline"] > :not(.item)` spans both columns, so a child that
  is not an item does not fall into the term column.
- **An item that is not a direct child** of the list, inside a wrapper element,
  keeps today's `auto 1fr` grid of its own. Subgrid needs a grid parent.
- The stacked layout does not change.
- The `50%` fallback keeps the grid valid when the react package is newer than
  the tokens package, which its peer range allows. Without it the whole
  `grid-template-columns` is invalid and every term and value stacks full-width.
- The term gets `overflow-wrap: anywhere`, as the value has. The column is capped
  below a term's min-content, so a term with no break point (a snake_case key,
  a long compound) would otherwise run over the gap into its value.

**2. `--psi-description-list-term-max-width`, default `50%`.**

- The term column is as wide as its longest term, up to half the list. A longer
  term wraps.
- A percentage, because a list sits in a 400px drawer as well as on a page. A
  fixed width either wastes the drawer or squeezes it.
- A theme or an app can set it, as any component token.
- **The cost.** In a list sized to its content, such as a flex item with no width,
  the cap is half of a narrow list and a term may wrap sooner than it has to. A
  width on the list, or the token, fixes it. `llms.txt` and the JSDoc say so.

**Not taken:**

- *Stacking below a container width, as `FieldStack` does.* Nobody asked, and the
  cap already keeps a value readable at 240px.
- *A `termWidth` prop.* The token does it, and `DescriptionList` has no size props.
- *`display: contents` on the item.* It removes the item from the accessibility
  tree in some browsers, and the grouping `<div>` is what HTML allows in a `<dl>`.

## Compatibility

Not breaking: no code stops compiling, and the documented behaviour, "a two-column
grid", still holds. Every inline list looks different: values after short terms
move to line up. The release notes say so.

## What changes

| File | Change |
| --- | --- |
| `packages/react/src/DescriptionList/description-list.module.css` | Decision 1 |
| `packages/react/src/DescriptionList/DescriptionList.tsx` | The `layout` JSDoc: one term column, at most the token's width |
| `packages/tokens/src/components/description-list.ts` and its test | `term-max-width: "50%"` |
| `DescriptionList.stories.tsx` | New: `InlineLongTerm` (a long term in a 240px column) and `InlineWrapped` (an item inside a wrapper) |
| `apps/storybook/vr/description-list.interaction.spec.ts` | New. See Testing |
| `apps/storybook/vr/stories.spec.ts-snapshots` | From CI's render: the `inline`, `gap-16` and `long-value-wraps` stories, the two new ones, and any pattern story that shows an inline list (`patterns-presets--detail-drawer`, `patterns-presets--copyable-id`). No `Dialog` drawer story renders a list, so none moves. Every other baseline stays |
| `packages/react/llms.txt` | The shared column, the cap's cost, and the token in the list of width tokens. `packages/tokens/llms.txt` lists no component token by name, so it does not change |
| `.changeset/description-list-columns.md` | Minor, for tokens and react |
| `CLAUDE.md` | The decision range |

## Testing

Real browser, `description-list.interaction.spec.ts`, on the stories:

- `Inline`: every `<dd>` starts at the same x, and every `<dt>` at the same x.
- `InlineLongTerm` at 240px: the term column is at most 120px wide, no value is
  narrower than 80px, the list does not overflow, and no term overflows its
  `<dt>`, including one with no break point.
- `InlineWrapped`: the wrapped item's value starts after its own term, as today,
  and the wrapper spans the list's full width.
- `Stacked`: each term is above its value, as today.

Unit tests: the token value, and that the `<dl>` keeps `<div><dt/><dd/></div>`
children (the existing pairing test).

axe runs on the new stories through the existing gate.

## Out of scope

Stacking on a narrow container, and a struck value on `DescriptionItem`.

## Follow-ups

None known.
