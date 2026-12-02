import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { getExport } from "../src/node";
import { componentPages } from "../src/pages";
import { expandSpecimen, uncovered, type Specimen } from "../src/specimen";

const dir = join(__dirname, "..", "specimens");
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => f.replace(/\.tsx$/, ""));
const specimenOf = async (slug: string) =>
  ((await import(/* @vite-ignore */ join(dir, `${slug}.tsx`))) as { default: Specimen }).default;

describe("specimens", () => {
  it("there is one for each docs page", () => {
    const slugs = componentPages.map((p) => p.slug);
    expect(
      {
        missing: slugs.filter((s) => !files.includes(s)).map((s) => `add packages/docs/specimens/${s}.tsx`),
        stray: files.filter((f) => !slugs.includes(f)).map((f) => `remove packages/docs/specimens/${f}.tsx, no docs page has this slug`),
      },
      "each docs page needs one specimen file: add packages/docs/specimens/<slug>.tsx, or remove a stray one",
    ).toEqual({ missing: [], stray: [] });
  });

  it.each(componentPages.map((p) => [p.slug, p.members[0]]))("%s shows or skips every literal value", async (slug, name) => {
    const s = await specimenOf(slug);
    expect(
      uncovered(getExport(name), s, expandSpecimen(slug, getExport(name), s)),
      `in packages/docs/specimens/${slug}.tsx, show each value on an axis or in \`extras\`, or add a \`skip\` with a reason`,
    ).toEqual([]);
  });
});
