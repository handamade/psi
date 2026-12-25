import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** D208: 42 declarations of tests were published, because the build left out
 * `*.test.tsx` and not `*.test.ts`. */
describe("the published files", () => {
  it.each(["tokens", "react", "charts", "mcp"])("%s has no test in its dist", (name) => {
    const dist = join(__dirname, "../..", name, "dist");
    expect(existsSync(dist), "run pnpm build first").toBe(true);
    const files = readdirSync(dist, { recursive: true }) as string[];
    expect(files.filter((f) => /\.(test|spec|stories)\./.test(f))).toEqual([]);
  });
});
