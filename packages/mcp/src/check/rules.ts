import { distance, hint, nearest } from "../nearest.js";
import type { ComponentEntry } from "../types.js";
import { createDataCheck, createDataSources, type Place } from "./data.js";
import type { CheckIndex } from "./index.js";
import { clip, literalUnion, show } from "./literal.js";
import { parseSource, position, tagOf, walk, type AnyNode } from "./parse.js";

export type Rule =
  | "parse"
  | "unknown-export"
  | "unknown-prop"
  | "invalid-value"
  | "missing-required"
  | "slot"
  | "accessible-name"
  | "unknown-field"
  | "unknown-column";

export interface Finding {
  line: number;
  column: number;
  rule: Rule;
  /** Built only for the findings that are listed (D205): the nearest name is
   * looked up here, and code can hold thousands of wrong names. */
  message: () => string;
}

export interface Report {
  findings: Finding[];
  /** Psi component → how many elements were checked. */
  checked: Map<string, number>;
  /** Tag → why it was not checked. */
  notChecked: Map<string, string>;
  skipped: string[];
}

const REACT = "@handamade/psi-react";
const ALWAYS_ALLOWED = new Set(["key", "ref"]);
const NO_ENTRY = "a Psi export with no manifest entry";

type AttrValue =
  | { kind: "literal"; value: string | number | boolean }
  | { kind: "jsx"; node: AnyNode }
  | { kind: "computed" };

export interface Attr {
  name: string;
  value: AttrValue;
  node: AnyNode;
}

export interface Element {
  component: ComponentEntry;
  /** The nearest Field around it has a label and is not a group (D191). */
  inNamedField: boolean;
  node: AnyNode;
  attrs: Attr[];
  spread: boolean;
  /** The JSX children nodes, as written. */
  children: AnyNode[];
}

function valueOf(value: AnyNode | null): AttrValue {
  if (value === null) return { kind: "literal", value: true };
  if (value.type === "StringLiteral") return { kind: "literal", value: value.value as string };
  if (value.type === "JSXElement" || value.type === "JSXFragment") return { kind: "jsx", node: value };
  if (value.type === "JSXExpressionContainer") {
    const e = value.expression as AnyNode;
    if (e.type === "StringLiteral" || e.type === "NumericLiteral" || e.type === "BooleanLiteral") {
      return { kind: "literal", value: e.value as string | number | boolean };
    }
    if (e.type === "TemplateLiteral" && (e.expressions as unknown[]).length === 0) {
      const [quasi] = e.quasis as AnyNode[];
      return { kind: "literal", value: (quasi.value as { cooked: string }).cooked };
    }
    if (e.type === "UnaryExpression" && e.operator === "-" && (e.argument as AnyNode).type === "NumericLiteral") {
      return { kind: "literal", value: -((e.argument as AnyNode).value as number) };
    }
    if (e.type === "JSXElement" || e.type === "JSXFragment") return { kind: "jsx", node: e };
  }
  return { kind: "computed" };
}

export interface RuleContext {
  find(n: AnyNode, rule: Rule, message: () => string): void;
  where(n: AnyNode): string;
  report: Report;
  /** The Psi export a tag names, or null. */
  exportOf(tag: string): string | null;
}

type Item = { kind: "element"; tag: string } | { kind: "text" } | { kind: "computed" };

/** What a slot holds, looking through fragments. A loop: fragments can be
 * thousands of levels deep (D205). */
function itemsOf(nodes: AnyNode[]): Item[] {
  const out: Item[] = [];
  const stack = [...nodes].reverse();
  while (stack.length > 0) {
    const n = stack.pop()!;
    if (n.type === "JSXText") {
      if ((n.value as string).trim()) out.push({ kind: "text" });
    } else if (n.type === "JSXElement") {
      const tag = tagOf((n.openingElement as AnyNode).name as AnyNode);
      out.push(tag ? { kind: "element", tag } : { kind: "computed" });
    } else if (n.type === "JSXFragment") {
      stack.push(...[...(n.children as AnyNode[])].reverse());
    } else if (n.type === "JSXExpressionContainer") {
      const e = n.expression as AnyNode;
      if (e.type === "JSXEmptyExpression") continue;
      // `{" "}`, which a formatter writes at a line's end, is a space (D216).
      const blank = e.type === "StringLiteral" ? (e.value as string) : e.type === "TemplateLiteral" && (e.expressions as AnyNode[]).length === 0 ? (((e.quasis as AnyNode[])[0].value as { cooked?: string }).cooked ?? "x") : "x";
      if (blank.trim() === "") continue;
      if (e.type === "StringLiteral" || e.type === "NumericLiteral" || e.type === "TemplateLiteral") out.push({ kind: "text" });
      else if (e.type === "JSXElement" || e.type === "JSXFragment") stack.push(e);
      else out.push({ kind: "computed" });
    } else {
      out.push({ kind: "computed" });
    }
  }
  return out;
}

/** "1..*" or "2..2" as the least and the most (D216); the most is null when
 * there is none. What cannot be read sets no limit. */
function bounds(cardinality: string): [number, number | null] {
  const m = /^(\d+)\.\.(\d+|\*)$/.exec(cardinality);
  return m ? [Number(m[1]), m[2] === "*" ? null : Number(m[2])] : [0, null];
}

export function checkSlots(el: Element, index: CheckIndex, ctx: RuleContext): void {
  const c = el.component;
  for (const slot of c.slots) {
    const label = slot.name === "body" ? `\`${c.name}\`'s children` : `\`${c.name}\`'s \`${slot.name}\``;
    let items: Item[];
    if (slot.name === "body") {
      items = itemsOf(el.children);
    } else {
      const attr = el.attrs.find((a) => a.name === slot.name);
      if (!attr) {
        items = [];
      } else if (attr.value.kind === "jsx") {
        items = itemsOf([attr.value.node]);
      } else if (attr.value.kind === "literal") {
        items = [{ kind: "text" }];
      } else {
        items = [{ kind: "computed" }];
      }
    }
    if (items.some((i) => i.kind === "computed")) {
      ctx.report.skipped.push(
        `computed ${slot.name === "body" ? "children" : `\`${slot.name}\``} of \`${c.name}\` at ${ctx.where(el.node)}`,
      );
      continue;
    }

    const accepts = [
      ...(slot.accepts.components ?? []),
      ...(slot.accepts.contracts ?? []).flatMap((k) => index.contracts[k] ?? []),
    ];
    if (accepts.length > 0) {
      const allowed = new Set(accepts);
      for (const item of items) {
        if (item.kind === "text") continue; // text is always accepted (D45, patterns.ts); cardinality still counts it
        const name = item.kind === "element" ? ctx.exportOf(item.tag) : null;
        if (name && allowed.has(name)) continue;
        const got = item.kind === "element" ? `<${clip(item.tag)}>` : "a computed value";
        ctx.find(el.node, "slot", () => `${label} take${slot.name === "body" ? "" : "s"} ${[...allowed].join(", ")}; got ${got}.`);
      }
    }

    if (el.spread) continue; // a spread may supply children or the prop
    const [min, max] = bounds(slot.cardinality);
    const requiredProp = c.props.some((p) => p.name === (slot.name === "body" ? "children" : slot.name) && p.required);
    // With nothing in it, missing-required says so.
    if (items.length === 0 && requiredProp) continue;
    if (min > 1 && min === max) {
      // An exact count reads as one (D216), not as "at least 2" and "at most 2".
      if (items.length !== min) {
        ctx.find(el.node, "slot", () => `${label} need${slot.name === "body" ? "" : "s"} exactly ${min}; got ${items.length}.`);
      }
      continue;
    }
    if (items.length < min) {
      const what = slot.name === "body" ? (min === 1 ? "child" : "children") : min === 1 ? "element" : "elements";
      ctx.find(el.node, "slot", () => `${label} need${slot.name === "body" ? "" : "s"} at least ${min} ${what}${items.length > 0 ? `; got ${items.length}` : ""}.`);
    }
    if (max !== null && items.length > max) {
      ctx.find(el.node, "slot", () => `${label} take${slot.name === "body" ? "" : "s"} at most ${max}; got ${items.length}.`);
    }
  }
}

/** Whether a Field names the group of choices inside it (D191): it has a label
 * and is not a group. A spread or a computed `group` gets the benefit of the
 * doubt. */
function namesItsControl(attrs: Attr[], spread: boolean): boolean {
  const group = attrs.find((a) => a.name === "group")?.value;
  if (group?.kind === "literal" && group.value !== false) return false;
  return spread || attrs.some((a) => a.name === "label");
}

export function checkAccessibleName(el: Element, ctx: RuleContext): void {
  const rule = el.component.accessibleName;
  if (!rule || el.spread) return;
  const given = new Set(el.attrs.map((a) => a.name));
  // D191: with a value it is a radio group, which a Field names. As a Tabs' tab
  // list it takes nothing from one.
  if (el.component.name === "SegmentedControl" && el.inNamedField && given.has("value")) return;
  if (rule.oneOf.some((a) => given.has(a))) return;
  // A required naming prop is already reported by missing-required.
  if (el.component.props.some((p) => p.required && rule.oneOf.includes(p.name))) return;
  ctx.find(
    el.node,
    "accessible-name",
    () => `\`${el.component.name}\` needs an accessible name: pass ${rule.oneOf.map((a) => `\`${a}\``).join(" or ")}.`,
  );
}

/** `x={undefined}` and `x={null}`: the attribute is not there. */
function isNothing(attribute: AnyNode): boolean {
  const e = (attribute.value as AnyNode | null)?.expression as AnyNode | undefined;
  return e?.type === "NullLiteral" || (e?.type === "Identifier" && e.name === "undefined");
}

/** D205: an icon is `aria-hidden` unless told otherwise, so a name on one is
 * never read. A spread or a computed `aria-hidden` may say otherwise. */
function checkHiddenIcon(el: Element, ctx: RuleContext): void {
  if (el.spread) return;
  const label = el.attrs.find((a) => a.name === "aria-label" || a.name === "aria-labelledby");
  if (!label || (label.value.kind === "literal" && label.value.value === "") || isNothing(label.node)) return;
  const hidden = el.attrs.find((a) => a.name === "aria-hidden")?.value;
  if (hidden && !(hidden.kind === "literal" && (hidden.value === true || hidden.value === "true"))) return;
  ctx.find(
    label.node,
    "accessible-name",
    () =>
      `\`${el.component.name}\` is \`aria-hidden\`, so its \`${label.name}\` is never read: name the control around it, or add \`aria-hidden={false}\` and \`role="img"\`.`,
  );
}

/** What to say about a name its package does not export (D205): the package
 * that does export it, or the nearest name in any of them, its own first. */
function unknownExport(name: string, source: string, packages: Record<string, string[]>): string {
  const says = `\`${clip(name)}\` is not exported by ${source}`;
  const owner = Object.keys(packages).find((p) => packages[p].includes(name));
  if (owner) return `${says}: import it from ${owner}.`;
  let best: { near: string; from: string; far: number } | null = null;
  for (const from of [source, ...Object.keys(packages).filter((p) => p !== source)]) {
    const near = nearest(name, packages[from]);
    if (!near) continue;
    const far = distance(name.toLowerCase(), near.toLowerCase());
    if (!best || far < best.far) best = { near, from, far };
  }
  if (!best) return `${says}.`;
  return `${says}; did you mean \`${best.near}\`${best.from === source ? "" : ` from ${best.from}`}?`;
}

export const emptyReport = (): Report => ({ findings: [], checked: new Map(), notChecked: new Map(), skipped: [] });

export function runCheck(code: string, index: CheckIndex): Report {
  const report = emptyReport();
  const parsed = parseSource(code);
  if (!parsed.ok) {
    report.findings.push({ line: parsed.line, column: parsed.column, rule: "parse", message: () => clip(parsed.message, 300) });
    return report;
  }
  const { ast, shift } = parsed;
  const at = (n: AnyNode) => position(n, shift);
  const find = (n: AnyNode, rule: Rule, message: () => string) => report.findings.push({ ...at(n), rule, message });
  const where = (n: AnyNode) => `${at(n).line}:${at(n).column}`;

  // D145: an icon is checked like a component whose props every icon shares.
  const icons = new Set(index.icons.names);
  const iconEntries: ComponentEntry[] = index.icons.names.map((name) => ({
    name,
    package: REACT,
    description: "",
    props: index.icons.props,
    slots: [],
    attributes: index.icons.attributes,
    attributeSet: index.icons.attributeSet,
    accessibleName: null,
    doc: "",
  }));
  const components = new Map([...index.components, ...iconEntries].map((c) => [c.name, c]));
  // D166: each Psi package with its exports; an older index knows only react's.
  const packages: Record<string, string[]> = index.packages ?? { [REACT]: index.exports };
  const exported = new Set(Object.values(packages).flat());
  const isPsi = (source: unknown): source is string => typeof source === "string" && Object.hasOwn(packages, source);

  // Imports from Psi: local name → exported name.
  const psiLocals = new Map<string, string>();
  /** The Psi packages this file imports from, in order of first import. */
  const psiSources = new Set<string>();
  const otherLocals = new Set<string>();
  const sources = createDataSources(isPsi);
  walk(ast, null as Place, (n, place) => {
    const inside = sources.visit(n, place);
    if (n.type !== "ImportDeclaration") return inside;
    const source = (n.source as AnyNode).value;
    const fromPsi = isPsi(source);
    if (fromPsi) psiSources.add(source);
    for (const spec of n.specifiers as AnyNode[]) {
      const local = (spec.local as AnyNode).name as string;
      if (!fromPsi) {
        otherLocals.add(local);
        continue;
      }
      if (spec.type !== "ImportSpecifier") continue;
      const imported = spec.imported as AnyNode;
      const name = (imported.name ?? imported.value) as string;
      if (!packages[source].includes(name)) {
        find(imported, "unknown-export", () => unknownExport(name, source, packages));
        // Another Psi package's export is still checked as what it is (D205).
        if (!exported.has(name)) continue;
      }
      psiLocals.set(local, name);
    }
    return inside;
  });
  const hasPsiImport = psiLocals.size > 0;
  const notImported = `not imported from ${[...psiSources].join(" or ")}`;

  /** The Psi export a tag names, or why it is not one (null for an HTML element). */
  function resolve(tag: string): { name: string } | { name: null; why: string | null } {
    if (/^[a-z]/.test(tag)) return { name: null, why: null };
    if (tag.includes(".")) return { name: null, why: "member expression" };
    if (otherLocals.has(tag)) return { name: null, why: hasPsiImport ? notImported : "imported from elsewhere" };
    // A parameter or a variable may be the one this tag means, imported or not (D205).
    if (sources.bindings(tag) > (psiLocals.has(tag) ? 1 : 0)) return { name: null, why: "defined in this file" };
    const name = hasPsiImport ? psiLocals.get(tag) : components.has(tag) ? tag : undefined;
    if (name !== undefined) return { name };
    return { name: null, why: hasPsiImport ? notImported : exported.has(tag) ? NO_ENTRY : "not a Psi export" };
  }

  /** The Psi component a tag names, or null (recording why in notChecked). */
  function componentFor(tag: string): ComponentEntry | null {
    const found = resolve(tag);
    const component = found.name === null ? undefined : components.get(found.name);
    if (component) return component;
    const why = found.name === null ? found.why : NO_ENTRY;
    if (why !== null) report.notChecked.set(tag, why);
    return null;
  }

  const ctx: RuleContext = { find, where, report, exportOf: (tag) => resolve(tag).name };

  const elements: Element[] = [];
  /** A Field's opening tag → what holds around the Field: its own attributes are not inside it. */
  const around = new Map<AnyNode, boolean>();
  // The value handed down is whether the nearest Field names its control.
  walk(ast, false, (n, inNamedField) => {
    if (n.type === "JSXOpeningElement") return around.get(n) ?? inNamedField;
    if (n.type !== "JSXElement") return inNamedField;
    const opening = n.openingElement as AnyNode;
    const tag = tagOf(opening.name as AnyNode);
    const component = tag ? componentFor(tag) : null;
    if (!component) return inNamedField;
    const attrs: Attr[] = [];
    let spread = false;
    for (const a of opening.attributes as AnyNode[]) {
      if (a.type === "JSXSpreadAttribute") {
        spread = true;
        continue;
      }
      const nameNode = a.name as AnyNode;
      if (nameNode.type !== "JSXIdentifier") continue; // namespaced, e.g. xlink:href
      attrs.push({ name: nameNode.name as string, value: valueOf(a.value as AnyNode | null), node: a });
    }
    elements.push({ component, inNamedField, node: opening, attrs, spread, children: n.children as AnyNode[] });
    report.checked.set(component.name, (report.checked.get(component.name) ?? 0) + 1);
    if (component.name !== "Field") return inNamedField;
    around.set(opening, inNamedField);
    return namesItsControl(attrs, spread);
  });

  /** `; did you mean …?`, and whose prop it is when another component has it (D145). */
  function unknownProp(c: ComponentEntry, name: string, passThrough: Set<string>): string {
    const near = hint(name, c.props.map((p) => p.name), [...passThrough]);
    const owners = index.components.filter((o) => o.name !== c.name && o.props.some((p) => p.name === name)).map((o) => `\`${o.name}\``);
    const whose =
      owners.length === 0
        ? ""
        : owners.length === 1
          ? ` (it is ${owners[0]}'s)`
          : ` (it is a prop of ${owners.slice(0, 3).join(", ")}${owners.length > 3 ? ", …" : ""})`;
    return `\`${c.name}\` has no prop \`${clip(name)}\`${whose}${near ? `; did you mean \`${near}\`?` : "."}`;
  }

  const checkData = createDataCheck(index.types ?? [], sources, ctx);
  for (const el of elements) {
    const c = el.component;
    if (el.spread) report.skipped.push(`a spread on \`${c.name}\` at ${where(el.node)}`);
    const declared = new Map(c.props.map((p) => [p.name, p]));
    const passThrough = new Set(c.attributeSet === null ? [] : index.attributeSets[c.attributeSet]);

    for (const attr of el.attrs) {
      const prop = declared.get(attr.name);
      if (!prop) {
        if (attr.name.startsWith("aria-") || attr.name.startsWith("data-")) {
          // D205: TypeScript accepts any name with a hyphen, so nothing else says
          // that it goes nowhere. An older index does not know: silent.
          if (c.forwardsRest !== false) continue;
          find(attr.node, "unknown-prop", () => {
            const near = hint(attr.name, [...declared.keys()], []);
            return `\`${c.name}\` does not pass \`${clip(attr.name)}\` on, so it is lost${near ? `; did you mean \`${near}\`?` : "."}`;
          });
        } else if (!ALWAYS_ALLOWED.has(attr.name) && !passThrough.has(attr.name)) {
          find(attr.node, "unknown-prop", () => unknownProp(c, attr.name, passThrough));
        }
        continue;
      }
      if (checkData.attribute(c.name, attr, prop.type)) continue;
      const union = literalUnion(prop.type);
      if (attr.value.kind === "computed") {
        if (union !== null) report.skipped.push(`a computed \`${attr.name}\` on \`${c.name}\` at ${where(attr.node)}`);
        continue;
      }
      if (union === null || attr.value.kind !== "literal") continue;
      const value = attr.value.value;
      if (!union.some((member) => member === value)) {
        find(attr.node, "invalid-value", () => `\`${attr.name}\` on \`${c.name}\` is ${show(value)}; it takes ${union.map(show).join(" | ")}.`);
      }
    }

    if (!el.spread) {
      const given = new Set(el.attrs.map((a) => a.name));
      const hasChildren = el.children.some(
        (ch) => !(ch.type === "JSXText" && !(ch.value as string).trim()) && !(ch.type === "JSXExpressionContainer" && (ch.expression as AnyNode).type === "JSXEmptyExpression"),
      );
      for (const p of c.props) {
        if (!p.required || given.has(p.name)) continue;
        if (p.name === "children" && hasChildren) continue;
        find(el.node, "missing-required", () => `\`${c.name}\` needs \`${p.name}\`.`);
      }
    }

    checkData.columns(el);
    checkSlots(el, index, ctx);
    checkAccessibleName(el, ctx);
    if (icons.has(c.name)) checkHiddenIcon(el, ctx);
  }

  return report;
}
