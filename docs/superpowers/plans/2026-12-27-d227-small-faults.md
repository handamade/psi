# D227 plan: small faults

Spec: `docs/superpowers/specs/2026-12-27-d227-small-faults-design.md`.

1. **Escape first.** Loop the two specs on CI's Linux image with a log of every event. Find the cause, then a unit test that fails, then the cure. Loop again with the cure. Take the loop out.
2. **Menu links** and **input methods**: a failing unit test for each place, then the cure.
3. **`Tooltip`'s old CSS word**: count the warnings in Chromium 149 and 159, before and after.
4. **`Count`**: a story with stretched rows, a browser spec, pictures before and after. **The struck cell**: a unit test for each kind of content, then the rule, and pictures.
5. **What may be the browser's fault**: the same thing on a page without Psi, in WebKit on Linux and on a Mac, and in Chromium.
6. **Changeset**, the note on `Count`, the generated docs, D227 in `CLAUDE.md`.
7. **Gates:** `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`.
   The WebKit specs of the parts that changed. An independent review of the whole diff. The pull request; the `vr` baselines from CI's render.
