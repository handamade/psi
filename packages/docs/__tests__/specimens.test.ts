import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { getExport } from "../src/node";
import { componentPages } from "../src/pages";
import { expandSpecimen, uncovered, type Specimen } from "../src/specimen";

const dir = join(__dirname, "..", "specimens");
const files = readdirSync(dir).map((f) => f.replace(/\.tsx$/, ""));
const specimenOf = async (slug: string) =>
  ((await import(/* @vite-ignore */ join(dir, `${slug}.tsx`))) as { default: Specimen }).default;

describe("specimens", () => {
  it("there is one for each docs page", () => {
    expect([...files].sort()).toEqual(componentPages.map((p) => p.slug).sort());
  });

  it.each(componentPages.map((p) => [p.slug, p.members[0]]))("%s shows or skips every literal value", async (slug, name) => {
    const s = await specimenOf(slug);
    expect(uncovered(getExport(name), s, expandSpecimen(slug, getExport(name), s))).toEqual([]);
  });
});
