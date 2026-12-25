import { withCustomConfig } from "react-docgen-typescript";
import type { ComponentDoc, PropItem } from "react-docgen-typescript";
import { assertPassThrough, forwardsRest } from "./pass-through.js";

/** What this package's and psi-charts' emit-manifest and emit-docs share
 * (D208). packages/docs and packages/mcp read both manifests with one set of
 * types, so an entry is made in one place. No side effects on import. */

export interface ManifestProp {
  name: string;
  type: string;
  required: boolean;
  default: string | number | boolean | null;
  description: string;
}

/** An inherited prop that an app needs, and its type names. */
export interface NativeProp {
  name: string;
  type: string;
  description: string;
}

export interface ManifestEntry {
  name: string;
  description: string;
  /** The components it takes as children, or none for a leaf. */
  slots: unknown;
  /** The React interface its props extend, such as "ButtonHTMLAttributes". */
  attributes: string | null;
  forwardsRest: boolean | null;
  accessibleName: { oneOf: string[] } | null;
  props: ManifestProp[];
  nativeProps: NativeProp[];
}

interface A11yEntry {
  keyboard: Array<{ keys: string; behavior: string }>;
  notes?: string;
  accessibleName?: { oneOf: string[] };
}

/** `ref` and `className` come from React's types too, and every table has them. */
const ALWAYS_LISTED = ["ref", "className"];

const PASSTHROUGH_DESCRIPTIONS: Record<string, string> = {
  className: "Additional CSS class name(s) merged onto the component's root element.",
  placeholder: "Native placeholder text shown while the field is empty (only on components whose host element supports it).",
};

/** Text for a reader: the decision numbers in brackets are left out, since
 * "(D88)" says something only to who writes Psi. The source keeps them. One
 * that is part of a sentence cannot be cut out, so it stops the build. */
export function withoutTrace(text: string, where: string): string {
  const numbers = String.raw`D\d{2,3}(?:, D\d{2,3})*`;
  const out = text.replace(new RegExp(String.raw`\s*\(${numbers}\)`, "g"), "").replace(new RegExp(String.raw`[,;]\s+${numbers}\)`, "g"), ")");
  const left = /.{0,40}\bD\d{2,3}\b.{0,20}/.exec(out);
  if (left) throw new Error(`docgen: ${where} would publish a decision number: "…${left[0]}…". Put it in brackets of its own, "(D88)", or say it in words`);
  return out;
}

/** A prop declared in both halves of a union, as Combobox's `size` is, comes
 * with the text of both: a line that says the same is kept once. */
function once(text: string): string {
  const seen = new Set<string>();
  const lines = text.split("\n").filter((line) => {
    const said = line.trim();
    if (said !== "" && seen.has(said)) return false;
    seen.add(said);
    return true;
  });
  return lines.join("\n").trim();
}

/**
 * A default as a reader writes it. Docgen reads a typed value from a
 * destructured default ("neutral", 32), and otherwise keeps the JSDoc @default
 * tag as written: "\"grouped\"", "240". A quoted string is unquoted and a number
 * becomes a number; anything else (an object, an expression) stays as written.
 */
export function normaliseDefault(raw: unknown): string | number | boolean | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number" || typeof raw === "boolean") return raw;
  const text = once(String(raw));
  if (text === "true" || text === "false") return text === "true";
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  const quoted = /^"([^"\\]*)"$/.exec(text);
  return quoted ? quoted[1]! : text;
}

/** A prop's type as one string, with a union of literals written out. */
function typeToString(type: PropItem["type"]): string {
  if (type.name === "enum" && Array.isArray(type.value)) {
    return (type.value as Array<{ value: string }>).map((v) => v.value).join(" | ");
  }
  return type.name;
}

export interface Docgen {
  /** The component `name` of a source file, as docgen read it. */
  read(file: string, name: string): ComponentDoc;
  /** Several files at once, which is far faster than one by one. */
  readAll(files: string[]): ComponentDoc[];
  /** The names of the native attributes it takes and its table leaves out. */
  inheritedNames(name: string): string[];
  /** The most specific React interface its props extend. */
  attributesOf(name: string): string | null;
  /** Its table's rows. */
  props(doc: ComponentDoc): ManifestProp[];
  /** A whole manifest entry. `native` names the inherited props to list, with
   * a description of each. */
  entry(options: {
    file: string;
    name: string;
    slots: unknown;
    accessibleName: { oneOf: string[] } | null | undefined;
    native?: Record<string, string>;
  }): ManifestEntry;
}

/** `keep` says which inherited props a component's table lists besides `ref`
 * and `className`. Everything else that comes from React's own types (onClick,
 * style, aria-*, …) stays out of the table: it is some 250 names. */
export function createDocgen(tsconfig: string, keep: (prop: string, component: string) => boolean = () => false): Docgen {
  // Filled by propFilter, which sees every prop before it drops one.
  const inherited: Record<string, { props: Map<string, PropItem>; parents: Set<string> }> = {};
  const parser = withCustomConfig(tsconfig, {
    propFilter: (prop, component) => {
      const fromReact = prop.parent?.fileName.includes("node_modules") ?? false;
      if (!fromReact || ALWAYS_LISTED.includes(prop.name) || keep(prop.name, component.name)) return true;
      const entry = (inherited[component.name] ??= { props: new Map(), parents: new Set() });
      entry.props.set(prop.name, prop);
      if (prop.parent?.name) entry.parents.add(prop.parent.name);
      return false;
    },
    // `"accent" | "ghost"` and `24 | 32`, not the alias "Variant" or "Size".
    shouldExtractLiteralValuesFromEnum: true,
    // "boolean | undefined" says twice what `required: false` says.
    shouldRemoveUndefinedFromOptional: true,
  });

  const inheritedNames = (name: string) => [...(inherited[name]?.props.keys() ?? [])];

  const attributesOf = (name: string): string | null => {
    // ButtonHTMLAttributes over HTMLAttributes over AriaAttributes; an icon's
    // are SVGAttributes.
    const parents = [...(inherited[name]?.parents ?? [])];
    if (parents.length === 0) return null;
    const specific = parents.filter((p) => /(HTML|SVG)Attributes$/.test(p) && p !== "HTMLAttributes").sort();
    if (specific.length > 0) return specific[0]!;
    return parents.includes("HTMLAttributes") ? "HTMLAttributes" : parents.sort()[0]!;
  };

  const read = (file: string, name: string): ComponentDoc => {
    // A file may export more than docgen can tell from a component, such as a
    // helper before it: match by name, never by position, and never fall back.
    const docs = parser.parse(file);
    const doc = docs.find((d) => d.displayName === name);
    if (!doc) throw new Error(`docgen: no export named "${name}" in ${file}; it has [${docs.map((d) => d.displayName).join(", ")}]`);
    return doc;
  };

  const props = (doc: ComponentDoc): ManifestProp[] =>
    Object.values(doc.props ?? {}).map((p) => ({
      name: p.name,
      type: typeToString(p.type),
      required: p.required,
      default: normaliseDefault(typeof p.defaultValue?.value === "string" ? withoutTrace(p.defaultValue.value, `${doc.displayName}.${p.name}`) : p.defaultValue?.value),
      description: withoutTrace(once(p.description || PASSTHROUGH_DESCRIPTIONS[p.name] || "").replace(/^@deprecated /m, "Deprecated. "), `${doc.displayName}.${p.name}`),
    }));

  return {
    read,
    readAll: (files) => parser.parse(files),
    inheritedNames,
    attributesOf,
    props,
    entry({ file, name, slots, accessibleName, native = {} }) {
      const doc = read(file, name);
      if (Object.keys(doc.props ?? {}).length === 0) {
        throw new Error(`docgen: no props read for ${name}: a moved or renamed file, or a parse failure`);
      }
      // D205: an attribute the table does not list reaches the element, or is lost.
      const forwards = forwardsRest(file, name);
      assertPassThrough(name, forwards, inheritedNames(name));
      return {
        name,
        // One line: the manifest does not keep the JSDoc's line breaks.
        description: withoutTrace((doc.description ?? "").replace(/\s+/g, " ").trim(), name),
        slots,
        attributes: attributesOf(name),
        forwardsRest: forwards,
        accessibleName: accessibleName ?? null,
        props: props(doc),
        nativeProps: Object.entries(native).map(([prop, description]) => {
          const item = inherited[name]?.props.get(prop);
          if (!item) throw new Error(`docgen: ${name} lists the native prop "${prop}", which its type does not inherit`);
          return { name: prop, type: typeToString(item.type), description };
        }),
      };
    },
  };
}

/** The inherited names go in a file of their own: some 250 for each component
 * would make the manifest four times as long. Equal sets are stored once. */
export function attributeSets() {
  const sets: string[][] = [];
  const at = new Map<string, number>();
  const components: Record<string, number> = {};
  const store = (names: string[]): number => {
    const sorted = [...names].sort();
    const key = sorted.join(",");
    let i = at.get(key);
    if (i === undefined) {
      i = sets.push(sorted) - 1;
      at.set(key, i);
    }
    return i;
  };
  return {
    sets,
    components,
    store,
    add(name: string, names: string[]) {
      if (names.length > 0) components[name] = store(names);
    },
  };
}

/** A markdown table cell: on one line, with its pipes escaped. */
export function escapeCell(text: string | number | boolean | null): string {
  return String(text ?? "—")
    .replace(/\s*\n\s*/g, " ")
    .replace(/\|/g, "\\|");
}

/** A markdown table of props, or of a type's fields. */
export function propsTable(props: ManifestProp[], heading = "Prop"): string {
  return [
    `| ${heading} | Type | Default | Required | Description |`,
    "|---|---|---|---|---|",
    ...props.map(
      (p) => `| \`${escapeCell(p.name)}\` | \`${escapeCell(p.type)}\` | ${escapeCell(p.default)} | ${p.required ? "yes" : "no"} | ${escapeCell(p.description)} |`,
    ),
  ].join("\n");
}

/** The native props worth naming (D208), or nothing. */
export function nativeTable(props: NativeProp[]): string {
  if (props.length === 0) return "";
  return [
    "Native props to know:",
    "",
    "| Native prop | Type | Description |",
    "|---|---|---|",
    ...props.map((p) => `| \`${escapeCell(p.name)}\` | \`${escapeCell(p.type)}\` | ${escapeCell(p.description)} |`),
  ].join("\n");
}

/** The keyboard section. The table is left out where a component takes no key. */
export function keysSection(a11y: A11yEntry | undefined, name: string): string {
  if (!a11y) return "";
  const parts: string[] = [];
  if (a11y.keyboard.length > 0) {
    parts.push(["| Keys | Behavior |", "|---|---|", ...a11y.keyboard.map((k) => `| ${escapeCell(k.keys)} | ${escapeCell(withoutTrace(k.behavior, `${name}'s keys`))} |`)].join("\n"));
  }
  if (a11y.notes) parts.push(withoutTrace(a11y.notes, `${name}'s notes`));
  return parts.length === 0 ? "" : ["## Keyboard & assistive tech", ...parts].join("\n\n");
}
