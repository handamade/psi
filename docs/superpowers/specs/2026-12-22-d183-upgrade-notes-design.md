# Upgrade notes: changes an app can notice (D183)

Date: 2026-12-22. Status: **Implemented** on branch
`claude/d183-upgrade-notes-14956f`. Release: 0.46.0.

D150 puts a `Changed in x.y.0` note on breaking changes. A new wrapper element, a
moved focus target, a changed accessible name or a row 3px shorter is usually
judged not breaking, and is then listed nowhere. An app whose tests read Psi's
DOM learns of it by running them. This decision lists those changes, release by
release, and lets an agent ask for them.

D183 was checked free on `origin/main`, every remote branch and the open pull
requests at spec time.

## What was there

Read at `dd9c2ac9`, 0.45.0 published.

- Ten changesets are pending for 0.46.0. Some name what an upgrade changes, in the
  middle of a paragraph or under a heading of their own; others leave it out.
- Two past cases, found by a consumer app's tests: D153 put a `span` around
  `Tag`'s children, and D158 stopped a nested `cancel` from reaching the outer
  `Dialog`'s `onClose`. Neither is in a changelog as such.
- The MCP serves the docs of one release. Nothing in it knows an earlier one.
- The changelogs are not in the npm tarballs (`files` leaves them out), so an
  agent with only `node_modules` cannot read them.

## Decisions

### D183: every changeset ends in upgrade notes; the changelogs carry them and the MCP serves them by version

#### 1. The section

A changeset's text ends with one of these:

```markdown
**Upgrade notes:**

- `Tag`: the label has an `id` only when the tag has a dismiss button.
```

```markdown
**Upgrade notes:** none
```

- **What goes in:** what an app can notice after upgrading with none of its own
  code changed. DOM structure and attributes; where focus goes; names and
  announcements; sizes, spacing and looks; behaviour; a type error.
- **Breaking changes go in too**, so the list is whole on its own. D150's note on
  the docs page stays as it is.
- **What stays out:** anything an app gets only by using something new, and a
  change to Psi's docs, tests or tools.
- One line per change, starting with the component's name. When in doubt, list
  it: a line costs a reader seconds, a missing one costs a test run.
- It is last, so it needs no closing mark.

A bold line, not a heading: the changelog nests a changeset inside a list item,
where the existing `**Breaking:**` paragraphs already sit.

#### 2. The check

`check-docs-drift` fails when a pending changeset that bumps a package has no
section, or one with nothing under it. The message names the file and shows what
to write. It is in that gate, not a sixth one, because a gate of its own gets
left out of plans (D76), and because the drift gate already runs in CI and in
the local list.

- A changeset with no bump is skipped: it reaches no changelog.
- **One file is excused by name**, `d176-messages.md`: its pull request was open
  when this merged. `pnpm release:status` warns about it until it has its section,
  so that whoever cuts the release sees it. The name comes off the list with the
  0.46.0 release.
- `.changeset/README.md` holds the template, where a contributor adding a
  changeset looks.

#### 3. The changelogs

Nothing to build: Changesets copies the text into the changelog of every package
the changeset names.

The eleven changesets pending when this merged got their sections here, from
their specs, the source diff since 0.45.0 and a comparison of 302 rendered
stories. The comparison found a change that no changeset named: since D174 a
control without a `size` reads `--psi-<component>-default-*`, so a sized token
set below `:root` no longer reaches it.

#### 4. The MCP

`get` takes a new kind of id:

| Id | Returns |
| --- | --- |
| `upgrade:0.45.0` | the notes of every release after 0.45.0 |
| `upgrade:0.45.0..0.47.0` | the same, up to and including 0.47.0 |
| `upgrade:all` | every release that has notes; also the bare `upgrade` |

- The version is the one the app has now, because that is what an agent can read
  from `package.json`.
- The index bakes the notes from the four changelogs at build time. A note in
  several changelogs is served once.
- A release from before the notes says so and links the changelog. It is never
  shown as "nothing changed".
- A server older than the version asked about says which release it describes,
  and names the hosted server.
- **The empty-query overview gets no row for it.** It is held to 6,000
  characters, every row shortens the pattern summaries, and more components are
  coming in this release. The `get` tool's description names the id, and an
  agent has that before its first call. A search for "upgrade" finds it.
- The block `init` writes into `AGENTS.md` names the version it was made for, so
  it gains the exact id to ask for after the next upgrade.

## Defaults taken

1. Free text after the component's name, with no category labels. Labels would be
   one more thing to get wrong, and nothing filters on them.
2. No notes written back for 0.45.0 and earlier. They would be guesses from old
   diffs, and a page that says "not recorded" is honest.
3. The parser lives in `tools/lib/upgrade-notes.mjs`, and the MCP's build script
   uses it, so the check and the MCP cannot disagree on what a section is.
4. The website's changelog page is unchanged. It is written for people reading
   about features (D150).

## Not in this decision

- A tool that finds these changes by itself, by rendering the last release and
  the current one and comparing the markup. That is how the notes for the pending
  changesets were checked, by hand.
