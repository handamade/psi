import { nearest } from "../nearest.js";
import type { DataTypeEntry } from "../types.js";
import { clip, literalUnion, show } from "./literal.js";
import type { AnyNode } from "./parse.js";
import type { Attr, RuleContext } from "./rules.js";

/** D205: the object a prop such as a chart's `data` takes, checked against the
 * types the manifest states. Only what is written in the code can be judged:
 * an object in the attribute, or a `const` that is the only thing in the file
 * with its name. */

interface Source {
  node: AnyNode;
  annotation: AnyNode | null;
}

export interface DataSources {
  /** Called for every node of the file. */
  visit(n: AnyNode): void;
  /** The value of a name, when nothing else in the file can give it another. */
  valueOf(name: string): Source | null;
}

const FUNCTIONS = new Set([
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunctionExpression",
  "ObjectMethod",
  "ClassMethod",
  "ClassPrivateMethod",
]);
const NAMED = new Set(["FunctionDeclaration", "FunctionExpression", "ClassDeclaration", "ClassExpression", "TSEnumDeclaration", "TSModuleDeclaration"]);
const SPECIFIERS = new Set(["ImportSpecifier", "ImportDefaultSpecifier", "ImportNamespaceSpecifier"]);

export function createDataSources(): DataSources {
  const bound = new Map<string, number>();
  const consts = new Map<string, Source>();
  /** Names whose object is changed after it is written: `data.rows = …`. */
  const changed = new Set<string>();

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

  return {
    visit(n) {
      if (FUNCTIONS.has(n.type)) (n.params as unknown[]).forEach(bind);
      if (NAMED.has(n.type)) bind(n.id);
      if (n.type === "CatchClause") bind(n.param);
      if (SPECIFIERS.has(n.type)) bind(n.local);
      if (n.type === "VariableDeclaration") {
        for (const d of n.declarations as AnyNode[]) {
          bind(d.id);
          const id = d.id as AnyNode;
          if (n.kind !== "const" || id.type !== "Identifier" || !d.init) continue;
          const annotation = id.typeAnnotation as AnyNode | undefined;
          consts.set(id.name as string, { node: d.init as AnyNode, annotation: (annotation?.typeAnnotation as AnyNode) ?? null });
        }
      }
      if (n.type === "AssignmentExpression" || n.type === "UpdateExpression") {
        let target = (n.left ?? n.argument) as AnyNode;
        while (target.type === "MemberExpression") target = target.object as AnyNode;
        if (target.type === "Identifier") changed.add(target.name as string);
      }
    },
    valueOf(name) {
      return bound.get(name) === 1 && !changed.has(name) ? (consts.get(name) ?? null) : null;
    },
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

/** Checks an attribute whose prop takes one of `types`. False when it does not,
 * so the caller's own rules apply. */
export function createDataCheck(types: DataTypeEntry[], sources: DataSources, ctx: RuleContext) {
  const byName = new Map(types.map((t) => [t.name, t]));
  /** Objects already checked: two charts can draw the same `const`. */
  const seen = new Set<AnyNode>();

  /** The node a value is written as, behind `as`, `satisfies` and a `const`'s
   * name. `exact`: TypeScript refuses an unknown field in it. */
  function written(node: AnyNode, type: string, exact: boolean): { node: AnyNode; exact: boolean } {
    const names = new Set<string>();
    let n = node;
    let satisfied = false;
    for (;;) {
      if (n.type === "TSSatisfiesExpression") {
        if (typeName(n.typeAnnotation as AnyNode) === type) satisfied = true;
        n = n.expression as AnyNode;
      } else if (n.type === "TSAsExpression") {
        // `as const` keeps the check; any other `as` lets an unknown field through.
        if (typeName(n.typeAnnotation as AnyNode) !== "const") exact = false;
        n = n.expression as AnyNode;
      } else if (n.type === "Identifier" && !names.has(n.name as string)) {
        names.add(n.name as string);
        const source = sources.valueOf(n.name as string);
        if (!source) break;
        exact = typeName(source.annotation) === type;
        n = source.node;
      } else {
        break;
      }
    }
    return { node: n, exact: exact || satisfied };
  }

  /** `label`: what to call it in the skipped list. */
  function check(value: AnyNode, type: string, exact: boolean, label: string, on: AnyNode): void {
    const array = type.endsWith("[]");
    const entry = byName.get(array ? type.slice(0, -2) : type);
    if (!entry) {
      const allowed = literalUnion(type);
      const { node } = written(value, type, exact);
      if (allowed === null || !LITERALS.has(node.type)) return;
      const given = node.value as string | number | boolean;
      if (!allowed.some((a) => a === given)) {
        ctx.find(on, "invalid-value", () => `${label} is ${show(given)}; it takes ${allowed.map(show).join(" | ")}.`);
      }
      return;
    }

    const found = written(value, type, exact);
    if (array && found.node.type === "ArrayExpression") {
      for (const item of found.node.elements as Array<AnyNode | null>) {
        if (item && item.type !== "SpreadElement") check(item, entry.name, found.exact, `a \`${entry.name}\``, item);
      }
      return;
    }
    if (found.node.type === "ArrayExpression") {
      const required = entry.fields.filter((f) => f.required).map((f) => `\`${f.name}\``);
      ctx.find(on, "invalid-value", () => `${label} is an array; it takes a \`${entry.name}\`, an object with ${required.join(" and ")}.`);
      return;
    }
    if (array || found.node.type !== "ObjectExpression") {
      ctx.report.skipped.push(`${label.startsWith("a ") ? label : `a computed ${label}`} at ${ctx.where(on)}`);
      return;
    }
    if (seen.has(found.node)) return;
    seen.add(found.node);

    const fields = new Map(entry.fields.map((f) => [f.name, f]));
    const given = new Set<string>();
    let open = false; // a spread or a computed key may give any field
    for (const p of found.node.properties as AnyNode[]) {
      const key = p.key as AnyNode | undefined;
      const name = !key || p.computed ? null : key.type === "Identifier" ? (key.name as string) : key.type === "StringLiteral" ? (key.value as string) : null;
      if (name === null) {
        open = true;
        continue;
      }
      given.add(name);
      const field = fields.get(name);
      if (field) {
        if (p.type === "ObjectProperty") check(p.value as AnyNode, field.type, found.exact, `\`${name}\` in a \`${entry.name}\``, p);
      } else if (found.exact) {
        ctx.find(p, "unknown-field", () => {
          const near = nearest(name, [...fields.keys()]);
          return `\`${entry.name}\` has no field \`${clip(name)}\`${near ? `; did you mean \`${near}\`?` : `. It takes ${[...fields.keys()].map((f) => `\`${f}\``).join(", ")}.`}`;
        });
      }
    }
    if (open) return;
    for (const f of entry.fields) {
      if (f.required && !given.has(f.name)) {
        ctx.find(found.node, "missing-required", () => `A \`${entry.name}\` needs \`${f.name}\`.`);
      }
    }
  }

  return (component: string, attr: Attr, type: string): boolean => {
    if (!byName.has(type)) return false;
    const container = attr.node.value as AnyNode | null;
    if (container?.type !== "JSXExpressionContainer") return true;
    check(container.expression as AnyNode, type, true, `\`${attr.name}\` on \`${component}\``, attr.node);
    return true;
  };
}
