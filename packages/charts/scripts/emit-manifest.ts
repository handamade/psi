// A trimmed copy of packages/react/scripts/emit-manifest.ts. Not imported: the
// react script runs on import (top-level side effects), so the ~60 lines this
// needs are copied. Keep the entry shape in step with react's, because
// packages/docs and packages/mcp read both manifests with the same code.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { withCustomConfig } from "react-docgen-typescript";
import ts from "typescript";
import { assertPassThrough, forwardsRest } from "../../react/scripts/pass-through.js";
import { a11yMeta } from "../src/a11y-meta.js";

const root = join(import.meta.dirname, "..");
const COMPONENTS = ["BarChart", "LineChart", "Sparkline", "Stat", "ChartTable"];

const WELL_KNOWN_PASSTHROUGHS = ["ref", "className"];

/** Props inherited from React's DOM types, per component (filled by propFilter). */
const inherited: Record<string, { names: Set<string>; parents: Set<string> }> = {};

const parser = withCustomConfig(join(root, "tsconfig.json"), {
  propFilter: (prop, component) => {
    const fromReact = prop.parent?.fileName.includes("node_modules") ?? false;
    if (!fromReact || WELL_KNOWN_PASSTHROUGHS.includes(prop.name)) return true;
    const entry = (inherited[component.name] ??= { names: new Set(), parents: new Set() });
    entry.names.add(prop.name);
    if (prop.parent?.name) entry.parents.add(prop.parent.name);
    return false;
  },
  shouldExtractLiteralValuesFromEnum: true,
  shouldRemoveUndefinedFromOptional: true,
});

const PASSTHROUGH_DESCRIPTIONS: Record<string, string> = {
  className: "Additional CSS class name(s) merged onto the component's root element.",
};

function typeToString(p: { type: { name: string; value?: { value: string }[] } }): string {
  if (p.type.name === "enum" && Array.isArray(p.type.value)) {
    return p.type.value.map((v) => v.value).join(" | ");
  }
  return p.type.name;
}

/**
 * A default as react's manifest writes it. react's components destructure their
 * defaults in the signature, where docgen reads a typed value: "neutral", 32.
 * BarChart and LineChart cannot (height depends on orientation, and the props
 * object is read whole), so docgen falls back to the JSDoc @default tag, which
 * it keeps as written: "\"grouped\"", "240". A quoted string is unquoted and a
 * number becomes a number; anything else (an object, an expression) stays as
 * written, as react's computed defaults do.
 */
function normaliseDefault(raw: unknown): string | number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return raw;
  const text = String(raw).trim();
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  const quoted = /^"([^"\\]*)"$/.exec(text);
  return quoted ? quoted[1]! : text;
}

function attributesOf(name: string): string | null {
  const parents = [...(inherited[name]?.parents ?? [])];
  if (parents.length === 0) return null;
  const specific = parents.filter((p) => /HTMLAttributes$/.test(p) && p !== "HTMLAttributes").sort();
  if (specific.length > 0) return specific[0]!;
  return parents.includes("HTMLAttributes") ? "HTMLAttributes" : parents.sort()[0]!;
}

const manifest = COMPONENTS.map((name) => {
  const docs = parser.parse(join(root, "src", name, `${name}.tsx`));
  const doc = docs.find((d) => d.displayName === name);
  if (!doc) {
    throw new Error(
      `emit-manifest: no export named "${name}" in ${name}/${name}.tsx — docgen saw [${docs.map((d) => d.displayName).join(", ")}]`,
    );
  }
  if (Object.keys(doc.props ?? {}).length === 0) {
    throw new Error(`emit-manifest: no props extracted for ${name} — file moved/renamed or docgen parse failure`);
  }
  const forwards = forwardsRest(join(root, "src", name, `${name}.tsx`), name);
  assertPassThrough(name, forwards, [...(inherited[name]?.names ?? [])]);
  return {
    name,
    description: (doc.description ?? "").replace(/\s+/g, " ").trim(),
    // Charts take no children, so check treats them as leaves (as Meter).
    slots: [] as string[],
    attributes: attributesOf(name),
    forwardsRest: forwards,
    accessibleName: a11yMeta[name]?.accessibleName ?? null,
    props: Object.values(doc.props ?? {}).map((p) => ({
      name: p.name,
      type: typeToString(p),
      required: p.required,
      default: normaliseDefault(p.defaultValue?.value),
      description: p.description || PASSTHROUGH_DESCRIPTIONS[p.name] || "",
    })),
  };
});

/** The data's types (D187), read with the TypeScript checker, so an agent and
 * the docs learn the column kinds and grains from the source. A union is
 * written out: a reader needs `"money"`, not the name `ColumnKind`. */
const DATA_TYPES = ["TypedTable", "Column"];

function dataTypes() {
  const file = join(root, "src", "types.ts");
  const program = ts.createProgram([file], { strict: true, skipLibCheck: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file)!;
  const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(source)!);
  const text = (symbol: ts.Symbol) => ts.displayPartsToString(symbol.getDocumentationComment(checker)).replace(/\s+/g, " ").trim();
  const written = (type: ts.Type) => checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation | (type.isUnion() ? ts.TypeFormatFlags.InTypeAlias : 0));
  return DATA_TYPES.map((name) => {
    const symbol = exports.find((e) => e.name === name);
    if (!symbol) throw new Error(`emit-manifest: src/types.ts exports no ${name}`);
    const fields = checker.getPropertiesOfType(checker.getDeclaredTypeOfSymbol(symbol)).map((p) => {
      const optional = (p.flags & ts.SymbolFlags.Optional) !== 0;
      const type = checker.getTypeOfSymbolAtLocation(p, source);
      const tag = p.getJsDocTags(checker).find((t) => t.name === "default");
      const typed = written(optional ? checker.getNonNullableType(type) : type);
      if (typed === "any") throw new Error(`emit-manifest: ${name}.${p.name} has no type; build @handamade/psi-react first`);
      return { name: p.name, type: typed, required: !optional, default: tag ? ts.displayPartsToString(tag.text).trim() : null, description: text(p) };
    });
    return { name, description: text(symbol), fields };
  });
}

mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist", "manifest.json"), JSON.stringify({ components: manifest, types: dataTypes() }, null, 2) + "\n");

// The inherited names go in a separate file; identical sets are stored once.
const sets: string[][] = [];
const setIndex = new Map<string, number>();
const attributeSetOf: Record<string, number> = {};
for (const name of COMPONENTS) {
  const names = [...(inherited[name]?.names ?? [])].sort();
  if (names.length === 0) continue;
  const key = names.join(",");
  let i = setIndex.get(key);
  if (i === undefined) {
    i = sets.length;
    sets.push(names);
    setIndex.set(key, i);
  }
  attributeSetOf[name] = i;
}
writeFileSync(join(root, "dist", "attributes.json"), JSON.stringify({ sets, components: attributeSetOf }) + "\n");
console.log(`[charts] wrote dist/manifest.json (${manifest.length} components)`);
