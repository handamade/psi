# Generation eval — dispatch prompt

Start a run with

```bash
node tools/generation-eval/start.mjs
```

It gives a fresh agent the prompt below in an empty folder **outside this repo**, with the hosted
Psi MCP and a way to write files, and nothing else (D208). An agent started inside the repo is
given `CLAUDE.md` and the memory of earlier sessions, so what it knows is no longer what the
published documentation told it: the runs of 2026-11-29, 2026-12-01 and 2026-12-03 were like that,
and are not strictly comparable with later ones. The script reads the start of the transcript
and says so if the run had another folder, MCP server, tool, plugin or memory. `--brief <file.md>` sends another task, `--model <id>` picks the model.

The MCP describes the latest release on npm, not `main`. Do not add context to the prompt.

Run it before a minor release, and after a change to a recipe or a guide that it reads. Log the
result as `runs/<date>.md` (see `RUBRIC.md` for how to score it). `tools/release-guard.mjs` refuses
a minor or major release when a minor one has been tagged since the newest file in `runs/` (D144,
D148).

The primary task is a **ledger screen** (D69). It replaced a settings form, which only ever
exercised components that already existed and so could measure documentation quality but never
coverage. The ledger arc's completion criterion (D59) is a run of this task with **zero
improvisations**.

---

## The prompt

You are building a screen for a product that uses the Psi (Ψ) design system, published on npm as
`@handamade/psi-react`, `@handamade/psi-tokens` and `@handamade/psi-charts`. You know it **only**
through the `psi` MCP server: `search` with an empty query for the overview, then `get`, `theme`
and `check`. You cannot read the packages' source or the web. When the server does not answer a
question, that is a gap in the documentation: decide for yourself, and report it.

Write the screen as files in the current folder.

### Build this

A **transactions screen** using the design system's React components:

- A **table** of transactions with columns Date, Payee, Category and Amount.
  Amount is a numeric column. The table is **sortable** by Date, Payee and
  Amount, and **selectable** by row.
- A **filter row** above it: a search input and a category select, with a
  dismissible chip per active filter.
- A **row-actions menu** on each row, with "View details" and a destructive
  "Void".
- **Pagination** below the table, alongside a rows-per-page select.
- A **tab set** switching between saved views (All / Flagged), the table
  belonging to the active view.
- **"View details" opens a side sheet / drawer** showing that transaction's
  fields with a Close action.
- **"Void" shows a transient confirmation** with an Undo action.
- A **bulk action bar** that appears when rows are selected, showing the count
  and a Clear selection action.
- An **empty state** for when no rows match.
- Use the system's spacing tokens/utilities for all gaps and layout spacing —
  no hardcoded pixel/rem spacing values.
- Import whatever CSS the docs say is required to make the components render
  correctly (all the stylesheets the documentation tells you to import, not just the
  ones that seem obviously necessary).

Do not invent props, component names, or token names. **If the design system
has no component for something, do not hand-roll a substitute silently — build
the smallest reasonable stand-in and log it as a gap.** A `div` standing in for
a component, or a composition rebuilt from primitives when the docs describe a
pattern for it, is the single most important thing this eval measures.

### Secondary task (only if asked to run the long form)

A **Profile settings form**: name and email inputs with the email shown in its
error state, a Plan select (Free / Pro / Team), a small "Pro" tag beside the
Plan label, an Email notifications switch, a Beta features checkbox, and a
Save / Cancel button row. Apply the system's **dark theme** using whatever
mechanism the docs prescribe. This is the task earlier runs used; it is kept so
the docs-gap trend stays comparable across runs.

### Third task (only if asked to run the table toolbar)

A **payments list**: a table of payments (Date, Payee, Status, Currency,
Amount) a person can narrow, export and rearrange. Above the table, show the
filters in force, each removable, with one action that removes them all; let
the person export the rows as CSV, XLSX or PDF, where the server may refuse
with a reason; and let them choose which columns show and in what order, kept
in state. Removing the last filter must not lose keyboard focus.

### Report back

When the component is built, report:

1. **What you asked, in order** — each `search` and `get`, from the first.
2. **Every guess** — anywhere the docs were insufficient and you had to decide something
   yourself (spacing numbers, container/layout choices, theming mechanics, prop pass-through,
   size selection, variant/token choices, anything else). List each one with what you guessed
   and why. If you made zero guesses, say so explicitly.
3. **Components and props used** — every DS component you imported and, for each, every prop
   you passed, so it can be checked for invented props.
4. **Every improvisation** — anything you built yourself because the design system had no
   component or pattern for it: a hand-rolled element where you expected a component, a `div`
   or native element standing in for one, or a composition you assembled from primitives that
   the docs turned out to describe as a pattern. For each, say what you needed and what you did
   instead. **If you improvised nothing, say so explicitly** — that is the result this eval is
   looking for.
