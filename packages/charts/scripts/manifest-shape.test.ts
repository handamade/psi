import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Prop { name: string; type: string; required: boolean; default: unknown; description: string }
interface Entry { name: string; description: string; props: Prop[]; nativeProps: Array<Omit<Prop, "required">> }
interface Manifest {
  components: Entry[];
  hooks?: Array<{ members: Prop[]; types: Array<{ fields: Prop[] }> }>;
  types?: Array<{ fields: Prop[] }>;
}

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as Manifest;
const react = read("../../react/dist/manifest.json");
const charts = read("../dist/manifest.json");
const every = [...react.components, ...charts.components];

/** D208: the two manifests are read by one reader, the docs site and the MCP
 * server, so an entry is the same in both. The two scripts had drifted: one
 * wrote a default as "grouped" and the other as "\"grouped\"". */
describe("the two manifests", () => {
  it("have entries with the same fields", () => {
    const fields = Object.keys(react.components[0]!).sort();
    const props = Object.keys(react.components[0]!.props[0]!).sort();
    for (const c of every) {
      expect(Object.keys(c).sort(), c.name).toEqual(fields);
      for (const p of c.props) expect(Object.keys(p).sort(), `${c.name}.${p.name}`).toEqual(props);
    }
  });

  it("write a default as it is written in code, without a string's quotes", () => {
    const all = [
      ...every.flatMap((c) => c.props),
      ...[react, charts].flatMap((m) => [...(m.types ?? []), ...(m.hooks ?? []).flatMap((h) => h.types)].flatMap((t) => t.fields)),
      ...(react.hooks ?? []).flatMap((h) => h.members),
    ];
    expect(all.filter((p) => p.default !== null).length).toBeGreaterThan(100);
    expect(all.filter((p) => typeof p.default === "string" && /^("[^"]*"|-?[\d.]+|true|false)$|\n/.test(p.default)).map((p) => `${p.name}: ${String(p.default)}`)).toEqual([]);
  });

  it("publish no decision number: it says something only to who writes Psi", () => {
    for (const c of every) {
      for (const text of [c.description, ...c.props.map((p) => p.description), ...c.nativeProps.map((p) => p.description)]) {
        expect(text, c.name).not.toMatch(/\bD\d{2,3}\b/);
      }
    }
  });

  it("list the native props people look for, on the controls that take them", () => {
    // On its page, in one table or the other.
    const listed = (name: string) => every.find((c) => c.name === name)!;
    const names = (name: string) => [...listed(name).props, ...listed(name).nativeProps].map((p) => p.name);
    for (const field of ["Input", "Textarea", "NumberInput", "DatePicker", "Combobox"]) {
      expect(names(field), field).toEqual(expect.arrayContaining(["value", "defaultValue", "placeholder", "disabled", "required", "name"]));
      // Combobox has no read-only state: its list and its clear button still change it.
      expect(names(field).includes("readOnly"), field).toBe(field !== "Combobox");
    }
    expect(names("Input")).toEqual(expect.arrayContaining(["onChange", "type", "autoComplete"]));
    for (const choice of ["Checkbox", "Switch"]) expect(names(choice), choice).toEqual(expect.arrayContaining(["checked", "onChange", "disabled"]));
    for (const c of every) {
      // One listed among its own props is not listed again.
      expect(c.nativeProps.filter((n) => c.props.some((p) => p.name === n.name)), c.name).toEqual([]);
      for (const p of c.nativeProps) expect(p.description, `${c.name}.${p.name}`).not.toBe("");
    }
  });
});
