import ts from "typescript";
import { someNode, type Pattern } from "./patterns.js";

/** D169: where a hand-written preset module and its recipe disagree. Every node
 * in `compose` must have a tag in the module with all of the node's props, and
 * the same value where the recipe gives a literal; every package component and
 * icon the module imports must be in the recipe; every fixed word of `content`
 * must be in the module. The type check holds `inputs` to the module's props. */
export function recipeMismatches(pattern: Pattern): string[] {
  const module = pattern.module!;
  const out: string[] = [];

  const tags: { name: string; props: Map<string, string> }[] = [];
  const source = ts.createSourceFile(`${pattern.id}.tsx`, module, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const props = new Map<string, string>();
      for (const attribute of node.attributes.properties) {
        if (!ts.isJsxAttribute(attribute)) continue;
        const { initializer } = attribute;
        const value =
          initializer === undefined
            ? "true"
            : ts.isStringLiteral(initializer)
              ? initializer.text
              : ts.isJsxExpression(initializer)
                ? (initializer.expression?.getText() ?? "")
                : "";
        props.set(attribute.name.getText(), value);
      }
      tags.push({ name: node.tagName.getText(), props });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  const inRecipe = new Set((pattern.requires ?? []).map((r) => r.name));
  someNode(pattern.compose, (node) => {
    inRecipe.add(node.component);
    const props = Object.entries(node.props ?? {});
    const isLiteral = (v: unknown) => typeof v !== "object" && !(typeof v === "string" && v.startsWith("{"));
    const matches = tags.some(
      (tag) =>
        tag.name === node.component &&
        props.every(([key, value]) => tag.props.has(key) && (!isLiteral(value) || tag.props.get(key) === String(value))),
    );
    if (!matches) out.push(`no <${node.component}> with ${props.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(", ") || "no props"}`);
    return false;
  });

  const [, names = ""] = /^import \{ (.+) \} from "@handamade\/psi-react";$/m.exec(module) ?? [];
  const imported = names.split(", ").filter((n) => /^[A-Z]/.test(n));
  for (const name of imported) if (!inRecipe.has(name)) out.push(`the module uses ${name}, which the recipe does not list`);
  for (const name of inRecipe) if (!imported.includes(name)) out.push(`the recipe lists ${name}, which the module does not import`);

  const icons = new Set((pattern.requires ?? []).map((r) => r.content));
  for (const [key, value] of Object.entries(pattern.content)) {
    if (icons.has(key)) continue;
    // `[…]` marks the consumer's own words.
    for (const words of value.split(/\[[^\]]*\]/)) {
      if (!module.includes(words.trim())) out.push(`content "${key}": the module does not say "${words.trim()}"`);
    }
  }
  return out;
}
