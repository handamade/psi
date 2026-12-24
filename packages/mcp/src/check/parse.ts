import { parse, type ParserPlugin } from "@babel/parser";

/** The few node fields the check reads. @babel/types is not a dependency of
 * this package, so nodes are typed loosely and narrowed by `type`. */
export interface AnyNode {
  type: string;
  loc?: { start: { line: number; column: number } };
  [key: string]: unknown;
}

export type Parsed =
  | { ok: true; ast: AnyNode; shift: number }
  | { ok: false; message: string; line: number; column: number };

const OPTIONS = { sourceType: "module" as const, plugins: ["jsx", "typescript"] as ParserPlugin[] };

/** Text without its comments. A loop: a pattern would read the rest of the text
 * again for each comment that does not end. */
function withoutComments(text: string): string {
  const kept: string[] = [];
  let from = 0;
  while (from < text.length) {
    const at = text.indexOf("/", from);
    const next = at === -1 ? "" : text[at + 1];
    if (at === -1) break;
    if (next !== "/" && next !== "*") {
      kept.push(text.slice(from, at + 1));
      from = at + 1;
      continue;
    }
    kept.push(text.slice(from, at), " ");
    const end = next === "/" ? text.indexOf("\n", at) : text.indexOf("*/", at + 2);
    from = end === -1 ? text.length : next === "/" ? end : end + 2;
  }
  kept.push(text.slice(from));
  return kept.join("");
}

/** Whether a fragment put around the code turned statements into JSX text
 * (D205). What stands between sibling elements may be spaces, semicolons and
 * comments. Code that ends in `>` may have words there too, but none that end
 * a line with a semicolon. */
function swallowedCode(ast: AnyNode, endsInSemicolon: boolean): boolean {
  const [statement] = (ast.program as AnyNode).body as AnyNode[];
  const wrapper = statement.expression as AnyNode;
  if (wrapper?.type !== "JSXFragment") return true;
  return (wrapper.children as AnyNode[]).some((child) => {
    if (child.type !== "JSXText") return false;
    const text = withoutComments(child.value as string);
    if (!/[^\s;]/.test(text)) return false;
    return endsInSemicolon || /;[ \t]*(\n|$)/.test(text);
  });
}

/** Parses a module, or failing that, a run of sibling JSX elements wrapped in
 * a fragment. `shift` is the wrapper's length on line 1. */
export function parseSource(code: string): Parsed {
  try {
    return { ok: true, ast: parse(code, OPTIONS) as unknown as AnyNode, shift: 0 };
  } catch (first) {
    // The parser is recursive. Its own message would be about a call stack.
    if (first instanceof RangeError) {
      return { ok: false, message: "The code is nested too deeply to read. Check a smaller part of it.", line: 1, column: 1 };
    }
    // The retry is for sibling elements: code that starts and ends as JSX.
    // Anything else that failed to parse has a real syntax error.
    const trimmed = code.trim();
    if (trimmed.startsWith("<") && /[>;]$/.test(trimmed)) {
      try {
        // A line that is a comment may hold a brace or a tag. Blanked, it reads
        // as space, and everything keeps its position.
        const bare = code.replace(/^[ \t]*\/\/.*$/gm, (line) => " ".repeat(line.length));
        const ast = parse(`<>${bare}</>`, OPTIONS) as unknown as AnyNode;
        if (!swallowedCode(ast, trimmed.endsWith(";"))) return { ok: true, ast, shift: 2 };
      } catch {
        // The first error is the one to report.
      }
    }
    const e = first as { message: string; loc?: { line: number; column: number } };
    return {
      ok: false,
      message: e.message.replace(/\s*\(\d+:\d+\)$/, ""),
      line: e.loc?.line ?? 1,
      column: (e.loc?.column ?? 0) + 1,
    };
  }
}

const SKIP = new Set(["loc", "start", "end", "extra", "range", "leadingComments", "trailingComments", "innerComments"]);

/** Visits every node, depth-first, in source order. What `visit` returns for a
 * node is handed to the visits of its children. A loop, not recursion: a
 * member chain can be thousands of levels deep (D205). */
export function walk<T>(root: unknown, initial: T, visit: (n: AnyNode, inherited: T) => T): void {
  const stack: Array<{ value: unknown; inherited: T }> = [{ value: root, inherited: initial }];
  while (stack.length > 0) {
    const { value, inherited } = stack.pop()!;
    if (!value || typeof value !== "object") continue;
    let children: unknown[];
    let handed = inherited;
    if (Array.isArray(value)) {
      children = value;
    } else {
      const n = value as AnyNode;
      if (typeof n.type === "string") handed = visit(n, inherited);
      children = Object.keys(n).filter((key) => !SKIP.has(key)).map((key) => n[key]);
    }
    for (let i = children.length - 1; i >= 0; i--) {
      if (children[i] && typeof children[i] === "object") stack.push({ value: children[i], inherited: handed });
    }
  }
}

/** 1-based line and column in the code as given, undoing the wrapper. */
export function position(n: AnyNode, shift: number): { line: number; column: number } {
  const start = n.loc?.start ?? { line: 1, column: 0 };
  return { line: start.line, column: start.column + 1 - (start.line === 1 ? shift : 0) };
}

/** An element's tag as written: `Button`, `div`, `Icons.Plus`; null for a namespaced name. */
export function tagOf(name: AnyNode): string | null {
  const parts: string[] = [];
  let node = name;
  while (node.type === "JSXMemberExpression") {
    parts.push((node.property as AnyNode).name as string);
    node = node.object as AnyNode;
  }
  if (node.type !== "JSXIdentifier") return null;
  parts.push(node.name as string);
  return parts.reverse().join(".");
}
