# Plan: documentation, naming and tests (D208)

Spec: `docs/superpowers/specs/2026-12-25-d208-docs-naming-tests-design.md`.

Each step starts with a test that fails on the fault, except where a step only
changes words. Heavy runs one at a time.

1. **Generators.** `packages/react/scripts/docgen.ts`: the parser and its
   filter, `typeToString`, `normaliseDefault`, `attributesOf`, `withoutTrace` (drops
   decision numbers, throws on one inside a sentence), the attribute sets, the table
   writers. Both `emit-manifest.ts` and `emit-docs.ts` use it. Test first:
   `docgen.test.ts`, and `manifest-shape.test.ts` over both manifests.
2. **`nativeProps`** and its table; the MCP's type and `get`; test in
   `manifest-shape.test.ts`.
3. **Keys tables** only where there are keys; `TabsBar`'s own token; `IconButton`'s
   note; `CopyButton`'s first sentence.
4. **Naming.** `docs/naming-rules.md` and `naming-rules.test.ts`, seen failing on
   `Combobox.onChange` and on the 15 without a `ref`. Then the rename and the refs,
   each with a component test. Then `Chip`'s `count`.
5. **Docs.** The shortcuts guide, focus, forms, `llms.txt`, `guidance.ts`, `init`,
   the MCP's overview.
6. **Presets, examples, stories.**
7. **Tools.** Test tsconfigs in `lint`; `decision-range.mjs` in `check-docs-drift`;
   the play-function check in `stories.spec.ts`, seen failing on a story that
   throws; the split tests; the `test:site` server; `generation-eval/start.mjs`;
   `showPopups`; the two test gaps.
8. **Changeset, five gates, review, pull request, baselines.**

## Counts

The split must not lose a test. Filled in when it is done:

| File | Before | After |
| --- | --- | --- |
| `stories.spec.ts` | 1046 | 1046 |
| `story-font.interaction.spec.ts` | 557 | 557, in parallel |
| `table-live.interaction.spec.ts` | 10, one of which went through 44 stories | 54: the other 9, one for each story, one that counts them |
