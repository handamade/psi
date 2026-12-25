import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROJECTS, readOutput, unread } from "./typecheck.mjs";

describe("the type check of the tests (D208)", () => {
  it("names projects that are there", () => {
    expect(PROJECTS.filter((p) => !existsSync(p))).toEqual([]);
  });

  it("finds a test no project read", () => {
    const tracked = ["packages/new/src/a.test.ts", "packages/react/src/b.test.tsx", "apps/site/src/c.test.ts", "tools/d.test.mjs", "packages/new/src/e.ts"];
    expect(unread(tracked, new Set(["packages/react/src/b.test.tsx"]))).toEqual(["packages/new/src/a.test.ts"]);
  });

  it("tells the files from the errors", () => {
    expect(readOutput("a.ts(1,1): error TS1: No.\n  more\n/repo/a.ts\n/lib/b.d.ts\n", "/repo")).toEqual({
      files: ["a.ts"],
      errors: ["a.ts(1,1): error TS1: No.", "  more"],
    });
  });
});
