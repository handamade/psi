import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

/** D208: llms.txt lists the utilities by hand, and `.psi-link` was missing. */
describe("the utility classes in llms.txt", () => {
  const { families } = JSON.parse(read("../../tokens/dist/guidance.json")).utilities as { families: Array<{ prefix: string }> };
  const line = read("../llms.txt").split("\n").find((l) => l.startsWith("- Utility classes:")) ?? "";

  it("are every family of the roster", () => {
    expect(families.length).toBeGreaterThan(15);
    expect(families.map((f) => f.prefix).filter((p) => !new RegExp(`${p.replace("*", "\\*")}(?![\\w-])`).test(line))).toEqual([]);
  });
});
