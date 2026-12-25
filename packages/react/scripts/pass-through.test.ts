import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { assertPassThrough, forwardsRest, passThroughLine } from "./pass-through";

const dir = mkdtempSync(join(tmpdir(), "psi-pass-through-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const reads = (code: string) => {
  const file = join(dir, "A.tsx");
  writeFileSync(file, code);
  return forwardsRest(file, "A");
};

describe("forwardsRest (D205)", () => {
  it.each([
    [true, "export function A({ a, ...rest }: P) { return <p {...rest}>{a}</p>; }"],
    [true, "export function A(props: P) { const { a, ...rest } = props; return <p {...rest}>{a}</p>; }"],
    [true, "export function A(props: P) { return <p {...props} />; }"],
    [true, "export function A(props: P) { return <p {...useIt({ ...props })} />; }"],
    [false, "export function A({ a }: P) { return <p>{a}</p>; }"],
    [false, "export function A(props: P) { const { a } = props; return <p title={keys(props)}>{a}</p>; }"],
    [false, "export function A() { return <hr />; }"],
    // Names read off the rest, one by one: the others go nowhere.
    [false, 'export function A({ a, ...name }: P) { return <p aria-label={name["aria-label"]} id={name.id}>{a}</p>; }'],
    // Something else is done with them: no claim.
    [null, "export function A({ a, ...given }: P) { return cloneElement(a, pick(given)); }"],
    [null, 'export function A(props: P) { return createElement("p", props); }'],
    [null, "export function A(props: P) { return React.cloneElement(props.children, pick(props)); }"],
    [false, 'export function A(props: P) { return createElement("p", { id: props.id }); }'],
    // Another object's rest is not the props'.
    [false, "export function A({ a }: P) { const { b, ...rest } = use(a); return <p {...rest}>{b}</p>; }"],
  ])("is %s for %s", (expected, code) => {
    expect(reads(code)).toBe(expected);
  });

  it("refuses a shape it cannot read, rather than guess", () => {
    expect(() => reads("export const A = memo(B);")).toThrow(/teach forwardsRest/);
  });

  it("refuses a type that promises what the code drops", () => {
    expect(() => assertPassThrough("A", false, ["onClick"])).toThrow(/A's props type takes native attributes \(onClick/);
    expect(() => assertPassThrough("A", false, [])).not.toThrow();
    expect(() => assertPassThrough("A", true, ["onClick"])).not.toThrow();
  });
});

describe("passThroughLine (D205)", () => {
  it("names only attributes the component takes", () => {
    expect(passThroughLine(true, "ButtonHTMLAttributes", ["id", "disabled", "onClick", "style", "title"])).toBe(
      "Every other `ButtonHTMLAttributes` prop reaches its element too, such as `onClick`, `disabled`, `id` and `style`, and so does any `data-*` or `aria-*`.",
    );
    expect(passThroughLine(true, "ButtonHTMLAttributes", ["id", "onClick"], ["onClick"])).toContain("such as `id`,");
    expect(passThroughLine(true, "ButtonHTMLAttributes", ["onClick"], ["onClick"])).toBe(
      "Every other `ButtonHTMLAttributes` prop reaches its element too, and so does any `data-*` or `aria-*`.",
    );
    expect(passThroughLine(true, null, [])).toContain("Any other `data-*`");
    expect(passThroughLine(false, null, [])).toContain("does not reach the page");
    expect(passThroughLine(null, null, [])).toBe("");
  });
});

describe("the generated manifest and docs", () => {
  const root = join(import.meta.dirname, "..");
  const components = JSON.parse(readFileSync(join(root, "dist/manifest.json"), "utf8")).components as Array<{ name: string; forwardsRest: boolean | null }>;
  const doc = (name: string) => readFileSync(join(root, "docs", `${name}.md`), "utf8");

  it("say for every component whether it passes the rest on", () => {
    const of = Object.fromEntries(components.map((c) => [c.name, c.forwardsRest]));
    expect(of).toMatchObject({ Button: true, Menu: true, PageHeading: true, Combobox: true, TabList: false, Tab: false, MenuItem: false, MenuRadioGroup: false, Tooltip: null });
    for (const c of components) {
      if (c.forwardsRest === null) continue;
      expect(doc(c.name), c.name).toContain(c.forwardsRest ? "reaches its element" : "does not reach the page");
    }
  });

  it("tell a reader of Button's page that onClick works", () => {
    expect(doc("Button")).toMatch(/^\| `onClick` \|/m);
    expect(doc("Button")).toMatch(/\|\n\nEvery other `ButtonHTMLAttributes` prop reaches its element too, such as `/);
  });
});
