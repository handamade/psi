import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

import { docSection, summary } from "../src/data";
import { componentPageMd } from "../src/markdown";
import { allExportNames, getExport, indexExports, loadDocsInput, readGeneratedDoc } from "../src/node";
import { componentPages } from "../src/pages";

const require = createRequire(import.meta.url);
/** A package's component folders: PascalCase. `icons` and `internal` (D130's
 * shared popup layers; D166's chart parts) are not components. */
const foldersOf = (manifest: string) =>
  readdirSync(join(dirname(require.resolve(manifest)), "..", "src"), { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^[A-Z]/.test(d.name))
    .map((d) => d.name);
const folders = foldersOf("@handamade/psi-react/manifest.json");
const chartFolders = foldersOf("@handamade/psi-charts/manifest.json");

describe("componentPages", () => {
  it("has one page per component folder", () => {
    const react = componentPages.filter((p) => !p.package);
    expect(react.map((p) => p.members[0]).sort()).toEqual([...folders].sort());
  });

  it("has one chart page per @handamade/psi-charts component folder (D166)", () => {
    const charts = componentPages.filter((p) => p.package === "@handamade/psi-charts");
    expect(charts.map((p) => p.members[0]).sort()).toEqual([...chartFolders].sort());
  });

  it("writes a chart page's import from @handamade/psi-charts", () => {
    const page = componentPages.find((p) => p.slug === "bar-chart")!;
    expect(componentPageMd(loadDocsInput(), page)).toContain('import { BarChart } from "@handamade/psi-charts";');
  });

  it("keeps the component count react's, and counts charts apart (D166)", () => {
    const input = loadDocsInput();
    const react = JSON.parse(readFileSync(require.resolve("@handamade/psi-react/manifest.json"), "utf8"));
    expect(input.componentCount).toBe(react.components.length);
    expect(input.chartComponentCount).toBe(chartFolders.length);
  });

  it("places every manifest export on exactly one page", () => {
    const placed = componentPages.flatMap((p) => p.members);
    expect([...placed].sort()).toEqual([...allExportNames()].sort());
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("uses lowercase kebab slugs, each once", () => {
    const slugs = componentPages.map((p) => p.slug);
    expect(slugs.every((s) => /^[a-z][a-z0-9-]*$/.test(s))).toBe(true);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe("indexExports (D166)", () => {
  const info = (name: string) => ({ name, description: "", props: [] });

  it("throws when two packages export the same name", () => {
    expect(() =>
      indexExports([
        { name: "@handamade/psi-react", root: "/r", components: [info("Button"), info("Stat")] },
        { name: "@handamade/psi-charts", root: "/c", components: [info("Stat")] },
      ]),
    ).toThrow('Both @handamade/psi-react and @handamade/psi-charts export "Stat"');
  });

  it("maps each export to the one package that owns it", () => {
    const index = indexExports([
      { name: "@handamade/psi-react", root: "/r", components: [info("Button")] },
      { name: "@handamade/psi-charts", root: "/c", components: [info("Stat")] },
    ]);
    expect(index.get("Button")?.pkg.root).toBe("/r");
    expect(index.get("Stat")?.pkg.name).toBe("@handamade/psi-charts");
  });

  it("names every package searched when an export is missing", () => {
    expect(() => getExport("NoSuchThing")).toThrow(
      'No export "NoSuchThing" in the manifest.json of @handamade/psi-react, @handamade/psi-charts',
    );
  });

  it("lists each real export once, and reads a chart's doc from the charts package", () => {
    const names = allExportNames();
    expect(new Set(names).size).toBe(names.length);
    expect(readGeneratedDoc("BarChart").startsWith("# BarChart")).toBe(true);
  });
});

describe("lib/components", () => {
  it("reads an export's props from the manifest", () => {
    const button = getExport("Button");
    expect(button.props.find((p) => p.name === "size")?.type).toBe("24 | 32 | 40 | 48");
  });

  it("reads a generated doc and cuts one section out of it", () => {
    const md = readGeneratedDoc("Tabs");
    expect(md.startsWith("<!--")).toBe(false);
    expect(docSection(md, "Keyboard & assistive tech")).toContain("| Keys |");
    expect(docSection(md, "No such section")).toBeNull();
  });
});

describe("summary", () => {
  const of = (n: string) => summary(getExport(n).description);

  it("never doubles the period", () => {
    expect(of("Card")).not.toContain("..");
    expect(of("Card").endsWith(".")).toBe(true);
  });

  it("widens a 'Not ...' opening to two sentences", () => {
    for (const n of ["InlineAlert"]) {
      expect(of(n).split(/(?<=\.)\s/).length, n).toBeGreaterThan(1);
    }
  });

  it("does not cut Dialog's description to a fragment", () => {
    expect(of("Dialog").length).toBeGreaterThanOrEqual(40);
  });

  it("strips emphasis and code marks, and keeps a * or _ that is part of a name (D217)", () => {
    expect(summary("A **bold** and *slanted* word, a __strong__ and _soft_ one, and `code` in a sentence.")).toBe(
      "A bold and slanted word, a strong and soft one, and code in a sentence.",
    );
    expect(summary("Colours come from the `--psi-chart-*` tokens and `--psi-data-*` ones, never from props.")).toBe(
      "Colours come from the --psi-chart-* tokens and --psi-data-* ones, never from props.",
    );
    expect(summary("Reads snake_case_name and MAX_SAFE_INTEGER as they are written in the code.")).toBe(
      "Reads snake_case_name and MAX_SAFE_INTEGER as they are written in the code.",
    );
  });

  it("reads as a description on every page", () => {
    for (const p of componentPages) {
      const s = summary(getExport(p.members[0]).description);
      expect(s, p.slug).not.toContain("`");
      expect(s, p.slug).toMatch(/[^.]\.$/);
      expect(s.length, p.slug).toBeGreaterThanOrEqual(40);
    }
  });
});
