# Plan: a figure that rolls (D233)

Spec: `docs/superpowers/specs/2026-12-28-d233-rolling-figure-design.md`. Each step starts with its failing test.

1. **Parts of a number** (`format/formatValue.ts`): `numberParts`, internal, the pieces whose text is `formatValue`'s.
2. **Cells and turns** (`RollingFigure/turns.ts`): a key for each piece by its place; how far and which way a digit turns, from a whole or a half digit.
3. **The part** (`RollingFigure.tsx`, `rolling-figure.module.css`): real text, the drawing over it, its end.
4. **Browser spec**: copy, screen reader tree, print, reduced motion, interruption, width, right to left, no layout while it turns.
5. **Measure** a page of 200 figures that change together.
6. **Docs**: page, example, specimen, story, guides, guidance, `llms.txt`, READMEs, counts, changeset.
7. Page to play with, pictures, five gates, review, pull request.
