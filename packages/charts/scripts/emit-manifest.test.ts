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
  props: Array<{ name: string; type: string; required: boolean; default: string | number | null; description: string }>;
}

/** Reads dist/manifest.json: run `pnpm build` first. */
describe("charts manifest", () => {
  it("is built", () => {
    expect(existsSync(path), "run `pnpm --filter @handamade/psi-charts build` first").toBe(true);
  });
  const manifest = JSON.parse(readFileSync(path, "utf8")) as { components: Entry[] };

  it("lists the six components in order, as leaves", () => {
    expect(manifest.components.map((c) => c.name)).toEqual(["BarChart", "LineChart", "CandlestickChart", "Sparkline", "Stat", "ChartTable"]);
    for (const c of manifest.components) expect(c.slots).toEqual([]);
  });

  it("describes BarChart's own props", () => {
    const bar = manifest.components[0]!;
    const byName = Object.fromEntries(bar.props.map((p) => [p.name, p]));
    expect(byName.layout!.type).toBe('"grouped" | "stacked"');
    expect(byName.series!.required).toBe(true);
    expect(byName.className).toBeDefined();
  });

  it("writes defaults as react's manifest does: strings unquoted, numbers as numbers", () => {
    const all = manifest.components.flatMap((c) => c.props.map((p) => ({ at: `${c.name}.${p.name}`, value: p.default })));
    for (const { at, value } of all) {
      if (typeof value === "string") {
        expect(/^["'`].*["'`]$/s.test(value), `${at} is quoted: ${value}`).toBe(false);
        expect(/^-?\d+(\.\d+)?$/.test(value), `${at} is a number written as a string: ${value}`).toBe(false);
      }
    }
    const at = (c: string, p: string) => all.find((d) => d.at === `${c}.${p}`)!.value;
    expect(at("BarChart", "layout")).toBe("grouped");
    expect(at("BarChart", "height")).toBe(240);
    expect(at("LineChart", "height")).toBe(240);
    expect(at("Sparkline", "width")).toBe(120);
    expect(at("Stat", "goodDirection")).toBe("up");
    // A computed default is written as the code that computes it, as react's Table.selected is.
    expect(at("ChartTable", "keys")).toBe("data.columns.map((c) => c.key)");
  });

  it("spells out the data's types, a column's inherited fields included (D187)", () => {
    const { types } = JSON.parse(readFileSync(path, "utf8")) as { types: Array<{ name: string; description: string; fields: Entry["props"] }> };
    expect(types.map((t) => t.name)).toEqual(["TypedTable", "Column", "WeeklyHours"]);
    const fields = Object.fromEntries(types.flatMap((t) => t.fields.map((f) => [`${t.name}.${f.name}`, f])));
    expect(fields["TypedTable.rows"]!.type).toBe("Row[]");
    expect(fields["WeeklyHours.days"]!.type).toBe("readonly number[]");
    expect(fields["Column.kind"]).toMatchObject({ type: '"label" | "time" | "money" | "count" | "rate" | "percent"', required: true });
    expect(fields["Column.grain"]!.type).toBe('"second" | "minute" | "hour" | "day" | "week" | "month" | "year"');
    expect(fields["Column.notation"]).toMatchObject({ type: '"standard" | "compact" | "short"', required: false, default: "standard" });
    for (const t of types) for (const f of t.fields) expect(f.description, `${t.name}.${f.name}`).not.toBe("");
  });

  it("puts them on every chart's page, and on one of their own (D187)", () => {
    for (const name of [...manifest.components.map((c) => c.name), "TypedTable"]) {
      const doc = readFileSync(join(root, "docs", `${name}.md`), "utf8");
      expect(doc, name).toMatch(/^##+ Column$/m);
      expect(doc, name).toContain("| `decimals` |");
    }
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
