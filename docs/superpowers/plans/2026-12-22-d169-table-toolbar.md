# Table toolbar patterns (D169) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Executed inline, task by task, tests first.

**Goal:** four patterns (`active-filters`, `export-menu`, `column-settings`, `table-toolbar`) with working presets, and three icons.

**Architecture:** a pattern's JSON keeps the structure, content and inputs. A new optional field, `module`, names a hand-written preset in `packages/react/patterns/presets/`. The build inlines a module's sibling imports, so each published preset is one self-contained file. Storybook mounts the same modules and the unit and browser tests drive them.

**Tech stack:** React 19, TypeScript, vitest + Testing Library (jsdom), Playwright over built Storybook.

**Spec:** `docs/superpowers/specs/2026-12-08-d169-table-toolbar-design.md`, starting with "Changes at build time, 2026-12-22".

## Global constraints

- No component changes. `Table` in particular is another decision's.
- No control takes a `size`: all follow `data-psi-density` (D174).
- The repository is public: "a consumer app", never a name.
- Focus moves only when it is lost (Focus guide).
- Sibling sessions share this Mac: run affected test files only, `--maxWorkers=3` on full runs.

## Task 1: icons

Files: `packages/react/src/icons/{IconDownload,IconColumns,IconArrowUp}.tsx`, `index.ts`, `src/index.ts`, `keywords.json`, `THIRD-PARTY-NOTICES.md`, `icons.test.tsx`.

- [x] Test first: 41 icons, three shapes, `IconArrowUp` is `IconArrowDown` turned over, each named in the notice under its source.
- [x] Add them: `download` and `arrow-up` from Feather, `columns-3` from Lucide.

## Task 2: a pattern may name a module

Files: `scripts/preset-module.ts` (new), `patterns-loader.ts`, `patterns.ts`, `emit-patterns.ts`, `patterns/pattern.schema.json`; tests `scripts/preset-module.test.ts` (new), `seed-patterns.test.ts`.

Produces: `bundlePresetModule(file: string, read: (file: string) => string): string`; `Pattern.module?: string` (the bundled source); `"authored": true` on such a pattern in `dist/patterns.json`.

- [ ] Tests first: inlines a sibling once, dependencies before dependants; merges and sorts named imports; refuses an import form it cannot merge, and a missing sibling.
- [ ] Tests first: a module pattern needs no `story` and may leave an input unbound; it may not have `parameters`, or `optional` or `when` nodes; `renderPreset` returns the module.
- [ ] Test first (`seed-patterns`): for each module pattern, the module's Psi imports are the tree's components and required icons, every fixed piece of content is in the module, and its props type equals the declared inputs in both directions.

## Task 3: the four presets

Files: `patterns/presets/{active-filters,export-menu,column-settings,table-toolbar}.tsx`, the four JSON files; tests `patterns/presets/*.test.tsx`; `vitest.config.ts` aliases `@handamade/psi-react` to source.

| Module | Exports |
| --- | --- |
| `active-filters` | `ActiveFilter`, `ActiveFiltersPattern({ filters, onRemove, onClear, results, tableRef })` |
| `export-menu` | `useExport(onExport)`, `ExportMenu`, `ExportRefusal`, `ExportMenuPattern({ formats, onExport })` |
| `column-settings` | `ColumnLayout`, `ColumnSettingsPattern({ columns, layout, onLayoutChange })` |
| `table-toolbar` | `TableToolbarPattern` with all of the above, `onRemoveFilter` and `onClearFilters` |

- [ ] `active-filters` tests: nothing with no filter; Clear all from two; one announcement, after loading, for one or several removals; none if the filter stays; focus to the table after the last tag and after Clear all.
- [ ] `export-menu` tests: disabled and `aria-busy` while pending, same label; the rejection's text in an alert; dismissing clears it and returns focus; the next export clears it.
- [ ] `column-settings` tests: names; edge buttons disabled; Apply disabled with every column hidden; `null` for the default; `width` and `pinned` survive a move; Cancel changes nothing; focus and the status line after a move.
- [ ] `table-toolbar` test: a refusal shows under the row and outside it.

## Task 4: stories and browser tests

Files: `apps/storybook/src/patterns/preset-demos.tsx` (new), `TableToolbar.stories.tsx` (new), `scripts/emit-pattern-stories.ts` and its test, `vr/table-toolbar.interaction.spec.ts` (new), `vr/stories.spec.ts` (waits).

- [ ] The generator emits `render: () => <demos.ActiveFilters />` for an authored pattern, so a module without a demo fails the Storybook typecheck.
- [ ] Browser tests: the last tag moves focus to the container; focus returns to Export when the file is made; a move keeps focus on its row; at an edge it goes to the row's other button; the actions stay at the end of their line after wrapping, left-to-right and right-to-left; compact makes every button 24px; axe on the four presets.

## Task 5: prose, counts, eval, gates

- [ ] `filter-toolbar` and `filter-form` intents name `active-filters`; counts 25 to 29 where `check-docs-drift` reads them; "generated, never hand-written" corrected in `llms.txt`; the MCP's stateful-pattern list; `CLAUDE.md` decision range; an eval task; the changeset.
- [ ] `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`
- [ ] Independent review of the whole diff, fixes, pull request without auto-merge, `vr` baselines from CI.
