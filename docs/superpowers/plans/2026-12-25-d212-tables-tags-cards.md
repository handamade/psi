# Plan: tables, tags and cards (D212)

Spec: `docs/superpowers/specs/2026-12-25-d212-tables-tags-cards-design.md`.

Each step starts with a test that fails on the fault.

1. **`TableCell` `struck`.** `TableStruck.test.tsx`: the class, the word first, `struckLabel`, the provider's word,
   `data-struck`, with `numeric` / `tone` / `wrap` / `rowHeader` / `flash`, and nothing without the prop.
   `struck.interaction.spec.ts`: the line on the text, a `Tag`, a `StatusTag` and a `Count`; not on a button; the page does not grow.
2. **Widths.** `tag-width.interaction.spec.ts`: each part in a block, a row, a column and a grid has one width, also with
   a label longer than its box, and an app's own width wins.
3. **`TableCaption`.** Unit: text, attribute, doc comments. Browser: the computed name of the table.
4. **Pagers in forced colours.** `forced-colours.interaction.spec.ts`: colours while busy, both pagers, both schemes.
5. **`CardAction` `ref`.** `refs.test.tsx` and `CardAction.test.tsx`.
6. **Live table.** `TableRenders.test.tsx` and `table-css.test.ts` hold the structure: a text cell has one child, a cell
   without `flash` or `ref` fills none, the property does not inherit. Browser: the size still reaches the container, and
   no cell sees it. Then measure again.
7. **Docs.** Doc comments with the "Changed in 0.49.0" notes, `llms.txt` of both packages, a11y notes, `words.ts`, stories,
   the examples, the decision's changeset.
8. **Pictures, the five gates, a review, the pull request, baselines from CI.**
