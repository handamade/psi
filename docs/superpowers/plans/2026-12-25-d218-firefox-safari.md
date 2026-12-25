# Plan: Firefox and Safari in the browser checks (D218)

Spec: `docs/superpowers/specs/2026-12-25-d218-firefox-safari-design.md`.

A new check is seen failing on a real fault before it is trusted. Firefox does not
start on the Mac used, so every Firefox result is from CI's Linux image.

1. **A config of its own**, `apps/storybook/vr/browsers.config.ts`, with the
   projects `firefox` and `webkit`. In `playwright.config.ts` a named project would
   change the name of every screenshot. `pnpm test:browsers` runs it.
2. **Run every spec in both browsers** on CI, with the time each takes.
3. **Reasons.** `engines.ts` has the ways to say that a spec does not run or is
   known to fail, `browser-report.ts` prints the counts and fails on a skip without
   a reason. Tried on a spec of each kind: passes, fails, passes the second time,
   known to fail, known to fail but passes, skipped with and without a reason.
4. **Sort the failures** into a limit of the tool, a spec that asked for more than
   it meant, and a fault. A spec is made to hold in every browser where it can.
5. **New specs for what no spec covered**: the corners of `Table`, a group in a
   `Field` with its label at the side, the styles of a scrolling tab list.
6. **Fix the faults of `Popover`, `Tooltip` and what they share**, test first.
   Mark the others with `knownFault` and hand them on.
7. **CI**: the scope rule, the jobs for a pull request, the sweeps on `main`.
8. **`serve`** as a pinned dev dependency of both gates.
9. **Docs, changeset, five gates, review, pull request.**
