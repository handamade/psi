# MCP lookup and checks (D205)

Date: 2026-12-24. Status: **Implemented** on branch `claude/d205-mcp-a539fe`.

Fifteen small requests about the MCP server: `check` must be safe on any input and say more, and `search` and `get` must
find what is there. The owner approved the scope. D205 was checked free on `main` and every remote branch at spec time.

## What was there

Each claim was run again on `main` at `f6fb6de1`.

| Input to `check` | Before |
| --- | --- |
| 20,000 characters of one-letter attributes | 574 KB of findings, 1.7 s |
| 1,300 `Field`s inside each other | 1.2 s |
| `<A.b.b…/>`, about 9,900 levels | "Maximum call stack size exceeded" |
| 3,900 fragments inside each other in a slot | the same |
| Two sibling elements, the last with a `;` | a parse error |
| An element, `let y = ;`, an element | "No problems found." |
| `<TabList data-test="t">` | nothing said; the attribute is dropped |
| `<IconTrash aria-label="Delete" />` | nothing said; the label is never read |
| `import { Stat } from "@handamade/psi-react"` | "did you mean `Stack`?" |
| `kind: "number"` in a chart's `data` | nothing said; `Stat` draws no figure |

And in lookup: `get guide:*` failed though the overview shows that id. `search` did not find `psi-sr-only`, or a guide
for "compact". "payment icon" listed icons from A to Z. No component page said that `onClick` works. The JSX parser
loaded on every cold start. Each refused `subscriptions/listen` printed a stack trace.

**One claim was partly wrong.** `Menu` does pass `data-*` to its element: its code spreads what it does not name, though
its type lists nothing. So "no attribute set in the manifest" does not mean "dropped", and a rule built on it would raise
false alarms.

## Decisions

### D205: `check` is safe, says more, and stays silent when unsure

#### 1. Safe on any input

- **At most 50 findings are listed,** in source order. The head gives the full count, and a last line says how many were
  left out. At most 20 entries each under "Not checked" and "Skipped", with "and N more". A name from the code is cut at
  60 characters.
- **The nearest name is looked up only for the problems that are listed,** so 50 times at most, and names whose length
  alone rules them out are not measured. No cache is needed on top.
- **A check stops after 3 seconds** and says so. Babel's parser takes twice as long for each further level of
  `<T>({x=<T>({x=…`, so 163 characters took 3 seconds and 210 would take hours; no limit on the length helps. Node's
  `vm` timeout ends it from outside, in the same call, so `checkMarkdown` stays a plain function.
- **No walk is recursive.** Code nested deeper than the parser can read gets a finding that says so.
- **Sibling elements that end in `;` are read.** The wrapped code is accepted only if what stands between the elements
  is not code: nothing but spaces, semicolons and comments when it ends in `;`, and no text with a `;` at the end of a
  line when it ends in `>`. Otherwise the first syntax error is reported. This also closes the hidden error in the table.

#### 2. What it now finds

- **A dropped `aria-*` or `data-*`** (`unknown-prop`), only on a component whose source passes nothing on.
- **An icon with `aria-label` or `aria-labelledby` and no `aria-hidden`** (`accessible-name`). Any `aria-hidden` that is
  computed, and any spread, is left alone.
- **A name from the other package** (`unknown-export`): "`Stat` is not exported by @handamade/psi-react: import it from
  @handamade/psi-charts." The element is then checked as that component, so one call shows everything. A misspelt name
  is looked for in both packages.
- **A chart's `data`**: a value outside a column's allowed ones (`invalid-value`), a missing `key`, `kind`, `columns` or
  `rows` (`missing-required`), and a field that does not exist (`unknown-field`, a new rule).

**Which `data` it can read:** an object written in the attribute, or a `const` in the same file when nothing else in the
file has that name and every other use of it only reads it: in an attribute, or inside another such `const`. After
`fill(data)`, `data.rows` or `const d = data; d.rows = []` it is skipped, because the file may have changed it. `as` and `satisfies` are seen through, except `as any` and `as unknown`. An unknown field is reported only where TypeScript would refuse
it too: in the attribute, or on a `const` typed as Psi's `TypedTable`, not as the app's own type of that name. A plain `const` may carry a field for the app's own use.
Anything else is listed as skipped. Extra keys in a row are not reported.

**A component's name that the file binds again,** as a parameter or a variable, may be the app's own, so its elements are
not checked. The report says so.

#### 3. Facts from the build, not lists by hand

- **`forwardsRest`**, new in both manifests: whether a component passes on attributes it does not name. It is read from
  the source: `true` when the rest of the props is spread, `false` when it is not collected or only read by name, `null`
  when the code does something else with it. Only `Tooltip` is `null`: it passes on `aria-*` and nothing else, so neither
  `check` nor its page makes a claim. The build fails when a component's type promises attributes that its code drops.
- **The data's fields and values** come from the charts manifest's `types`, and the charts' names in `getting-started`
  and in the `AGENTS.md` that `init` writes come from its components.
- An older index, without `packages`, `types` or `forwardsRest`, still works and says less.

### D205: lookup finds what is there

- **`get` takes the overview's ids.** `guide:*`, `tokens:*`, `component:*`, and the same for every other kind, return the
  list of that kind's ids with one line each.
- **Utility classes are a kind of their own,** `utility:psi-sr-only`, one entry for each family, with a new one-line
  description in `guidance.json`. A class name finds its family, with or without the dot, and so do words such as
  "visually hidden".
- **"compact" finds both density guides,** whose descriptions now say it.
- **"icon" only counts beside another word that matches.** "payment icon" no longer lists every icon; "trash icon" and
  "icon button" answer as before.
- **Every component page says what happens to an attribute it does not list,** under its props table: it reaches the
  element, with a few examples, or it is dropped. The site and the MCP show the same line.

### D205: a lighter, quieter server

- **The JSX parser loads when `check` first runs.** `loadIndex` is also exported from `@handamade/psi-mcp/http`, and the
  hosted function imports only that. The main entry still exports `checkMarkdown` as a plain function, so it still loads
  the parser.
- **The refusal of `subscriptions/listen` is not logged.** It is by design (D151). Every other error still is.
- `suggest` offers ids of the kind that was asked for first.
- `theme` says "WCAG AA" only for an error that is about contrast. Names are at most 59 characters, so that `<name>-dark`
  keeps to the 64 that Psi's other tools allow.
- A guide whose `order` is not a number fails the build. A line break inside a table cell of a docs page becomes a space.
- `pnpm lint` type-checks `packages/docs`. Its first run found that the explore page drew three `StatusTag` examples with
  no status; they now have one. The site's gate imports the page list instead of cutting it out of a file.

## Defaults taken

| Question | Default |
| --- | --- |
| How long may one check take? | 3 seconds. Code of 20,000 characters takes well under one |
| How many findings? | 50, about 8 KB. Fix those and check again |
| New rule names? | One, `unknown-field`. The rest fit rules that exist |
| Does the overview get a row for utilities? | No, it is full. Its `topic:utilities` row now says "Utility classes" |
| Is a series or an `x` that names no column reported? | No, not asked for. A follow-up |
| May the nearest name come from the other package? | Yes, when it is closer than any of its own |
| Should `checkMarkdown` become async, so the main entry is light too? | No, that would break its callers |

## Out of scope

New components, other docs, imports followed by sibling elements with no wrapper, and data built by a function.

## Verification

- Unit tests for every row of the table above, the safe cases beside each finding, and an older index.
- Every docs example and preset passes `check` with no finding.
- The built server over stdio with the inputs above.
