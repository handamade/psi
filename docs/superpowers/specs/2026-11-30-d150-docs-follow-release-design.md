# The site and the hosted MCP describe the latest release, release notes link to what changed, and a breaking change is noted on its own page (D150)

Date: 2026-11-30. Status: **Designed**, on branch `d150-docs-follow-release`.

Provenance: the generation eval run of 2026-11-29 scored hard fails that
trace to the docs, not to the package. Its agent installed 0.39.0 from npm
and read psi.kurkin.de's MCP. That MCP described `main`: the Focus guide
(`guide:focus`) and `onFocusReturn` from D147, which no published version
has.

- **Why it happens.** Vercel builds `pnpm build:web` from `main` on every
  push. The hosted MCP's index (`packages/mcp/scripts/build-index.ts`) is
  built from the workspace in that same build, so it describes `main` too.
- **Why it now lasts.** Before D148 a release followed almost every merge,
  so `main` and npm differed for hours. Under D148 a changeset waits on
  `main` until its milestone is complete, which is about a week by design.
  For all of that week, the site and the MCP describe API nobody can
  install.

A reader on an older version has the same problem one step removed. The
private consumer that tests Psi pins 0.37.0, while npm is at 0.39.0. Psi is
pre-1.0 and has almost no outside readers yet, so D150 does not add
per-item "since" version markers. It does two light things instead: each
release's notes link to the pages that changed, and a breaking change says
so on its own page.

D150 was free on 2026-11-30: there is no `### D150` on `origin/main`, no
open PR, and no branch or changeset names it. **Check the number again
when the PR opens.**

## Decisions

### D150: Vercel deploys production only when no changeset with a bump is pending; release notes take a list of links to the pages they changed; a breaking change carries a "Changed in x.y.0" note on the page that documents it

**1. Production deploys wait for the release.**

- `vercel.json` gains `"ignoreCommand": "node tools/vercel-ignore.mjs"`.
  Vercel runs the command after cloning, before installing. Exit code 0
  skips the build; exit code 1 builds.
- The script builds whenever `VERCEL_ENV` is not `"production"`. Preview
  deployments of every branch keep building as today, so a PR still gets a
  preview of its docs.
- On production, it reads `.changeset/` and skips the build when any
  pending changeset has a bump (`patch`, `minor` or `major`). A changeset
  with no bump changes no version, so it does not hold a deploy.
- **The effect.** While a milestone is in progress, a merge to `main`
  builds a preview but leaves production alone. The release PR consumes
  every changeset (`changeset version` deletes them). So its merge is the
  first `main` commit with nothing pending, and production builds from it.
  The site and the MCP then describe exactly what `pnpm release` publishes.
- **The publish lag.** `pnpm release` runs by hand after the release PR
  merges. For those minutes, the site describes a version npm does not
  have yet. That is a short, one-way window, and it is accepted.
- **Work with no changeset waits too.** A docs or site fix merged during a
  milestone reaches production with the next release. A fix that cannot
  wait is a fast-lane release (D148), which consumes the pending changesets
  the same way.
- **Fail open.** If the script throws, Node exits 1 and Vercel builds.
  That is the behaviour before D150, so a broken gate deploys `main` and
  never blocks the site.
- **Nothing to roll back today.** Production last deployed a `main` that
  includes D147 and D149. The next release, 0.40.0, publishes both. Under
  the gate, production next updates when the 0.40.0 release PR merges, and
  from then on it matches npm. D150 does not promote an older deployment.

The decision is a pure function, following D144's and D148's pattern.

- `tools/lib/deploy-gate.mjs` exports
  `shouldBuild({ vercelEnv, changesets })`, where `changesets` is a list of
  `{ file, text }`. It returns `{ build, reason }`, with `build` a boolean
  and `reason` a sentence for the build log.
- It reuses `isChangesetFile` and `changesetBump` from
  `tools/lib/release-status.mjs` (D148), so "pending" and "has a bump" mean
  exactly what `pnpm release:status` means by them.
- `tools/vercel-ignore.mjs` is the thin script around it. It reads
  `process.env.VERCEL_ENV` and the files in `.changeset/`. It prints the
  reason, then calls `process.exit(build ? 1 : 0)`. It needs no git
  history, so Vercel's shallow clone is enough. It imports nothing outside
  `tools/lib`, because it runs before `pnpm install`.

The reasons it prints:

| Case | `build` | `reason` |
| --- | --- | --- |
| `VERCEL_ENV` is not `"production"` | `true` | `deploy-gate: <env> deployment; always built` (`<env>` is the value, or `unset`) |
| production, nothing pending with a bump | `true` | `deploy-gate: no pending changeset; production follows this release` |
| production, one or more pending with a bump | `false` | `deploy-gate: <n> pending changeset(s) (<files>); production waits for the release` |

**2. Release notes link to the pages they changed.**

- `UpdateEntry`'s optional `link: { label, href }` becomes
  `links?: { label: string; href: string }[]`. The four entries that use
  `link` today move to a one-item `links`.
- `apps/site/src/pages/docs/changelog.astro` renders the links as one
  paragraph after the body, separated by " · ". `changelogMd` renders one
  `[label](href)` per link on one line, joined the same way, with the same
  same-origin rewrite to `https://psi.kurkin.de` as today.
- **Every release entry links to the docs pages it changed**: each
  component whose props or behaviour changed, and each guide that was added
  or rewritten. Labels are the page's name, such as `Dialog` or
  `Focus guide`. A release that changed no docs page has no links.
- The site gate already checks that no internal link on a docs page is
  broken (`apps/site/site-gate/docs.spec.ts`). `/docs/changelog/` joins its
  list of pages, so a release link to a missing page fails `test:site`.
- CLAUDE.md's release step, which already says to add the `updates.ts`
  entry, adds: "with `links` to every docs page the release changed".

**3. A breaking change is noted on its own page.**

- **What counts as breaking:** code that compiled, or behaved as
  documented, on the previous release fails to compile or behaves
  differently on this one. A changeset already says so in words when this
  is true. A new prop, component or guide is not breaking. The release
  notes cover those.
- **Where the note goes.** A component page is generated from its source
  JSDoc. The MCP's `get` and the docs pages' markdown both serve that same
  text. So the note goes in the JSDoc of the prop or component that
  changed, and it reaches the site and the MCP with no new mechanism. A
  guide gets the same sentence in its `.mdx`.
- **The form** is one sentence that starts with the version, then what
  changed and what to do:
  `Changed in 0.40.0: also reports "form" and "external". An exhaustive switch on the reason needs the two new cases.`
- **The note stays** until 1.0, when the docs are rewritten for an
  outside audience. Nothing removes it automatically.
- **The first note is Dialog's `onClose`**, whose reason type D149 widened.
  D150 adds the sentence above to that JSDoc. It is the only breaking
  change pending for 0.40.0. D147's `onFocusReturn` is a new prop, so it
  gets none.
- No earlier release is backfilled. Older breaking changes, such as
  `Select` dropping `multiple` in 0.34.0, stay described in their release
  notes only.
- CLAUDE.md's "Every user-visible change carries a changeset" line adds:
  "a breaking one also carries a `Changed in x.y.0` note on the page that
  documents it (D150)".

## What changes

| File | Change |
| --- | --- |
| `tools/lib/deploy-gate.mjs` | New. `shouldBuild({ vercelEnv, changesets })` → `{ build, reason }` |
| `tools/lib/deploy-gate.test.mjs` | New. See Testing |
| `tools/vercel-ignore.mjs` | New. Reads `VERCEL_ENV` and `.changeset/`, prints the reason, exits 1 to build or 0 to skip |
| `vercel.json` | `"ignoreCommand": "node tools/vercel-ignore.mjs"` |
| `apps/site/src/content/updates.ts` | `link` → `links`; the four existing `link` entries migrated |
| `apps/site/src/lib/changelog.ts` | renders `links` |
| `apps/site/src/pages/docs/changelog.astro` | renders `links` |
| `apps/site/src/__tests__/changelog.test.ts` | the `link` case becomes `links`, with two links |
| `apps/site/site-gate/docs.spec.ts` | `/docs/changelog/` joins the internal-link check's pages |
| `packages/react/src/Dialog/Dialog.tsx` | the `Changed in 0.40.0` sentence on `onClose`'s JSDoc |
| `CLAUDE.md` | the deploy gate under "Branches and releases"; `links` in the release step; the breaking-change note beside the changeset rule; the decision range becomes D1–D150 |
| `.changeset/d150-onclose-note.md` | `"@handamade/psi-react": patch`. The JSDoc ships in the manifest, so it is user-visible |

## Testing

`tools/lib/deploy-gate.test.mjs`:

- `vercelEnv` `"preview"`, `"development"` and `undefined` build, even with
  a pending minor changeset.
- Production with an empty list builds.
- Production with only `README.md` and `config.json` in the folder builds.
  `config.json` is not markdown and `README.md` is excluded by
  `isChangesetFile`.
- Production with one pending `patch` changeset skips, and the reason names
  the file.
- Production with a changeset whose front matter has no bump builds.
- Production with two pending changesets skips, and the reason gives the
  count and both files.

`changelog.test.ts`: an entry with two links renders both, on one line, in
order, with the same-origin link rewritten.

`test:site` covers the changelog's links through the existing
internal-link test.

The Vercel side cannot be tested locally. **Verify it on the PR itself:**
its preview deployment must build (the PR is a preview, so the gate passes
it). After the merge, the production deployment for that commit must show
as skipped (canceled by the ignored build step), because three changesets
are pending on `main`. Record both in the PR.

## Not in scope

- **Per-item "since" markers** on components, props and guides, and a
  `check` that takes the consumer's installed version. They are worth it
  once Psi has readers on many versions. Before 1.0 that reader is one
  private consumer, and the release notes plus the breaking-change note
  cover it.
- **Versioned docs**, such as `/0.39/` paths or one MCP per version.
- **A check that a breaking changeset has its page note.** "Breaking" is a
  judgment written in prose, and a check would have to parse it. Revisit
  if a note is ever missed.
- **Promoting or rolling back the current production deployment.** See
  part 1.

## Follow-ups

- If a docs-only fix ever needs production during a milestone and a
  fast-lane release is too much, a manual escape is possible: deploy a
  release tag's commit to production with the Vercel CLI. D150 does not
  build this, because nothing has needed it yet.
