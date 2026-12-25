// D208: the projects `pnpm lint` type-checks, and what each check must reach.
// Vitest and Playwright strip types without reading them, so a test that no
// project here includes can state a type that is wrong and still pass. 152
// wrong lines had gathered that way.

export const PROJECTS = [
  "api/tsconfig.build.json",
  "apps/storybook/tsconfig.json",
  "apps/storybook/vr/tsconfig.json",
  "apps/colour-lab/tsconfig.test.json",
  "packages/docs/tsconfig.json",
  "packages/tokens/tsconfig.test.json",
  "packages/react/tsconfig.test.json",
  "packages/charts/tsconfig.test.json",
  "packages/mcp/tsconfig.test.json",
];

/** `astro check`, in the site's own build, reads these. */
const ELSEWHERE = /^apps\/site\/src\//;

const TEST = /\.(test|spec)\.tsx?$/;

/**
 * The test files no project read.
 *
 * @param {string[]} tracked repo paths
 * @param {Set<string>} read repo paths
 * @returns {string[]}
 */
export function unread(tracked, read) {
  return tracked.filter((f) => TEST.test(f) && !ELSEWHERE.test(f) && !read.has(f));
}

/**
 * Splits `tsc --listFiles` output into the files it read, as repo paths, and the rest.
 *
 * @param {string} out
 * @param {string} root the repo's path, without a slash at the end
 * @returns {{ files: string[], errors: string[] }}
 */
export function readOutput(out, root) {
  const files = [];
  const errors = [];
  for (const line of out.split(/\r?\n/)) {
    if (line.startsWith("/") || /^[A-Za-z]:\//.test(line)) {
      if (line.startsWith(`${root}/`)) files.push(line.slice(root.length + 1));
    } else if (line.trim()) errors.push(line);
  }
  return { files, errors };
}
