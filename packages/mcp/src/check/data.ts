import { nearest } from "../nearest.js";
import type { DataTypeEntry } from "../types.js";
import { clip, literalUnion, show } from "./literal.js";
import type { AnyNode } from "./parse.js";
import type { Attr, Element, RuleContext } from "./rules.js";

/** D205: the object a prop such as a chart's `data` takes, checked against the
 * types the manifest states. Only what is written in the code can be judged:
 * an object in the attribute, or a `const` that nothing in the file can have
 * changed. A wrong finding costs more than a missed one, so any other use of
 * the name, `fill(data)` or `data.rows`, puts it out of reach. */

interface Source {
  node: AnyNode;
  annotation: AnyNode | null;
}

/** Where a node stands, for a name found there: in an attribute or an element's
 * children, which only read it; in the value of the variable `held`, which may
 * be used to change it; or anywhere else (null). */
export type Place = "read" | { held: string } | null;

export interface DataSources {
  /** Called for every node of the file, with its place. Returns its children's. */
  visit(n: AnyNode, place: Place): Place;
  /** The value of a name, when nothing in the file can give it another. */
  valueOf(name: string): Source | null;
  /** How often the file binds a name: imports, variables, parameters. */
  bindings(name: string): number;
  /** Whether a type's name is another type's here: the file's own, or a library's. */
  isOther(type: string): boolean;
}

const FUNCTIONS = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "ObjectMethod",
  "ClassMethod",
  "ClassPrivateMethod",
]);
/** What gives a type its name. An interface or an alias is no value, so it binds none. */
const TYPES = new Set(["TSInterfaceDeclaration", "TSTypeAliasDeclaration", "ClassDeclaration", "TSEnumDeclaration", "TSImportEqualsDeclaration"]);
const CASTS_AWAY = new Set(["TSAnyKeyword", "TSUnknownKeyword"]);
const NAMED = new Set(["FunctionDeclaration", "FunctionExpression", "ClassDeclaration", "ClassExpression", "TSEnumDeclaration", "TSModuleDeclaration", "TSImportEqualsDeclaration"]);
/** Nodes that hold a value as it is: what is inside stands where they stand. */
const HOLDS = new Set([
  "ObjectExpression",
  "ObjectProperty",
  "ArrayExpression",
  "SpreadElement",
  "ConditionalExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
  "TSNonNullExpression",
]);

export function createDataSources(isPsi: (source: unknown) => boolean): DataSources {
  const bound = new Map<string, number>();
  const consts = new Map<string, Source>();
  /** Names used where they may be changed, and what each variable holds. */
  const reached = new Set<string>();
  const holds = new Map<string, Set<string>>();
  const otherTypes = new Set<string>();
  /** Identifiers that are no use of a variable: a key, a property, a declared name. */
  const labels = new Set<unknown>();
  let spread = false;

  /** Counts every name a pattern binds. */
  function bind(pattern: unknown): void {
    const stack = [pattern];
    while (stack.length > 0) {
      const p = stack.pop() as AnyNode | null | undefined;
      if (!p) continue;
      if (p.type === "Identifier") bound.set(p.name as string, (bound.get(p.name as string) ?? 0) + 1);
      else if (p.type === "ObjectPattern") for (const q of p.properties as AnyNode[]) stack.push(q.type === "RestElement" ? q : q.value);
      else if (p.type === "ArrayPattern") stack.push(...(p.elements as unknown[]));
      else if (p.type === "AssignmentPattern") stack.push(p.left);
      else if (p.type === "RestElement") stack.push(p.argument);
      else if (p.type === "TSParameterProperty") stack.push(p.parameter);
    }
  }

  function declare(n: AnyNode): Place {
    const id = n.id as AnyNode;
    bind(id);
    if (id.type !== "Identifier") return null;
    labels.add(id);
    return { held: id.name as string };
  }

  /** What can be changed through one name can be changed through what holds it. */
  function spreadReach(): void {
    if (spread) return;
    spread = true;
    const stack = [...reached, ...[...holds.keys()].filter((name) => bound.get(name) !== 1 || !consts.has(name))];
    while (stack.length > 0) {
      for (const held of holds.get(stack.pop()!) ?? []) {
        if (reached.has(held)) continue;
        reached.add(held);
        stack.push(held);
      }
    }
  }

  return {
    visit(n, place) {
      if (FUNCTIONS.has(n.type)) (n.params as unknown[]).forEach(bind);
      if (NAMED.has(n.type)) bind(n.id);
      if (n.type === "CatchClause") bind(n.param);
      if (TYPES.has(n.type) && n.id) otherTypes.add((n.id as AnyNode).name as string);
      if (n.type === "TSTypeParameter") otherTypes.add(typeof n.name === "string" ? n.name : ((n.name as AnyNode).name as string));
      if (n.type === "ImportDeclaration") {
        const fromPsi = isPsi((n.source as AnyNode).value);
        for (const s of n.specifiers as AnyNode[]) {
          const local = s.local as AnyNode;
          const imported = s.imported as AnyNode | undefined;
          bind(local);
          if (!fromPsi || (imported?.name ?? imported?.value) !== local.name) otherTypes.add(local.name as string);
        }
        return null;
      }
      if (n.type === "VariableDeclaration" && n.kind === "const") {
        for (const d of n.declarations as AnyNode[]) {
          const id = d.id as AnyNode;
          if (id.type !== "Identifier" || !d.init) continue;
          const annotation = id.typeAnnotation as AnyNode | undefined;
          consts.set(id.name as string, { node: d.init as AnyNode, annotation: (annotation?.typeAnnotation as AnyNode) ?? null });
        }
      }
      if (n.type === "VariableDeclarator") return declare(n);
      if (n.computed !== true) {
        if (n.key) labels.add(n.key);
        if (n.property) labels.add(n.property);
      }
      if (n.type === "Identifier" && !labels.has(n)) {
        const name = n.name as string;
        if (place === null) reached.add(name);
        else if (place !== "read") holds.set(place.held, (holds.get(place.held) ?? new Set()).add(name));
      }
      if (n.type === "JSXExpressionContainer") return "read";
      return HOLDS.has(n.type) ? place : null;
    },
    valueOf(name) {
      spreadReach();
      return bound.get(name) === 1 && !reached.has(name) ? (consts.get(name) ?? null) : null;
    },
    bindings: (name) => bound.get(name) ?? 0,
    isOther: (type) => otherTypes.has(type),
  };
}

/** The type a TypeScript annotation names, as the manifest writes it: `TypedTable`, `Column[]`. */
function typeName(t: AnyNode | null): string | null {
  if (!t) return null;
  if (t.type === "TSArrayType") {
    const of = typeName(t.elementType as AnyNode);
    return of && `${of}[]`;
  }
  if (t.type !== "TSTypeReference") return null;
  const name = t.typeName as AnyNode;
  return name.type === "Identifier" ? (name.name as string) : null;
}

const LITERALS = new Set(["StringLiteral", "NumericLiteral", "BooleanLiteral"]);

/** A value that is written out and is no object: what to call it. */
function plain(n: AnyNode): string | null {
  if (LITERALS.has(n.type)) return show(n.value as string | number | boolean);
  if (n.type === "NullLiteral") return "null";
  if (n.type === "ArrayExpression") return "an array";
  return n.type === "ObjectExpression" ? "an object" : null;
}
const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);

/** The chart props whose value is a column's key, or a list of them (D216). A
 * test holds this list to the charts' own descriptions. */
export const COLUMN_PROPS = new Set(["x", "y", "field", "series", "other", "compare", "keys", "open", "high", "low", "close"]);
/** The type of the data those props look in. */
const TABLE = "TypedTable";

/** An object's field when the object is written out: undefined when it has
 * none, null when a spread or a computed key may give it one. */
function fieldOf(object: AnyNode, name: string): AnyNode | null | undefined {
  let found: AnyNode | undefined;
  for (const p of object.properties as AnyNode[]) {
    if (p.type !== "ObjectProperty" || p.computed === true) return null;
    const key = p.key as AnyNode;
    if ((key.type === "Identifier" ? key.name : key.value) === name) found = p.value as AnyNode;
  }
  return found;
}

/** `attribute` checks one whose prop takes one of `types`: false when it does
 * not, so the caller's own rules apply. `columns` checks an element's props
 * that name a column of its data (D216). */
export function createDataCheck(types: DataTypeEntry[], sources: DataSources, ctx: RuleContext) {
  const byName = new Map(types.map((t) => [t.name, t]));
  interface Written {
    node: AnyNode;
    /** TypeScript refuses an unknown field in it. */
    exact: boolean;
  }
  /** What a name leads to, by type and name. */
  const names = new Map<string, Written>();
  /** What was read already, by type: many charts, or many items, can share a `const`. */
  const seen = new Map<AnyNode, Set<string>>();

  /** Whether an annotation names `type`, and means Psi's. */
  const means = (annotation: AnyNode | null, type: string) =>
    typeName(annotation) === type && !sources.isOther(type.replace("[]", ""));

  /** The node a value is written as, behind `as`, `satisfies` and names. */
  function written(node: AnyNode, type: string, exact: boolean): Written {
    const onPath = new Set<string>();
    let found: Written = { node, exact };
    for (;;) {
      const n = found.node;
      if (n.type === "TSSatisfiesExpression") {
        found = { node: n.expression as AnyNode, exact: found.exact || means(n.typeAnnotation as AnyNode, type) };
      } else if (n.type === "TSAsExpression") {
        // `as any` and `as unknown` say that the check should not look.
        if (CASTS_AWAY.has((n.typeAnnotation as AnyNode).type)) break;
        // `as const` keeps the check; any other `as` lets an unknown field through.
        found = { node: n.expression as AnyNode, exact: found.exact && typeName(n.typeAnnotation as AnyNode) === "const" };
      } else if (n.type === "Identifier") {
        const key = `${type} ${n.name as string}`;
        const known = names.get(key);
        if (known) {
          found = known;
          break;
        }
        const source = onPath.has(key) ? null : sources.valueOf(n.name as string);
        if (!source) break;
        onPath.add(key);
        // A name's own type decides, whatever stands around its use.
        found = { node: source.node, exact: means(source.annotation, type) };
      } else {
        break;
      }
    }
    for (const key of onPath) names.set(key, found);
    return found;
  }

  /** `label`: what to call it in a finding and in the skipped list. */
  function check(value: AnyNode, type: string, exact: boolean, label: string, on: AnyNode): void {
    const array = type.endsWith("[]");
    const entry = byName.get(array ? type.slice(0, -2) : type);
    const { node, exact: closed } = written(value, type, exact);
    if (!entry) {
      const allowed = literalUnion(type);
      if (allowed === null || !LITERALS.has(node.type)) return;
      const given = node.value as string | number | boolean;
      if (!allowed.some((a) => a === given)) {
        ctx.find(on, "invalid-value", () => `${label} is ${show(given)}; it takes ${allowed.map(show).join(" | ")}.`);
      }
      return;
    }

    if (node.type !== (array ? "ArrayExpression" : "ObjectExpression")) {
      const given = plain(node);
      if (given === null) {
        ctx.report.skipped.push(`${label.startsWith("a ") ? label : `a computed ${label}`} at ${ctx.where(on)}`);
        return;
      }
      const required = entry.fields.filter((f) => f.required).map((f) => `\`${f.name}\``);
      const takes = array ? `an array of \`${entry.name}\` objects` : `an object with ${required.join(" and ")}`;
      ctx.find(on, "invalid-value", () => `${sentence(label)} is ${given}; it takes ${takes}.`);
      return;
    }
    const read = seen.get(node) ?? new Set();
    if (read.has(type)) return;
    seen.set(node, read.add(type));

    if (array) {
      for (const item of node.elements as Array<AnyNode | null>) {
        if (item && item.type !== "SpreadElement") check(item, entry.name, closed, `a \`${entry.name}\``, item);
      }
      return;
    }

    const fields = new Map(entry.fields.map((f) => [f.name, f]));
    const given = new Set<string>();
    let open = false; // a spread or a computed key may give any field
    for (const p of node.properties as AnyNode[]) {
      const key = p.key as AnyNode | undefined;
      const name = !key || p.computed ? null : key.type === "Identifier" ? (key.name as string) : key.type === "StringLiteral" ? (key.value as string) : null;
      if (name === null) {
        open = true;
        continue;
      }
      given.add(name);
      const field = fields.get(name);
      if (field) {
        if (p.type === "ObjectProperty") check(p.value as AnyNode, field.type, closed, `\`${name}\` in a \`${entry.name}\``, p);
      } else if (closed) {
        ctx.find(p, "unknown-field", () => {
          const near = nearest(name, [...fields.keys()]);
          return `\`${entry.name}\` has no field \`${clip(name)}\`${near ? `; did you mean \`${near}\`?` : `. It takes ${[...fields.keys()].map((f) => `\`${f}\``).join(", ")}.`}`;
        });
      }
    }
    if (open) return;
    for (const f of entry.fields) {
      if (f.required && !given.has(f.name)) {
        ctx.find(node, "missing-required", () => `A \`${entry.name}\` needs \`${f.name}\`.`);
      }
    }
  }

  /** The keys a table's columns have. Null when any of them cannot be read. */
  function keysOf(table: AnyNode): string[] | null {
    if (table.type !== "ObjectExpression") return null;
    const given = fieldOf(table, "columns");
    const columns = given && written(given, "Column[]", false).node;
    if (!columns || columns.type !== "ArrayExpression") return null;
    // Many charts can share one list of columns.
    if (!keysRead.has(columns)) keysRead.set(columns, readKeys(columns));
    return keysRead.get(columns)!;
  }

  const keysRead = new Map<AnyNode, string[] | null>();
  function readKeys(columns: AnyNode): string[] | null {
    const keys: string[] = [];
    for (const item of columns.elements as Array<AnyNode | null>) {
      const column = item && item.type !== "SpreadElement" ? written(item, "Column", false).node : null;
      const key = column?.type === "ObjectExpression" ? fieldOf(column, "key") : null;
      const name = key && written(key, "string", false).node;
      if (!name || name.type !== "StringLiteral") return null;
      keys.push(name.value as string);
    }
    // No columns at all is data that has not come yet, not a wrong name.
    return keys.length > 0 ? keys : null;
  }

  function attribute(component: string, attr: Attr, type: string): boolean {
    if (!byName.has(type)) return false;
    const container = attr.node.value as AnyNode | null;
    if (container?.type !== "JSXExpressionContainer") return true;
    check(container.expression as AnyNode, type, true, `\`${attr.name}\` on \`${component}\``, attr.node);
    return true;
  }

  function columns(el: Element): void {
    // A spread may bring other data, or another column.
    if (el.spread || !byName.has(TABLE)) return;
    const props = new Map(el.component.props.map((p) => [p.name, p.type]));
    const data = el.attrs.find((a) => props.get(a.name) === TABLE)?.node.value as AnyNode | null | undefined;
    if (data?.type !== "JSXExpressionContainer") return;
    const keys = keysOf(written(data.expression as AnyNode, TABLE, true).node);
    if (!keys) return;

    for (const attr of el.attrs) {
      if (!COLUMN_PROPS.has(attr.name) || !props.has(attr.name)) continue;
      const container = attr.node.value as AnyNode | null;
      const value = container?.type === "JSXExpressionContainer" ? written(container.expression as AnyNode, "names", false).node : container;
      const items = value?.type === "ArrayExpression" ? (value.elements as Array<AnyNode | null>) : [value];
      for (const item of items) {
        const node = item && item.type !== "SpreadElement" ? written(item, "string", false).node : null;
        if (node?.type !== "StringLiteral" || keys.includes(node.value as string)) continue;
        const name = node.value as string;
        // The charts read an empty one of these as none.
        if (name === "" && (attr.name === "compare" || attr.name === "other")) continue;
        ctx.find(attr.node, "unknown-column", () => {
          const near = nearest(name, keys);
          const has = `Its columns are ${keys.slice(0, 12).map((k) => `\`${clip(k)}\``).join(", ")}${keys.length > 12 ? ", …" : ""}.`;
          return `\`${attr.name}\` on \`${el.component.name}\` names \`${clip(name)}\`, which is no column of its data${near ? `; did you mean \`${clip(near)}\`?` : `. ${has}`}`;
        });
      }
    }
  }

  return { attribute, columns };
}
