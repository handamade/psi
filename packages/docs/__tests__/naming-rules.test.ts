import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** D208: docs/naming-rules.md, as a check over both manifests. A prop that breaks
 * a rule is renamed (the old name keeps working), or gets a line in EXCEPTIONS
 * with the reason. An exception that no longer applies fails too. */

interface Prop { name: string; type: string }
interface Component { name: string; props: Prop[] }

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")).components as Component[];
const all = [...read("../../react/dist/manifest.json"), ...read("../../charts/dist/manifest.json")];

/** "Component.prop", or "*.prop" for every component that has it. */
const EXCEPTIONS: Record<string, string> = {
  "Combobox.onChange": "the old name of `onValueChange`, kept so that no app breaks",
  "Combobox.onInputChange": "its value is `inputValue`; `onInputValueChange` would read as the picked value",
  "Table.onSelectionChange": "it reports the whole set of selected rows; `onSelectedChange` is one thing's own state, as on `Chip`",
  "*.onProblemChange": "it reports what is wrong with the text; the field finds that out itself, so there is no prop to set",
  "Combobox.emptyMessage": "a list with no match says it in a line of its own, which may hold more than words",
  "FileInput.emptyText": "the words in the field while no file is chosen",
  "*.emptyLabel": "the words in a chart that has no data",
  "Tooltip.ref": "it draws no element of its own: the trigger is yours, and takes your ref",
  "AppShellBanner.ref": "it draws no element: its content moves into the shell",
  "Announcement.ref": "it draws nothing: its words are spoken by the app's announcer",
  "PsiProvider.ref": "it draws no element: it is context",
};

const lower = (s: string) => s[0]!.toLowerCase() + s.slice(1);

function broken({ name, props }: Component): Array<{ prop: string; rule: string }> {
  const has = (n: string) => props.some((p) => p.name === n);
  const found: Array<{ prop: string; rule: string }> = [];
  const add = (prop: string, rule: string) => found.push({ prop: `${name}.${prop}`, rule });

  if (!has("ref")) add("ref", "a component that draws an element takes a `ref`");
  for (const p of props) {
    if (p.name === "onChange" && !/Event/.test(p.type)) add(p.name, "`onChange` is the browser's event; a value is reported by `onValueChange`");
    const change = /^on([A-Z]\w*)Change$/.exec(p.name);
    if (change && !has(lower(change[1]!))) add(p.name, `it reports a change of \`${lower(change[1]!)}\`, which is no prop here`);
    const first = /^default([A-Z]\w*)$/.exec(p.name);
    if (first && !has(lower(first[1]!))) add(p.name, `it is the first \`${lower(first[1]!)}\`, which is no prop here`);
    if (p.name === "size" && /"/.test(p.type) && !/\d/.test(p.type)) add(p.name, "a size is a number of px, not a word");
    if (/^(is|has|should)[A-Z]/.test(p.name) && p.type.replace(/ \| undefined/, "") === "boolean" && !/^has(Previous|Next)$/.test(p.name)) {
      add(p.name, "a yes-or-no prop is an adjective: `disabled`, not `isDisabled`");
    }
    if (/^empty[A-Z]/.test(p.name)) add(p.name, "what an empty component says has one name, and today it has three");
  }
  return found;
}

const excused = (prop: string) => prop in EXCEPTIONS || `*.${prop.split(".")[1]}` in EXCEPTIONS;
const component = (props: Array<[string, string]>): Component => ({ name: "X", props: [["ref", "Ref"], ...props].map(([name, type]) => ({ name: name!, type: type! })) });
const rules = (...props: Array<[string, string]>) => broken(component(props)).map((b) => b.prop);

describe("the naming rules", () => {
  it("hold for every prop of every component, or the exception says why not", () => {
    expect(all.length).toBeGreaterThan(90);
    expect(all.flatMap(broken).filter((b) => !excused(b.prop)).map((b) => `${b.prop}: ${b.rule}`)).toEqual([]);
  });

  it("have no exception that nothing needs", () => {
    const needed = all.flatMap(broken).map((b) => b.prop);
    expect(Object.keys(EXCEPTIONS).filter((e) => !needed.some((n) => n === e || (e.startsWith("*.") && n.endsWith(e.slice(1)))))).toEqual([]);
  });

  it("are written down, and so is every exception", () => {
    const file = new URL("../../../docs/naming-rules.md", import.meta.url);
    expect(existsSync(file)).toBe(true);
    const text = readFileSync(file, "utf8");
    for (const e of Object.keys(EXCEPTIONS)) expect(text, e).toContain(`\`${e.replace("*.", "")}\``);
  });

  it("each find their fault", () => {
    expect(rules(["onChange", "(value: string) => void"], ["value", "string"])).toEqual(["X.onChange"]);
    expect(rules(["onChange", "ChangeEventHandler<HTMLInputElement>"])).toEqual([]);
    expect(rules(["onOpenChange", "() => void"])).toEqual(["X.onOpenChange"]);
    expect(rules(["onOpenChange", "() => void"], ["open", "boolean"], ["defaultOpen", "boolean"])).toEqual([]);
    expect(rules(["defaultOpen", "boolean"])).toEqual(["X.defaultOpen"]);
    expect(rules(["size", '"small" | "large"'])).toEqual(["X.size"]);
    expect(rules(["size", '24 | 32 | "48"'])).toEqual([]);
    expect(rules(["isOpen", "boolean"])).toEqual(["X.isOpen"]);
    expect(rules(["emptyHint", "string"])).toEqual(["X.emptyHint"]);
    expect(broken({ name: "X", props: [] }).map((b) => b.prop)).toEqual(["X.ref"]);
  });
});
