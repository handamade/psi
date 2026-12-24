# MCP lookup and checks (D205): plan

Spec: `docs/superpowers/specs/2026-12-24-d205-mcp-lookup-checks-design.md`. Every step is test first.

1. **Safe `check`** (`packages/mcp/src/check`, `nearest.ts`)
   - `parse.ts`: an iterative `walk` that hands a value down to children, an iterative `tagOf`, the stricter fragment
     retry, a finding for code nested too deeply.
   - `nearest.ts`: skip candidates whose length rules them out. `rules.ts`: messages are built only for the findings listed.
   - `index.ts`: caps for findings, "Not checked" and "Skipped"; long names cut.
2. **`forwardsRest`** (`packages/react/scripts/pass-through.ts`, used by both `emit-manifest.ts` and both `emit-docs.ts`)
   - Read from the source; the build fails on a contradiction. The sentence under each props table. The site shows it.
3. **New findings** (`packages/mcp/src/check`)
   - Dropped attributes, hidden icons with a label, the other package's names, `data.ts` for a chart's data.
4. **Lookup** (`packages/mcp/src/store.ts`, new `utilities.ts`)
   - `<kind>:*`, utilities, the word "icon", `suggest` by kind, topic summaries. `description` for each utility family in
     `packages/tokens/scripts/emit-utilities.ts`. Two guide descriptions.
5. **Server**: `load-index.ts`, a dynamic import of `check`, the quiet refusal, `ContrastSolveError` in
   `packages/tokens/src/generate`, the name limit, chart names from the manifest.
6. **Small items**: guide `order`, line breaks in cells, `tsc -p packages/docs` in `pnpm lint`, the site gate's import, the
   store tests dropped in D129.
7. **Words**: MCP README and `llms.txt`, tool descriptions. Changeset with upgrade notes.
8. Merge `origin/main`. All five gates. The built server over stdio. Independent review. Pull request.
