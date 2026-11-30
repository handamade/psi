# D150: the site follows the latest release — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Production deploys of psi.kurkin.de, and the hosted MCP served from them, wait until no changeset with a bump is pending. Release notes take a list of links to the pages they changed. Dialog's `onClose` gets the first "Changed in 0.40.0" note.

**Architecture:**
- A pure function, `shouldBuild`, in `tools/lib/deploy-gate.mjs` decides whether Vercel builds. A thin script, `tools/vercel-ignore.mjs`, wired as `vercel.json`'s `ignoreCommand`, turns that decision into an exit code.
- The changelog's `link` field becomes `links`, rendered on the HTML page and in its markdown twin.
- Everything else is prose: a JSDoc sentence, a changeset, and CLAUDE.md lines.

**Tech Stack:** Node 24 ESM scripts, Vitest (the `tools` workspace project), Astro (`apps/site`), Playwright (`test:site`), Vercel.

**Spec:** `docs/superpowers/specs/2026-11-30-d150-docs-follow-release-design.md`. Read its Decisions section before starting.

## Global Constraints

- **Node 24.** Run `node -v` before the first pnpm command. If it prints v20, run `nvm use`.
- **Vercel's exit codes:** `ignoreCommand` exit code `0` **skips** the build, and exit code `1` **builds**.
- **The script runs before `pnpm install`.** `tools/vercel-ignore.mjs` and `tools/lib/deploy-gate.mjs` import only `node:*` modules and `./release-status.mjs`, which has no imports.
- **Fail open.** The script must not catch its own errors. An uncaught throw exits 1, so Vercel builds.
- **"Pending with a bump"** means `isChangesetFile(file) && changesetBump(text) !== null`, both from `tools/lib/release-status.mjs`. Do not reimplement either.
- **The reason strings, verbatim:**
  - `deploy-gate: <env> deployment; always built`, where `<env>` is the value, or `unset` when it is empty or undefined;
  - `deploy-gate: no pending changeset; production follows this release`;
  - `deploy-gate: <n> pending changeset(s) (<files>); production waits for the release`. Here `changeset(s)` is written `changeset` when n is 1 and `changesets` otherwise, and `<files>` is the sorted file names joined with `, `.
- **The note sentence, verbatim:** `Changed in 0.40.0: also reports "form" and "external". An exhaustive switch on the reason needs the two new cases.`
- **Link separator:** links render joined by ` · `: a space, U+00B7, a space.
- **Never run `pnpm vr` locally, and never commit `*-darwin.png`.** No task changes a story's render.
- **Privacy:** nothing in the repo names the private register, a request id, or a consumer.
- **Commits** end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`, run from the repo root.

---

### Task 1: The deploy gate

**Files:**
- Create: `tools/lib/deploy-gate.mjs`
- Create: `tools/lib/deploy-gate.test.mjs`
- Create: `tools/vercel-ignore.mjs`
- Modify: `vercel.json`

**Interfaces:**
- Consumes: `isChangesetFile(name: string): boolean` and `changesetBump(text: string): "patch" | "minor" | "major" | null`, from `tools/lib/release-status.mjs` (D148, already on `main`).
- Produces: `shouldBuild({ vercelEnv?: string, changesets: { file: string, text: string }[] }): { build: boolean, reason: string }`.

- [ ] **Step 1: Write the failing test**

Create `tools/lib/deploy-gate.test.mjs`:

```js
import { describe, expect, it } from "vitest";
import { shouldBuild } from "./deploy-gate.mjs";

const minor = '---\n"@handamade/psi-react": minor\n---\n\nText.\n';
const patch = '---\n"@handamade/psi-react": patch\n---\n\nText.\n';
const none = "---\n---\n\nNo version change.\n";
const readme = "# Changesets\n";

describe("shouldBuild", () => {
  it("always builds a deployment that is not production, even with a pending minor", () => {
    const changesets = [{ file: "d1.md", text: minor }];
    expect(shouldBuild({ vercelEnv: "preview", changesets })).toEqual({
      build: true,
      reason: "deploy-gate: preview deployment; always built",
    });
    expect(shouldBuild({ vercelEnv: "development", changesets }).build).toBe(true);
    expect(shouldBuild({ vercelEnv: undefined, changesets })).toEqual({
      build: true,
      reason: "deploy-gate: unset deployment; always built",
    });
    expect(shouldBuild({ vercelEnv: "", changesets }).reason).toBe("deploy-gate: unset deployment; always built");
  });

  it("builds production when nothing is pending", () => {
    expect(shouldBuild({ vercelEnv: "production", changesets: [] })).toEqual({
      build: true,
      reason: "deploy-gate: no pending changeset; production follows this release",
    });
  });

  it("builds production when the folder holds only the README and config.json", () => {
    const changesets = [
      { file: "README.md", text: readme },
      { file: "config.json", text: "{}" },
    ];
    expect(shouldBuild({ vercelEnv: "production", changesets }).build).toBe(true);
  });

  it("skips production while one changeset with a bump is pending, and names it", () => {
    expect(shouldBuild({ vercelEnv: "production", changesets: [{ file: "fix-a.md", text: patch }] })).toEqual({
      build: false,
      reason: "deploy-gate: 1 pending changeset (fix-a.md); production waits for the release",
    });
  });

  it("builds production when the only changeset asks for no bump", () => {
    expect(shouldBuild({ vercelEnv: "production", changesets: [{ file: "docs-only.md", text: none }] }).build).toBe(true);
  });

  it("counts and lists every pending changeset, sorted", () => {
    const changesets = [
      { file: "zeta.md", text: minor },
      { file: "README.md", text: readme },
      { file: "alpha.md", text: patch },
      { file: "docs-only.md", text: none },
    ];
    expect(shouldBuild({ vercelEnv: "production", changesets })).toEqual({
      build: false,
      reason: "deploy-gate: 2 pending changesets (alpha.md, zeta.md); production waits for the release",
    });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm vitest run tools/lib/deploy-gate.test.mjs`
Expected: FAIL, because `./deploy-gate.mjs` cannot be resolved.

- [ ] **Step 3: Write the implementation**

Create `tools/lib/deploy-gate.mjs`:

```js
// D150: whether Vercel builds a deployment. Production waits until no
// changeset with a bump is pending, so psi.kurkin.de and the hosted MCP
// describe the latest npm release, never `main` partway through a milestone.
// Every other deployment (previews) always builds. Kept pure so it tests
// without a file system; tools/vercel-ignore.mjs feeds it real data.
//
// Vercel runs the ignore step before `pnpm install`, so this file and
// release-status.mjs must import nothing outside node:*.
import { changesetBump, isChangesetFile } from "./release-status.mjs";

/**
 * @param {{ vercelEnv?: string, changesets: { file: string, text: string }[] }} input
 * @returns {{ build: boolean, reason: string }}
 */
export function shouldBuild({ vercelEnv, changesets }) {
  if (vercelEnv !== "production") {
    return { build: true, reason: `deploy-gate: ${vercelEnv || "unset"} deployment; always built` };
  }
  const pending = changesets
    .filter((c) => isChangesetFile(c.file) && changesetBump(c.text) !== null)
    .map((c) => c.file)
    .sort();
  if (pending.length === 0) {
    return { build: true, reason: "deploy-gate: no pending changeset; production follows this release" };
  }
  const noun = pending.length === 1 ? "changeset" : "changesets";
  return {
    build: false,
    reason: `deploy-gate: ${pending.length} pending ${noun} (${pending.join(", ")}); production waits for the release`,
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm vitest run tools/lib/deploy-gate.test.mjs`
Expected: PASS, 6 tests.

- [ ] **Step 5: Write the script and wire it into Vercel**

Create `tools/vercel-ignore.mjs`:

```js
// D150: Vercel's ignoreCommand (vercel.json). Exit 1 builds, exit 0 skips.
// The decision lives in tools/lib/deploy-gate.mjs. It reads only the files in
// .changeset/, so Vercel's shallow clone is enough. It runs before
// `pnpm install`, so it imports nothing outside node:* and tools/lib.
//
// No try/catch on purpose: if this script throws, Node exits 1 and Vercel
// builds. That is the behaviour before D150, so a broken gate never blocks
// the site.
import { readdirSync, readFileSync } from "node:fs";
import { shouldBuild } from "./lib/deploy-gate.mjs";

const changesets = readdirSync(".changeset")
  .filter((file) => file.endsWith(".md"))
  .map((file) => ({ file, text: readFileSync(`.changeset/${file}`, "utf8") }));

const { build, reason } = shouldBuild({ vercelEnv: process.env.VERCEL_ENV, changesets });
console.log(reason);
process.exit(build ? 1 : 0);
```

In `vercel.json`, add `ignoreCommand` after `installCommand`:

```json
  "installCommand": "pnpm install --frozen-lockfile",
  "ignoreCommand": "node tools/vercel-ignore.mjs",
```

- [ ] **Step 6: Smoke-test the script against the real folder**

On this branch, `main`'s three pending changesets are in `.changeset/` (`d147-focus-contract.md`, `d149-dialog-close.md`, `navitem-label-menu-popover-guard.md`).

Run: `VERCEL_ENV=production node tools/vercel-ignore.mjs; echo "exit $?"`
Expected: `deploy-gate: 3 pending changesets (d147-focus-contract.md, d149-dialog-close.md, navitem-label-menu-popover-guard.md); production waits for the release`, then `exit 0`.

Run: `VERCEL_ENV=preview node tools/vercel-ignore.mjs; echo "exit $?"`
Expected: `deploy-gate: preview deployment; always built`, then `exit 1`.

If another changeset has merged to `main` since this plan was written, the count and list grow by it. That is correct.

- [ ] **Step 7: Commit**

```bash
git add tools/lib/deploy-gate.mjs tools/lib/deploy-gate.test.mjs tools/vercel-ignore.mjs vercel.json
git commit -m "feat(deploy): production waits until no changeset with a bump is pending (D150)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Release notes take a list of links

**Files:**
- Modify: `apps/site/src/content/updates.ts`: the `UpdateEntry` interface, and the four entries that use `link`, at about lines 220, 239, 264 and 289
- Modify: `apps/site/src/lib/changelog.ts`
- Modify: `apps/site/src/pages/docs/changelog.astro`
- Modify: `apps/site/src/__tests__/changelog.test.ts`
- Modify: `apps/site/site-gate/docs.spec.ts`: the `pages` list in the internal-link test

**Interfaces:**
- Produces: `UpdateEntry.links?: { label: string; href: string }[]`, which replaces `link?: { label: string; href: string }`. Nothing else reads `UpdateEntry`.
- Note: `apps/site/src/home/HowItsBuilt.astro` has its own, unrelated `link` field on a local array. Do not touch it.

- [ ] **Step 1: Write the failing test**

In `apps/site/src/__tests__/changelog.test.ts`, replace the whole first `describe("changelogMd", …)` block with:

```ts
describe("changelogMd", () => {
  it("one heading per entry, newest first, with date and body", () => {
    const md = changelogMd([
      { date: "2026-11-17", tag: "release", title: "0.34.0 — a Combobox", body: "Body one." },
      { date: "2026-11-16", tag: "release", title: "0.33.0 — a pager", body: "Body two." },
    ]);
    expect(md.startsWith("# Changelog\n")).toBe(true);
    expect(md.indexOf("## 0.34.0 — a Combobox")).toBeLessThan(md.indexOf("## 0.33.0 — a pager"));
    expect(md).toContain("2026-11-17");
  });

  it("puts an entry's links on one line, in order, with same-origin paths made absolute (D150)", () => {
    const md = changelogMd([
      {
        date: "2026-11-30",
        tag: "release",
        title: "0.40.0 — x",
        body: "Body.",
        links: [
          { label: "Dialog", href: "/docs/components/dialog/" },
          { label: "npm", href: "https://www.npmjs.com/package/@handamade/psi-react" },
        ],
      },
    ]);
    expect(md).toContain(
      "Body.\n\n[Dialog](https://psi.kurkin.de/docs/components/dialog/) · [npm](https://www.npmjs.com/package/@handamade/psi-react)\n",
    );
  });

  it("adds no link line for an entry with an empty list", () => {
    const md = changelogMd([{ date: "2026-11-30", tag: "release", title: "0.40.0 — x", body: "Body.", links: [] }]);
    expect(md).toBe("# Changelog\n\nEvery Psi release, newest first.\n\n## 0.40.0 — x\n\n2026-11-30 · release\n\nBody.\n");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm vitest run apps/site/src/__tests__/changelog.test.ts`
Expected: FAIL. The links test finds no link line, because `changelogMd` reads only `link`. TypeScript type errors do not fail Vitest, so expect an assertion failure.

- [ ] **Step 3: Change the type and migrate the entries**

In `apps/site/src/content/updates.ts`, replace:

```ts
  /** Optional link — absolute URL or same-origin path (e.g. a Storybook docs page). */
  link?: { label: string; href: string };
```

with:

```ts
  /**
   * Optional links — absolute URLs or same-origin paths. A release entry links
   * to every docs page it changed: each component whose props or behaviour
   * changed, and each guide that was added or rewritten (D150).
   */
  links?: { label: string; href: string }[];
```

Then migrate the four existing entries:

```bash
sed -i '' 's|^    link: { label: "Browse the Storybook", href: "/storybook/" },$|    links: [{ label: "Browse the Storybook", href: "/storybook/" }],|' apps/site/src/content/updates.ts
grep -c '^    links: \[{ label: "Browse the Storybook", href: "/storybook/" }\],$' apps/site/src/content/updates.ts
grep -c '^    link:' apps/site/src/content/updates.ts
```

Expected: `4`, then `0`. (`sed -i ''` is the macOS form; on Linux use `sed -i`.)

- [ ] **Step 4: Render `links` in the markdown twin**

In `apps/site/src/lib/changelog.ts`, replace:

```ts
    if (e.link) {
      const href = e.link.href.startsWith("/") ? `${SITE}${e.link.href}` : e.link.href;
      parts.push("", `[${e.link.label}](${href})`);
    }
```

with:

```ts
    if (e.links && e.links.length > 0) {
      const absolute = (href: string) => (href.startsWith("/") ? `${SITE}${href}` : href);
      parts.push("", e.links.map((l) => `[${l.label}](${absolute(l.href)})`).join(" · "));
    }
```

- [ ] **Step 5: Render `links` on the page**

In `apps/site/src/pages/docs/changelog.astro`, replace:

```astro
      {u.link && <p><a href={u.link.href}>{u.link.label}</a></p>}
```

with:

```astro
      {u.links && u.links.length > 0 && (
        <p>
          {u.links.map((l, j) => (
            <Fragment>{j > 0 && " · "}<a href={l.href}>{l.label}</a></Fragment>
          ))}
        </p>
      )}
```

The `length > 0` check is deliberate. `u.links?.length && …` would render a literal `0` for an empty list.

- [ ] **Step 6: Run the unit test to verify it passes**

Run: `pnpm vitest run apps/site/src/__tests__/changelog.test.ts`
Expected: PASS. The three `changelogMd` tests and the `entryAnchor` test all pass.

- [ ] **Step 7: Put the changelog under the site gate's link check**

In `apps/site/site-gate/docs.spec.ts`, in the test `"no internal link on a docs page points at a missing page"`, add `"/docs/changelog/"` to the `pages` list:

```ts
  const pages = [
    "/",
    "/docs/",
    "/docs/changelog/",
    ...componentSlugs().map((s) => `/docs/components/${s}/`),
```

The changelog's current links all point at `/storybook/`, which `ASSEMBLED_PATHS` already excludes. So this passes today, and it fails as soon as a release links a page that does not exist.

- [ ] **Step 8: Type-check and run the site gate**

Run: `pnpm --dir apps/site build && pnpm test:site`
Expected: the build succeeds and `test:site` passes. `astro build` fails on a type error in the `.astro` file. If `link` is still referenced anywhere, `grep -rn "\.link\b" apps/site/src` finds it: only `HowItsBuilt.astro` should match, and it is unrelated.

- [ ] **Step 9: Commit**

```bash
git add apps/site/src/content/updates.ts apps/site/src/lib/changelog.ts apps/site/src/pages/docs/changelog.astro apps/site/src/__tests__/changelog.test.ts apps/site/site-gate/docs.spec.ts
git commit -m "feat(site): release notes take a list of links, checked by the site gate (D150)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The first breaking-change note, the changeset and CLAUDE.md

**Files:**
- Modify: `packages/react/src/Dialog/Dialog.tsx`: the JSDoc on `onClose`, at about lines 41–46
- Create: `.changeset/d150-onclose-note.md`
- Modify: `CLAUDE.md`: line 25 (the decision range), line 66 (the changeset rule), line 67 (the milestones paragraph) and line 71 (the release step)

**Interfaces:** none. This task is prose only.

- [ ] **Step 1: Add the note to `onClose`'s JSDoc**

In `packages/react/src/Dialog/Dialog.tsx`, replace:

```ts
   * Calling `form.submit()` fires no `submit` event, so a close it causes is
   * reported as `"external"`. */
  onClose: (reason: DialogCloseReason) => void;
```

with:

```ts
   * Calling `form.submit()` fires no `submit` event, so a close it causes is
   * reported as `"external"`.
   *
   * Changed in 0.40.0: also reports "form" and "external". An exhaustive switch on the reason needs the two new cases. */
  onClose: (reason: DialogCloseReason) => void;
```

- [ ] **Step 2: Check that the note reaches the manifest**

Run: `pnpm build && grep -c 'Changed in 0.40.0: also reports' packages/react/dist/manifest.json`
Expected: the build succeeds, and the count is at least `1`.

- [ ] **Step 3: Add the changeset**

Create `.changeset/d150-onclose-note.md`:

```md
---
"@handamade/psi-react": patch
---

Dialog's `onClose` documentation now says that 0.40.0 added the `"form"` and `"external"` reasons, and that an exhaustive `switch` on the reason needs both. The component docs page and the MCP's `get` show the same note.
```

- [ ] **Step 4: Update CLAUDE.md**

Make four edits.

Line 25: replace `(decision log **D1–D149** in the specs)` with `(decision log **D1–D150** in the specs)`.

Line 66: replace

```
- **Every user-visible change carries a changeset.** `packages/*` are versioned in lockstep at one number.
```

with

```
- **Every user-visible change carries a changeset.** `packages/*` are versioned in lockstep at one number. **A breaking one also carries a `Changed in x.y.0` note on the page that documents it (D150):** one sentence in the JSDoc of the prop or component that changed, or in the guide's `.mdx`, starting with the version, then what changed and what to do. Breaking means code that compiled, or behaved as documented, on the previous release fails to compile or behaves differently. A new prop, component or guide is not breaking. The JSDoc becomes the docs page and the MCP's `get`, so the note reaches both. Notes stay until 1.0.
```

Line 67: at the end of the milestones paragraph, after `…eleven minors in fifteen days, 0.29.0 to 0.39.0.`, append:

```
 **Production follows the release (D150):** `vercel.json`'s `ignoreCommand` (`tools/vercel-ignore.mjs`) skips every production build while a changeset with a bump is pending, so psi.kurkin.de and the hosted MCP describe the latest npm release, never `main` partway through a milestone. Previews always build. The release PR's merge is the first production build. A docs or site fix merged during a milestone waits for the release too; one that cannot wait is a fast-lane release.
```

Line 71: replace

```
add the new version's entry at the top of `apps/site/src/content/updates.ts`, in consumer language, with the milestone's theme as its title
```

with

```
add the new version's entry at the top of `apps/site/src/content/updates.ts`, in consumer language, with the milestone's theme as its title and `links` to every docs page the release changed (D150)
```

Then check that each edit landed exactly once:

```bash
grep -c 'D1–D150' CLAUDE.md
grep -c 'Changed in x.y.0' CLAUDE.md
grep -c 'Production follows the release (D150)' CLAUDE.md
grep -c 'links` to every docs page the release changed' CLAUDE.md
```

Expected: `1` four times.

- [ ] **Step 5: Run all five gates**

Run: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`
Expected: all five pass. If `check-docs-drift` fails, read its message: D150 changes no component or pattern count, so a failure means some prose states a stale fact. Fix the prose; do not loosen the check.

- [ ] **Step 6: Commit**

```bash
git add packages/react/src/Dialog/Dialog.tsx .changeset/d150-onclose-note.md CLAUDE.md
git commit -m "docs: Dialog onClose notes the 0.40.0 change; CLAUDE.md states the deploy gate and the breaking-change note (D150)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: The PR, and checking the gate on Vercel

**Files:** none changed. A fix this task finds goes back into Task 1, 2 or 3.

- [ ] **Step 1: Re-check the decision number**

Run: `git fetch origin && git grep -n "### D150" origin/main -- docs; gh pr list --state open --json number,title,headRefName`
Expected: no `### D150` on `origin/main`, and no open PR that claims D150. If either exists, stop and report: the number has collided.

- [ ] **Step 2: Push and open the PR**

```bash
git push -u origin d150-docs-follow-release
gh pr create --title "The site and hosted MCP follow the latest release; release notes link to what changed (D150)" --body "$(cat <<'EOF'
Spec: `docs/superpowers/specs/2026-11-30-d150-docs-follow-release-design.md`. Plan: `docs/superpowers/plans/2026-11-30-d150-docs-follow-release.md`.

- **Deploy gate.** `vercel.json`'s `ignoreCommand` (`tools/vercel-ignore.mjs`, logic in `tools/lib/deploy-gate.mjs`) skips production builds while a changeset with a bump is pending. Previews always build. If the script fails, the build goes ahead.
- **Release notes.** `UpdateEntry.link` becomes `links`, a list of links rendered on one line. `/docs/changelog/` joins the site gate's internal-link check.
- **Breaking-change note.** Dialog's `onClose` JSDoc says that 0.40.0 added `"form"` and `"external"`. CLAUDE.md states the rule.

**Vercel check:** this PR's preview must build, because a preview is always built. After the merge, the production deployment for the merge commit must show as skipped by the ignored build step, because changesets are pending on `main`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

- [ ] **Step 3: Arm auto-merge and read it back**

```bash
gh pr merge --auto --squash
gh pr view --json autoMergeRequest
```

Expected: `autoMergeRequest` is not null. If it is null, enable auto-merge through the GraphQL mutation:

```bash
gh api graphql -f query='mutation($id:ID!){enablePullRequestAutoMerge(input:{pullRequestId:$id,mergeMethod:SQUASH}){pullRequest{autoMergeRequest{enabledAt}}}}' -f id="$(gh pr view --json id -q .id)"
```

Then read it back again.

- [ ] **Step 4: Confirm the preview built**

Run: `gh pr checks`
Expected: the Vercel check reports a successful preview deployment. Open its build log and confirm the line `deploy-gate: preview deployment; always built`.

- [ ] **Step 5: Report**

Report the PR number, the auto-merge state, and the preview's gate line. The production check happens after the merge and belongs to whoever merges: the production deployment for the merge commit should show as canceled by the ignored build step, with `deploy-gate: N pending changesets (…); production waits for the release` in its log.
