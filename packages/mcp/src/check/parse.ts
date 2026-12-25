import { parse, type ParserPlugin } from "@babel/parser";

/** The few node fields the check reads. @babel/types is not a dependency of
 * this package, so nodes are typed loosely and narrowed by `type`. */
export interface AnyNode {
  type: string;
  loc?: { start: { line: number; column: number } };
  [key: string]: unknown;
}

/** What was put into the code to make it parse: `by` characters at one place.
 * Lines and columns are Babel's, 1-based and 0-based. */
export interface Shift {
  line: number;
  column: number;
  by: number;
}

export type Parsed =
  | { ok: true; ast: AnyNode; shift: Shift | null }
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

/** Letters, digits and the marks a sentence is written with. */
const SENTENCE = /^[\p{L}\p{N}\s,.:'’"“”!?()–—-]+$/u;
/** Words that start a statement. Case counts: a sentence starts with "Return". */
const STATEMENT = /^(let|const|var|import|export|return|throw|function|class|type|interface|enum)\b/;

/** Whether a line is a sentence and not code (D216): no sign that only code
 * uses, no statement's first word, and no call, as in `foo(bar)`. */
const isProse = (line: string) => SENTENCE.test(line) && !STATEMENT.test(line) && !/[\p{L}\p{N}]\(/u.test(line);

/** Whether a fragment put around the code turned statements into JSX text
 * (D205). What stands between sibling elements may be spaces, semicolons,
 * comments and words. Where a semicolon ends the line, or the whole code, or
 * where statements stand before the elements, the words must read as a sentence
 * (D216), and after the last element there may be none. */
function swallowedCode(ast: AnyNode, endsInSemicolon: boolean): boolean {
  const body = (ast.program as AnyNode).body as AnyNode[];
  const wrapper = body.at(-1)?.expression as AnyNode | undefined;
  if (wrapper?.type !== "JSXFragment") return true;
  const amongStatements = body.some((n) => n.type !== "EmptyStatement" && !/^JSX/.test(((n.expression as AnyNode | undefined)?.type as string) ?? ""));
  const children = wrapper.children as AnyNode[];
  return children.some((child, i) => {
    if (child.type !== "JSXText") return false;
    const text = withoutComments(child.value as string);
    if (!/[^\s;]/.test(text)) return false;
    if (i === children.length - 1) return true;
    return text.split("\n").some((raw) => {
      const line = raw.trim();
      let end = line.length;
      while (end > 0 && (line[end - 1] === ";" || line[end - 1] === " ")) end -= 1;
      if (end === 0 || (end === line.length && !endsInSemicolon && !amongStatements)) return false;
      return !isProse(line.slice(0, end));
    });
  });
}

/** How many places are tried as the start of the elements. Each costs a parse. */
const MAX_STARTS = 10;

/** What ends a line for the parser. */
const LINE_END = /\r\n|[\n\r\u2028\u2029]/;

/** Reads sibling elements with no wrapper, after imports and other statements
 * if there are any (D216): a fragment is put around the elements, and what
 * stands before them must parse by itself. `failedAt` is where the code as given
 * stops being a module, so the elements start there or before. Null when that is
 * not what the code is. */
function parseSiblings(code: string, failedAt: number): Parsed | null {
  // A line that is a comment may hold a brace or a tag. Blanked, it reads
  // as space, and everything keeps its position.
  const bare = code.replace(/^[ \t]*\/\/.*$/gm, (line) => " ".repeat(line.length));
  // Code that ends as JSX, or in a JSX comment. Anything else that failed to
  // parse has a real syntax error.
  const trimmed = bare.trim();
  if (!/(?:[>;]|\*\/\})$/.test(trimmed)) return null;
  // The least indented first, since the elements are at the top level, and of
  // those the nearest to the error.
  const starts = [...bare.matchAll(/(?:^|;)([ \t]*)(?=<)/gm)]
    .map((m) => ({ start: m.index + m[0].length, indent: m[1].length }))
    .filter(({ start }) => start <= failedAt)
    .sort((a, z) => a.indent - z.indent || z.start - a.start);
  for (const { start } of starts.slice(0, MAX_STARTS)) {
    const before = bare.slice(0, start);
    try {
      if (before.trim() !== "") parse(before, OPTIONS);
    } catch {
      continue; // The middle of a function, or of an element.
    }
    try {
      // The semicolon ends a statement that has none, so that `<` is no less-than.
      const open = before.trim() === "" ? "<>" : ";<>";
      const ast = parse(`${before}${open}${bare.slice(start)}</>`, OPTIONS) as unknown as AnyNode;
      if (swallowedCode(ast, trimmed.endsWith(";"))) return null;
      const lines = before.split(LINE_END);
      return { ok: true, ast, shift: { line: lines.length, column: lines.at(-1)!.length, by: open.length } };
    } catch {
      return null; // The first error is the one to report.
    }
  }
  return null;
}

/** Parses a module, or failing that, a run of sibling JSX elements. */
export function parseSource(code: string): Parsed {
  try {
    return { ok: true, ast: parse(code, OPTIONS) as unknown as AnyNode, shift: null };
  } catch (first) {
    // The parser is recursive. Its own message would be about a call stack.
    if (first instanceof RangeError) {
      return { ok: false, message: "The code is nested too deeply to read. Check a smaller part of it.", line: 1, column: 1 };
    }
    const e = first as { message: string; pos?: number; loc?: { line: number; column: number } };
    const siblings = parseSiblings(code, e.pos ?? code.length);
    if (siblings) return siblings;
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
export function position(n: AnyNode, shift: Shift | null): { line: number; column: number } {
  const start = n.loc?.start ?? { line: 1, column: 0 };
  const moved = shift !== null && start.line === shift.line && start.column >= shift.column;
  return { line: start.line, column: start.column + 1 - (moved ? shift.by : 0) };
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
