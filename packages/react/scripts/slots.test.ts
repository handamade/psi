import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// Import node's URL under its own name: the package's jsdom test
// environment makes a bare `new URL(...)` resolve against a fake browser
// location instead of `import.meta.url`'s file: base — use the real node
// implementation explicitly for this build-script test.
import { fileURLToPath, URL as NodeURL } from "node:url";
import { loadSlotContracts } from "./slots.js";

function fixture(files: Record<string, unknown>): string {
  const dir = mkdtempSync(join(tmpdir(), "psi-slots-"));
  for (const [rel, content] of Object.entries(files)) {
    const path = join(dir, rel);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, JSON.stringify(content));
  }
  return dir;
}

describe("loadSlotContracts", () => {
  it("returns authored slots for components that declare them, [] for the rest", () => {
    const dir = fixture({
      "contracts.json": { chip: ["B"] },
      "A/slots.json": { slots: [{ name: "footer", accepts: { components: ["B"], contracts: ["chip"] }, cardinality: "0..*" }] },
    });
    const out = loadSlotContracts(dir, ["A", "B"]);
    expect(out.A).toHaveLength(1);
    expect(out.A[0].name).toBe("footer");
    expect(out.B).toEqual([]);
  });

  it("takes an exact or a bounded count, and refuses anything else (D216)", () => {
    const load = (cardinality: string) =>
      loadSlotContracts(fixture({ "A/slots.json": { slots: [{ name: "body", accepts: {}, cardinality }] } }), ["A"]);
    for (const good of ["0..1", "1..1", "0..*", "1..*", "2..2", "2..4"]) expect(() => load(good), good).not.toThrow();
    for (const bad of ["3..2", "0..0", "*", "2", "1..", "one"]) expect(() => load(bad), bad).toThrow(/unrecognized cardinality/);
  });

  it("throws on a slot accepting an unknown component", () => {
    const dir = fixture({
      "A/slots.json": { slots: [{ name: "x", accepts: { components: ["Ghost"] }, cardinality: "0..1" }] },
    });
    expect(() => loadSlotContracts(dir, ["A"])).toThrow(/unknown component "Ghost"/);
  });

  it("throws on a slot accepting an undeclared contract", () => {
    const dir = fixture({
      "A/slots.json": { slots: [{ name: "x", accepts: { contracts: ["ghost-set"] }, cardinality: "0..1" }] },
    });
    expect(() => loadSlotContracts(dir, ["A"])).toThrow(/unknown contract "ghost-set"/);
  });

  it("throws when contracts.json names an unknown component", () => {
    const dir = fixture({ "contracts.json": { chip: ["Ghost"] } });
    expect(() => loadSlotContracts(dir, ["A"])).toThrow(/unknown component "Ghost"/);
  });

  it("real src: Dialog carries its three authored slots, leaves get []", () => {
    const src = join(fileURLToPath(new NodeURL("..", import.meta.url)), "src");
    const names = ["Button", "IconButton", "Card", "Input", "Select", "Field", "Dialog", "Checkbox", "Switch", "Tag", "StatusTag", "Tooltip", "NavBar", "AspectRatio", "Menu", "MenuItem", "MenuSubmenu", "MenuSeparator", "MenuText", "MenuRadioGroup", "MenuRadioItem", "MenuCheckboxItem", "Textarea", "RadioGroup", "Radio", "Stack", "Text", "FieldStack", "PageHeading", "Link"];
    const out = loadSlotContracts(src, names);
    expect(out.Dialog.map((s) => s.name)).toEqual(["title", "body", "footer"]);
    expect(out.Button).toEqual([]);
    // `body` is the children slot by convention — scripts/patterns.ts skips
    // `body` in the prop loop and takes an element's JSX children from it, so
    // a children slot under any other name would render as a `name={…}` prop.
    // Every other non-`body` slot (Menu's `trigger`, Dialog's title/footer)
    // really is a ReactNode prop.
    expect(out.Menu.map((s) => s.name)).toEqual(["trigger", "body"]);
    expect(out.MenuItem).toEqual([]);
    expect(out.MenuSeparator).toEqual([]);
    expect(out.MenuText).toEqual([]);
    expect(out.MenuRadioItem).toEqual([]);
    expect(out.MenuCheckboxItem).toEqual([]);
    expect(out.RadioGroup.map((x) => x.name)).toEqual(["body"]);
    expect(out.Textarea).toEqual([]);
    expect(out.Radio).toEqual([]);
    expect(out.Stack.map((x) => x.name)).toEqual(["body"]);
    expect(out.Text.map((x) => x.name)).toEqual(["body"]);
    expect(out.FieldStack.map((x) => x.name)).toEqual(["body"]);
    expect(out.PageHeading.map((x) => x.name)).toEqual(["body", "actions"]);
    expect(out.Link.map((x) => x.name)).toEqual(["body"]);
  });

  it("reads <Dir>/<Name>.slots.json for a part that shares its owner's folder (D124)", () => {
    const dir = fixture({
      "A/slots.json": { slots: [{ name: "body", accepts: { components: ["B"] }, cardinality: "1..*" }] },
      "A/B.slots.json": { slots: [{ name: "icon", accepts: {}, cardinality: "0..1" }] },
    });
    const out = loadSlotContracts(dir, ["A", "B"], { B: "A" });
    expect(out.A.map((s) => s.name)).toEqual(["body"]);
    expect(out.B.map((s) => s.name)).toEqual(["icon"]);
  });

  it("a part without its own file gets [] (D124)", () => {
    const dir = fixture({ "A/slots.json": { slots: [] } });
    expect(loadSlotContracts(dir, ["A", "B"], { B: "A" }).B).toEqual([]);
  });

  it("validates a part file like any other, naming the file (D124)", () => {
    const dir = fixture({
      "A/B.slots.json": { slots: [{ name: "x", accepts: { components: ["Ghost"] }, cardinality: "0..1" }] },
    });
    expect(() => loadSlotContracts(dir, ["A", "B"], { B: "A" })).toThrow(/A\/B\.slots\.json: slot "x" accepts unknown component "Ghost"/);
  });

  it("real src: NavItem and NavGroup carry their D124 slots; NavTree keeps its body", () => {
    const src = join(fileURLToPath(new NodeURL("..", import.meta.url)), "src");
    const out = loadSlotContracts(src, ["NavTree", "NavGroup", "NavItem", "Count", "Button", "IconButton", "Menu", "MenuItem", "MenuSubmenu", "MenuSeparator", "MenuText", "MenuRadioGroup", "MenuRadioItem", "MenuCheckboxItem", "Tag", "StatusTag"], { NavGroup: "NavTree", NavItem: "NavTree" });
    expect(out.NavTree.map((s) => s.name)).toEqual(["body"]);
    expect(out.NavItem.map((s) => s.name)).toEqual(["icon", "body", "count"]);
    expect(out.NavItem.find((s) => s.name === "count")).toMatchObject({ accepts: { components: ["Count"] }, cardinality: "0..1" });
    // body is 0..* because a preset fills an entry through `content`, and the
    // pattern check counts an unfilled slot as 0.
    expect(out.NavItem.find((s) => s.name === "body")?.cardinality).toBe("0..*");
    expect(out.NavGroup.map((s) => s.name)).toEqual(["label", "icon", "count", "body"]);
    expect(out.Count).toEqual([]);
  });

  it("real src: TableContainer holds one Table in its D126 body slot; Table keeps its body", () => {
    const src = join(fileURLToPath(new NodeURL("..", import.meta.url)), "src");
    const out = loadSlotContracts(src, ["Table", "TableContainer", "TableCaption", "TableHead", "TableBody", "Button", "IconButton", "Menu", "MenuItem", "MenuSubmenu", "MenuSeparator", "MenuText", "MenuRadioGroup", "MenuRadioItem", "MenuCheckboxItem", "Tag", "StatusTag"], { TableContainer: "Table", TableCaption: "Table", TableHead: "Table", TableBody: "Table" });
    expect(out.TableContainer).toEqual([{ name: "body", accepts: { components: ["Table"] }, cardinality: "1..1", order: 1 }]);
    expect(out.Table.map((s) => s.name)).toEqual(["body"]);
  });
});
