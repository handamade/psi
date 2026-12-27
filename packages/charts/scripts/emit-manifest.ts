import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { attributeSets, createDocgen, normaliseDefault, withoutTrace } from "../../react/scripts/docgen.js";
import { a11yMeta } from "../src/a11y-meta.js";

const root = join(import.meta.dirname, "..");
const COMPONENTS = ["BarChart", "LineChart", "CandlestickChart", "Sparkline", "Stat", "ChartTable"];

const docgen = createDocgen(join(root, "tsconfig.json"));

const manifest = COMPONENTS.map((name) =>
  docgen.entry({
    file: join(root, "src", name, `${name}.tsx`),
    name,
    // Charts take no children, so check treats them as leaves (as Meter).
    slots: [],
    accessibleName: a11yMeta[name]?.accessibleName,
  }),
);

/** The data's types (D187), read with the TypeScript checker, so an agent and
 * the docs learn the column kinds and grains from the source. A union is
 * written out: a reader needs `"money"`, not the name `ColumnKind`. */
const DATA_TYPES = ["TypedTable", "Column", "WeeklyHours"];

function dataTypes() {
  const file = join(root, "src", "types.ts");
  const program = ts.createProgram([file], { strict: true, skipLibCheck: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file)!;
  const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(source)!);
  const text = (symbol: ts.Symbol) =>
    withoutTrace(ts.displayPartsToString(symbol.getDocumentationComment(checker)).replace(/\s+/g, " ").trim(), `types.ts ${symbol.name}`);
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
      return { name: p.name, type: typed, required: !optional, default: tag ? normaliseDefault(ts.displayPartsToString(tag.text)) : null, description: text(p) };
    });
    // A type's own fields come before the ones it inherits: put what has to be there first.
    return { name, description: text(symbol), fields: [...fields.filter((f) => f.required), ...fields.filter((f) => !f.required)] };
  });
}

mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist", "manifest.json"), JSON.stringify({ components: manifest, types: dataTypes() }, null, 2) + "\n");

const attributes = attributeSets();
for (const name of COMPONENTS) attributes.add(name, docgen.inheritedNames(name));
writeFileSync(join(root, "dist", "attributes.json"), JSON.stringify({ sets: attributes.sets, components: attributes.components }) + "\n");
console.log(`[charts] wrote dist/manifest.json (${manifest.length} components)`);
