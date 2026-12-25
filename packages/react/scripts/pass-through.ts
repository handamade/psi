import { readFileSync } from "node:fs";
import ts from "typescript";

/** Whether a component hands on the attributes it does not name (D205), read
 * from its source: it collects them in a rest element (`...rest`) and spreads
 * that. Its type cannot say: Menu's lists no native attribute, and yet it
 * spreads the rest, so `data-*` arrives; MenuRadioGroup collects a rest and
 * reads two names off it, so nothing else does.
 *
 * null: the code does something else with them. Tooltip picks the `aria-*` ones
 * out. Nobody should claim either way.
 *
 * Used by this package's and psi-charts' emit-manifest and emit-docs. No side
 * effects on import. */
export function forwardsRest(file: string, name: string): boolean | null {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let component: ts.FunctionDeclaration | undefined;
  source.forEachChild((n) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === name && n.body) component = n;
  });
  if (!component) throw new Error(`pass-through: ${file} has no \`function ${name}\`; teach forwardsRest its new shape`);
  const param = component.parameters[0]?.name;
  if (!param) return false;
  const body = component.body!;
  /** The name a pattern gives to what it does not list. */
  const restOf = (pattern: ts.BindingName): string | undefined => {
    if (!ts.isObjectBindingPattern(pattern)) return undefined;
    const rest = pattern.elements.find((e) => e.dotDotDotToken)?.name;
    return rest && ts.isIdentifier(rest) ? rest.text : undefined;
  };
  /** Every use of a variable in the body. */
  const usesOf = (variable: string): ts.Identifier[] => {
    const out: ts.Identifier[] = [];
    const visit = (n: ts.Node): void => {
      if (ts.isIdentifier(n) && n.text === variable) {
        const named =
          (ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) ||
          (ts.isPropertyAssignment(n.parent) && n.parent.name === n) ||
          (ts.isJsxAttribute(n.parent) && n.parent.name === n) ||
          ts.isBindingElement(n.parent);
        if (!named) out.push(n);
      }
      n.forEachChild(visit);
    };
    visit(body);
    return out;
  };
  const spread = (n: ts.Identifier) => ts.isJsxSpreadAttribute(n.parent) || ts.isSpreadAssignment(n.parent);
  /** `rest.x` and `rest["x"]` read one name, so the others go nowhere. */
  const readsOne = (n: ts.Identifier) =>
    (ts.isPropertyAccessExpression(n.parent) || ts.isElementAccessExpression(n.parent)) && n.parent.expression === n;
  const handedOn = (variable: string): boolean | null => {
    const uses = usesOf(variable);
    if (uses.some(spread)) return true;
    return uses.every(readsOne) ? false : null;
  };

  if (!ts.isIdentifier(param)) {
    const rest = restOf(param);
    return rest === undefined ? false : handedOn(rest);
  }
  const uses = usesOf(param.text);
  if (uses.some(spread)) return true;
  for (const n of uses) {
    if (!ts.isVariableDeclaration(n.parent) || n.parent.initializer !== n) continue;
    const rest = restOf(n.parent.name);
    const handed = rest === undefined ? false : handedOn(rest);
    if (handed !== false) return handed;
  }
  // The whole props object given to a function that reads it (BarChart's
  // `tableKeys(props)`) reaches no element; given to one that makes an element,
  // it may.
  const makesElement = (n: ts.Node): boolean =>
    ts.isCallExpression(n) && /(^|\.)(create|clone)Element$/.test(n.expression.getText(source));
  const inElement = (n: ts.Node): boolean => n !== body && (makesElement(n) || inElement(n.parent));
  return uses.some((n) => !readsOne(n) && inElement(n)) ? null : false;
}

/** The attributes worth naming as an example, the most asked for first. */
const EXAMPLES = ["onClick", "disabled", "name", "href", "id", "style", "title"];

/** The line under a props table: what happens to an attribute it does not
 * list. `attributes` is the React interface the props extend, `set` the names
 * that come from it, `listed` those the page has a row for already (D208).
 * Empty when the code does not say. */
export function passThroughLine(forwards: boolean | null, attributes: string | null, set: string[], listed: string[] = []): string {
  if (forwards === null) return "";
  if (!forwards) {
    return "An attribute that is not in this table does not reach the page, `data-*` and `aria-*` included.";
  }
  if (!attributes || !EXAMPLES.some((n) => set.includes(n))) {
    return "Any other `data-*` or `aria-*` attribute reaches its element. Other native props are not in its type.";
  }
  const examples = EXAMPLES.filter((n) => set.includes(n) && !listed.includes(n)).slice(0, 4).map((n) => `\`${n}\``);
  if (examples.length === 0) return `Every other \`${attributes}\` prop reaches its element too, and so does any \`data-*\` or \`aria-*\`.`;
  const list = examples.length === 1 ? examples[0] : `${examples.slice(0, -1).join(", ")} and ${examples[examples.length - 1]}`;
  return `Every other \`${attributes}\` prop reaches its element too, such as ${list}, and so does any \`data-*\` or \`aria-*\`.`;
}

/** Throws when a component's type promises native attributes that its code drops. */
export function assertPassThrough(name: string, forwards: boolean | null, set: string[]): void {
  if (forwards === false && set.length > 0) {
    throw new Error(`emit-manifest: ${name}'s props type takes native attributes (${set.slice(0, 3).join(", ")}, …), but its code passes none on; spread the rest onto its element`);
  }
}
