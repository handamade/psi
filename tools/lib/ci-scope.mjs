// D167: which of CI's browser gates a pull request's diff can reach.
//
// `vr` screenshots the built Storybook and `test:site` drives the built site.
// A diff made only of files that neither build reads cannot change what either
// renders, so it skips them; everything else runs both, and so does every push
// to `main`. The lists name what is inert, never what is live: a file nobody
// thought about runs the full gate.
//
// Measured with `git grep` over packages/, apps/, api/ and tools/ (2026-12-08):
// no build reads anything under docs/, .changeset/ or tools/generation-eval/,
// or the root's markdown — except the site, which counts decisions from
// docs/superpowers/specs/ for its home page (apps/site/vite-plugin-psi-facts.ts).

/** Paths that reach neither Storybook nor the site. */
const INERT = [
  /^docs\//,
  /^\.changeset\//,
  /^tools\/generation-eval\//,
  /^(CLAUDE|README|TODOS)\.md$/,
];

/** Inert for Storybook, live for the site. */
const SITE_READS = [/^docs\/superpowers\/specs\//];

const inert = (file) => INERT.some((re) => re.test(file));

/**
 * @param {string[] | null} files the diff's paths, or null when there is no
 *   diff to read (a push to main): then everything runs.
 * @returns {{ vr: boolean, firefox: boolean, webkit: boolean, site: boolean }}
 *   `firefox` and `webkit` drive the same Storybook as `vr` (D218).
 */
export function ciScope(files) {
  const all = !files || files.length === 0;
  const storybook = all || !files.every(inert);
  return {
    vr: storybook,
    firefox: storybook,
    webkit: storybook,
    site: all || !files.every((f) => inert(f) && !SITE_READS.some((re) => re.test(f))),
  };
}
