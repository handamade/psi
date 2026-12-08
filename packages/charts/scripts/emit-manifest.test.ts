import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// import.meta.dirname, not fileURLToPath(import.meta.url): under vitest's jsdom
// environment import.meta.url is not a file: URL.
const root = join(import.meta.dirname, "..");
const path = join(root, "dist", "manifest.json");

interface Entry {
  name: string;
  slots: string[];
  props: Array<{ name: string; type: string; required: boolean; description: string }>;
}

/** Reads dist/manifest.json: run `pnpm build` first. */
describe("charts manifest", () => {
  it("is built", () => {
    expect(existsSync(path), "run `pnpm --filter @handamade/psi-charts build` first").toBe(true);
  });
  const manifest = JSON.parse(readFileSync(path, "utf8")) as { components: Entry[] };

  it("lists the five components in order, as leaves", () => {
    expect(manifest.components.map((c) => c.name)).toEqual(["BarChart", "LineChart", "Sparkline", "Stat", "ChartTable"]);
    for (const c of manifest.components) expect(c.slots).toEqual([]);
  });

  it("describes BarChart's own props", () => {
    const bar = manifest.components[0]!;
    const byName = Object.fromEntries(bar.props.map((p) => [p.name, p]));
    expect(byName.layout!.type).toBe('"grouped" | "stacked"');
    expect(byName.series!.required).toBe(true);
    expect(byName.className).toBeDefined();
  });

  it("describes every prop", () => {
    for (const c of manifest.components) {
      for (const p of c.props) expect(p.description, `${c.name}.${p.name}`).not.toBe("");
    }
  });

  it("emits attributes.json with no sets of its own", () => {
    const attrs = JSON.parse(readFileSync(join(root, "dist", "attributes.json"), "utf8"));
    expect(attrs.sets).toBeInstanceOf(Array);
    expect(attrs.components).toEqual({});
  });
});
