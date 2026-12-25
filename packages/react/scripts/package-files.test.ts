import { existsSync, readFileSync, readdirSync } from "node:fs";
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

/** D208: "(D88)" tells an app's developer nothing. The generators drop it from
 * the descriptions of props; these texts are written by hand. */
describe("the published texts name no decision", () => {
  it.each(["tokens/dist/guidance.json", "react/dist/patterns.json", "react/dist/manifest.json", "charts/dist/manifest.json"])("%s", (file) => {
    const text = readFileSync(join(__dirname, "../..", file), "utf8");
    expect(text.match(/.{0,40}\bD\d{2,3}\b.{0,20}/g) ?? []).toEqual([]);
  });
});
