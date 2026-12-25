# Documentation, naming and tests (D208)

Date: 2026-12-25. Status: **Implemented** on branch `claude/d208-docs-naming-tests-bb2a66`.

What the docs say wrongly or not at all, one name for one thing, one set of
generators for both packages, and five tests or tools that did not check what
they were for. The owner approved the scope; the defaults below are this
spec's.

D208 was checked free on `main` and every remote branch at spec time.

## What was there

Each was read or measured on `1259aedc` before anything changed.

| Fault | Measured |
| --- | --- |
| Prop names | Of all names in both manifests, one thing has two: a chosen value is reported by `onValueChange` on seven components and by `onChange` on `Combobox`. |
| `ref` | 19 components take none. 15 of them draw an element of their own. |
| Decision numbers | In the published description of nearly every component: "(D88)" tells a reader nothing. |
| Keys tables | 14 docs pages have a "Keyboard & assistive tech" table with a header and no row. |
| Quoted defaults | `"\"Clear\""` and `"32"` in react's manifest, where charts' has `Clear` and `32`. |
| Test files | No gate type-checks them. 151 type errors: 107 in charts (106 with one cause), 30 in react, 9 in tokens, 5 in the browser specs. |
| `Density` stories | Built with `psi-stack` and `psi-cluster`, two classes that do not exist, so nothing in them has a gap. |
| Reduced motion | Four places say every duration becomes zero. It becomes 0.01ms, so that `transitionend` still fires. |
| `Switch` | Its table shows neither `checked` nor `onChange`. |

## Decisions

### D208: one thing has one name in every component, the documentation says what the code does, and every test file is checked

### D208: One name for one thing, one source for the docs, and tests that can fail

#### Naming

1. **The rules are in `docs/naming-rules.md`**, and a test holds both manifests
   to them (`packages/docs/__tests__/naming-rules.test.ts`, in `pnpm test`). An
   exception is a line in that test with its reason; one that no longer applies
   fails too.
2. **One rename.** The old name works through 0.48.0 with a warning in
   development.

   | Old | New | What an app does |
   | --- | --- | --- |
   | `Combobox` `onChange` | `onValueChange` | Rename the prop. The value and the moment are the same. |

   Given both, only `onValueChange` is called, and the warning says so.
3. **What keeps its name, because it means something else.** The reasons are in
   the rules.
   - `tone` is how strongly text speaks, `variant` is the look of a surface, and
     `status` is what a thing is.
   - `subtle` on `Tag` and `StatusTag` applies to every variant; `*-subtle` is a
     variant of its own.
   - `onOpenChange` asks both ways, `onClose` can only ask to close and says why,
     `onDismiss` removes.
   - `error` is a boolean on a control and the message on a `Field`.
4. **`ref`** on the 15 that draw an element: `BarChart`, `ChartTable`,
   `CursorPagination`, `LineChart`, `MenuCheckboxItem`, `MenuItem`,
   `MenuRadioGroup`, `MenuRadioItem`, `MenuSeparator`, `MenuText`, `NavGroup`,
   `Pagination`, `PointTooltip`, `Sparkline`, `Stat`. It is the element that takes
   `className`, where there is one. `Announcement`, `AppShellBanner`,
   `PsiProvider` and `Tooltip` draw none of their own.
5. **`Chip` takes `count`**, as `Tab` does. `Chip` is not published yet, so this
   replaces a `Count` among the children with no alias, and looks the same.

#### Manifest and generators

6. **One module, `packages/react/scripts/docgen.ts`**, has what the react and the
   charts generators both need, beside `pass-through.ts`, which both use already. A
   test compares the shape of both manifests.
7. **`nativeProps`** in the manifest: the few inherited props an app cannot do
   without, such as a `Switch`'s `checked` and `onChange`, by an explicit list per
   component. The build fails when a listed prop is not inherited, and a test fails
   when an input, select or textarea component has no list. It is a second table
   on the docs page, so the MCP's `get` has it.
8. **Bare defaults**: a quoted string loses its quotes and a number is a number.
   An expression stays as written.
9. **No decision number is published.** The generators drop "(D88)" from what
   they publish, and stop the build on one that is part of a sentence. The source
   keeps them.
10. **No test declaration** in react's `dist`.

#### Docs and examples

11. **A guide to keyboard shortcuts**: when to have one, its scope,
    `event.code` against `event.key`, what the browser and the system have taken,
    `aria-keyshortcuts`, and showing it. Guidance only: Psi has no helper.
12. **The Focus guide** says where focus goes when an action removes what held it:
    the next row, else the previous one, else the table's caption, else `#main`.
    A toast's `onFocusReturn` runs after its action, so an Undo that brings the row
    back can take focus there.
13. **The Forms guide** and the `filter-toolbar` pattern say where the error of a
    control with no visible label goes: a `Field` without a `label`, which hangs it
    below the control. The control keeps its `aria-label`. A hidden label would
    leave its 20px of room empty.
14. **`init`'s `AGENTS.md`** names the utilities topic.
15. **Presets**: `date-range-filter` aligns to the start, so an error under one
    date does not move the other; the two filter presets' `Select`s have options;
    `account-menu` has its label cap in markup.
16. **Examples and stories**: `Stack` in `status-tag` and `cursor-pagination`, and
    in the density stories.

#### Tests and tools

17. **Test files are type-checked** in `pnpm lint`, so in CI's `checks` job.
    `tools/typecheck.mjs` runs the nine projects at the same time, in about 11 s,
    and fails on a test file that none of them reads. 152 wrong lines were fixed.
    No declaration of a test is in a published package.
18. **`check-docs-drift` reads the decision range** in `CLAUDE.md` against the
    titles of the specs, both ways, from D75. Older specs do not name their numbers
    in one form.
19. **`vr` fails a story whose play function throws**, with the error.
20. **The slow browser tests run in parallel**, one test for each story. The count
    of stories, themes and assertions is unchanged; the plan has the numbers.
21. **The browser gates' server** says when it stopped, how, and what it printed
    last. No retry. The cause of the one death seen was looked for and not found:
    42,000 requests, one in three of them cut off, did not bring it down.
22. **`tools/generation-eval/start.mjs`** starts the agent in an empty folder
    outside the repository, with the MCP server and nothing else.
23. **An open popup is visible in every unit test of `psi-react`.** jsdom hides every `[popover]`,
    so a role query or axe found nothing in one. The shared setup shows any that
    is open, so no test needs a helper of its own.

## Left out

- `Table`'s `onSelectionChange` with `selected`, and the three words for "nothing
  here" (`emptyMessage`, `emptyText`, `emptyLabel`). Each would be a rename that
  the scope does not name. They are exceptions in the test, with that reason.
- A helper for keyboard shortcuts.
