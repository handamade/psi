# Plan: the mark of the chosen item travels (D230)

Spec: `docs/superpowers/specs/2026-12-29-d230-travelling-mark-design.md`. Each step starts with its failing test.

1. **The way** (`packages/react/src/internal/mark/way.ts`): where the mark is at each moment, the walls, a turn halfway.
2. **The hook** (`useTravellingMark.ts`): sees a new choice, puts the drawing in, takes it out; the cases in which it does not travel.
3. **`Tabs`** (`tabMark.ts`), **`SegmentedControl`** (`segmentMark.ts`), **`NavBar`** (`linkMark.ts`), each with its CSS.
4. **Browser specs** and two stories without pictures: `Tabs / Open files`, `NavBar / Changing section`.
5. **Measure:** contrast on the way, the landing in every story, a busy page.
6. **Docs:** JSDoc, `llms.txt`, changeset, the decision range.
7. Page to play with, pictures, five gates, review, pull request.
