# Plan: upgrade notes (D183)

Spec: `docs/superpowers/specs/2026-12-22-d183-upgrade-notes-design.md`.

1. **Parser.** `tools/lib/upgrade-notes.mjs`, test first.
   `upgradeNotes(text)` → `null` (no section), `[]` (none) or the notes.
   `sectionProblem({ file, text })` → the check's message or `null`.
   `changelogUpgrades(changelogs)` → `[{ version, notes }]`, newest first,
   `notes: null` for a release without a section, deduplicated across packages.
2. **Check.** Call it from `tools/check-docs-drift.mjs`. `tools/release-status.mjs`
   warns for an excused file. Template in `.changeset/README.md`.
3. **MCP.** `packages/mcp/src/upgrades.ts` renders a range; `store.ts` serves
   `upgrade:*`, a search brief and a suggestion; `BuildInputs.upgrades`;
   `scripts/read-upgrades.ts` reads the changelogs; `get`'s description; `init`.
4. **Notes** for the ten pending changesets: from each spec and diff, checked by
   rendering 0.45.0 and this branch and comparing markup and CSS.
5. **Docs.** `ai.mdx`, the MCP's README and `llms.txt`, `CLAUDE.md`, a changeset.
6. **Prove it end to end:** run `changeset version` for real, build the MCP, ask
   for `upgrade:0.45.0`, then put the tree back.
7. The five gates:

   ```bash
   pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
   ```

8. Independent review, fixes, recheck D183, pull request, auto-merge.
