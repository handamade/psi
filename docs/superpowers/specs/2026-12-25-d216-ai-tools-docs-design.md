# AI tools and docs (D216)

Date: 2026-12-25. Status: **Implemented** on branch `claude/d216-ai-tools-docs-99bb34`.

What an assistant could not learn from Psi's MCP server although Psi knew it, and six places in the docs and patterns that
showed less than the components do. The owner approved the scope on 2026-12-25; the defaults below are this spec's. D216 was
checked free on `main` and every remote branch at spec time.

## What was measured

On `main` at `a0b1ff54`, by `packages/mcp/scripts/measure-overview-envelope.ts` and by running the old and the new server over
the same questions.

| What | Before | After |
| --- | --- | --- |
| The overview, of the 6,000 characters it may take | 5,991 | 4,816 |
| The same, as sent, with its line breaks | 6,856 | 5,037 |
| Kinds of page the overview names | 6 | 11 |
| Growth before it has to say less of each pattern | none | 10 patterns and 30 components |
| The 69 semantic colours found by their CSS name | 0 | 69 |
| The other 1,113 `--psi-*` names that find a page | 0 | 1,109 |

The four names that still find nothing are three display styles only one theme has and `--psi-container-max`.

## Decisions

### D216: an assistant finds every part of Psi in one short list, a token by the name CSS uses, and a chart's wrong column

#### `search`

1. **The overview is one row for each kind.** The rows for topics, guides, components, patterns, token
   pages, hooks and types name every id, with a few words beside each topic and pattern; the other four (icons, single tokens,
   utility classes, upgrade notes) say how to search or ask.
   Patterns and topics had a row each, and `"id"`, `"kind"` and the punctuation cost 44 to 48 characters a row, 49 times. The limit stays
   6,000. The room goes to hooks, single tokens, the chart data type, utility classes and upgrade notes, which had been left
   out for want of it.
2. **Growth shortens words, never names.** Past the budget the words about each pattern get shorter, for all alike, as D61
   decided. The `blocked (gaps: …)` tail is never cut. Whole briefs of components, which filled what the budget had left,
   are gone from the overview: at 31 patterns there was room for none.
3. **A token is found by its CSS name**, as an app's stylesheet has it: `--psi-bg-primary`, `var(--psi-bg-primary)`, or
   `bg-primary`. The start of a name lists the family. `get` takes the same names.
4. **Any other `--psi-*` name finds the pages about it.** A page often names a family only (`--psi-button-*`), so the name is
   shortened a word at a time until a page has it, then a page with a sibling is taken, and a component's own page comes along. At most five pages.
   `get` returns nothing for such a name, and its error message names the pages.

#### `check`

5. **`unknown-column`**: a chart's `x`, `y`, `field`, `series`, `other`, `compare` or `keys` that names no column of its `data`. Only where
   the columns can be read from the snippet: written in the attribute, or a `const` nothing changes. A spread, a computed key, an
   empty list or a cast to `any` makes it silent. A wrong report costs an assistant more than a missing one.
6. **Imports or statements followed by several elements** with no wrapper are read, as is a line of prose ending in `;`
   between two elements. Both were one parse error, and nothing was checked.
7. **A slot says an exact or a bounded count** (`2..2`, `2..4`). `Split`'s contract is `2..2`: it always took two panes, and said
   so only while running. `check` and the pattern validator read the same rule.

#### Patterns

8. **An icon can fill a slot**: `{ "component": "IconSettings" }`. It takes no props: the part it sits in sizes and hides it (D124).
   A slot that lists what it accepts still refuses it.
9. **`app-shell`** folds the sidebar with the `IconButton` and `IconMenu` of the App frame guide, not a button that says "Menu".
   Its three top-level entries have icons, and the shell can open its own sidebar (`onSidebarOpenChange`), so
   `sidebarCollapse="rail"` is one prop away.
10. **`empty-state`** asks which heading the list is under. The default is `h2`, right under a page's title; it was `h3`, which
    skipped a level there. The size does not change.
11. **`row-actions`** takes a `label` for its button, "Actions for Aurora". Every row said "Actions". The menu has no name of
    its own: it takes the button's (D179).

#### Docs

12. **A description under a page title** is a secondary `Text` after the `PageHeading`, the two in a `Stack` with a gap of 4. On the
    component's page, with an example. No new prop: `Stack` and `Text` say it in one line, and the title stays the page's name.
13. **The `Table` columns and `Meter` examples use `Grid`** in place of an inline grid.

## Defaults chosen here

| Question | Default | Why |
| --- | --- | --- |
| `OverviewPatternBrief` in the package's types | Kept, deprecated | An app that imports the type still compiles |
| `bg-primary` without the dashes | Finds the token | It had no answer before |
| `psi-bg-primary` | Does not | That is how a utility class is written |
| What a pattern says in the overview | Its intent up to the first pause, at most 40 characters | A phrase that ends reads better than one that is cut |
| The menu button's name in `app-shell` | "Menu" | The guide's, and what it was |

## What an app can notice

Nothing in a component. A program that reads the overview's rows, and not only an assistant, finds `pattern:*` and
`topic:*` where it had one row for each. A pattern's preset is code an app has pasted; it does not change by itself.

## Out of scope

- The names of the 45 icons in the overview: a search by what an icon shows finds it.
