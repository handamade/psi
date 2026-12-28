import { writeFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { a11yMeta } from "../src/a11y-meta.js";
import { attributeSets, createDocgen, normaliseDefault, withoutTrace } from "./docgen.js";
import { NATIVE_PROPS } from "./native-props.js";
import { loadSlotContracts } from "./slots.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const COMPONENTS = [
  "Button",
  "IconButton",
  "ButtonGroup",
  "Card",
  "CardAction",
  "Panel",
  "Stack",
  "Grid",
  "Text",
  "PageHeading",
  "DescriptionList",
  "DescriptionItem",
  "Input",
  "Select",
  "Field",
  "FieldStack",
  "Dialog",
  "Checkbox",
  "CheckboxGroup",
  "Chip",
  "ChipGroup",
  "Switch",
  "Textarea",
  "RadioGroup",
  "Radio",
  "Tag",
  "StatusTag",
  "StatusGlyph",
  "Combobox",
  "Toolbar",
  "Tooltip",
  "PointTooltip",
  "Popover",
  "Divider",
  "NavBar",
  "SkipLink",
  "Link",
  "NavTree",
  "NavGroup",
  "NavItem",
  "Breadcrumb",
  "BreadcrumbItem",
  "AppShell",
  "AppShellBanner",
  "Split",
  "SplitPane",
  "AspectRatio",
  "Menu",
  "MenuItem",
  "MenuSubmenu",
  "MenuRadioGroup",
  "MenuRadioItem",
  "MenuCheckboxItem",
  "MenuSeparator",
  "MenuText",
  "Table",
  "TableHead",
  "TableBody",
  "TableRow",
  "TableGroupRow",
  "TableHeaderCell",
  "TableSortMark",
  "TableCell",
  "TableCaption",
  "TableContainer",
  "Pagination",
  "CursorPagination",
  "Toast",
  "ToastRegion",
  "ToastProvider",
  "Announcement",
  "PsiProvider",
  "Banner",
  "InlineAlert",
  "ScrollRegion",
  "LongList",
  "Skeleton",
  "Spinner",
  "CopyButton",
  "FileInput",
  "NumberInput",
  "Calendar",
  "DatePicker",
  "DateRangePicker",
  "FileTrigger",
  "Count",
  "Price",
  "RollingFigure",
  "Meter",
  "Tabs",
  "TabList",
  "Tab",
  "TabPanel",
  "TabsBar",
  "SegmentedControl",
  "Segment",
];

// A placeholder is worth a row of its own. A file input has none (D158).
const docgen = createDocgen(join(root, "tsconfig.json"), (prop, component) => prop === "placeholder" && component !== "FileInput");

// Most components live at src/<Name>/<Name>.tsx. A few are child components
// that share their parent's folder instead of getting one of their own
// (Menu's item, separator and text live in Menu/, not in folders of their own).
const COMPONENT_DIR: Record<string, string> = {
  PointTooltip: "Tooltip",
  StatusGlyph: "StatusTag",
  Radio: "RadioGroup",
  CheckboxGroup: "Checkbox",
  CardAction: "Card",
  ChipGroup: "Chip",
  Segment: "SegmentedControl",
  DescriptionItem: "DescriptionList",
  MenuItem: "Menu",
  MenuSubmenu: "Menu",
  MenuRadioGroup: "Menu",
  MenuRadioItem: "Menu",
  MenuCheckboxItem: "Menu",
  MenuSeparator: "Menu",
  MenuText: "Menu",
  TableHead: "Table",
  TableBody: "Table",
  TableRow: "Table",
  TableGroupRow: "Table",
  TableHeaderCell: "Table",
  TableSortMark: "Table",
  TableCell: "Table",
  TableCaption: "Table",
  TableContainer: "Table",
  ToastRegion: "Toast",
  ToastProvider: "Toast",
  Announcement: "Toast",
  TabList: "Tabs",
  Tab: "Tabs",
  TabPanel: "Tabs",
  TabsBar: "Tabs",
  NavTree: "NavTree",
  NavGroup: "NavTree",
  NavItem: "NavTree",
  BreadcrumbItem: "Breadcrumb",
  SplitPane: "Split",
  AppShellBanner: "AppShell",
  DateRangePicker: "DatePicker",
};

const ICON_PROP_DESCRIPTIONS: Record<string, string> = {
  size: "Width and height of the glyph, in px.",
};

/** D145: hooks whose API the manifest states, read from their source. */
const HOOKS = [
  { name: "useToast", file: "Toast/useToast.ts" },
  { name: "useAppShellSidebar", file: "AppShell/useAppShellSidebar.ts" },
  { name: "useAnnouncer", file: "PsiProvider/useAnnouncer.ts" },
  { name: "useFormat", file: "PsiProvider/useFormat.ts" },
  { name: "usePsiWords", file: "PsiProvider/words.ts" },
  { name: "useFieldControl", file: "Field/useFieldControl.ts" },
  { name: "useGridKeys", file: "Grid/useGridKeys.ts" },
];

interface HookMember {
  name: string;
  type: string;
  required: boolean;
  default: string | number | boolean | null;
  description: string;
}

/** A hook's description, the interface it returns with each member's
 * signature and TSDoc, and every interface those members take, read with the
 * TypeScript checker so the docs cannot drift from the source. */
function hookDoc(name: string, file: string) {
  const program = ts.createProgram([file], { strict: true, jsx: ts.JsxEmit.ReactJSX, skipLibCheck: true });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file);
  if (!source) throw new Error(`emit-manifest: cannot read ${file}`);
  const text = (symbol: ts.Symbol) =>
    withoutTrace(ts.displayPartsToString(symbol.getDocumentationComment(checker)).replace(/\s+/g, " ").trim(), `${name}'s ${symbol.name}`);
  const defaultOf = (symbol: ts.Symbol) => {
    const tag = symbol.getJsDocTags(checker).find((t) => t.name === "default");
    return tag ? normaliseDefault(ts.displayPartsToString(tag.text)) : null;
  };
  const interfaces = new Map<string, ts.InterfaceDeclaration>();
  let hook: ts.FunctionDeclaration | undefined;
  // Its own file's interfaces, then those of the source files it imports (D187:
  // useFormat takes a ValueFormat, which is declared beside formatValue).
  const imported = program.getSourceFiles().filter((f) => f !== source && !f.isDeclarationFile && !f.fileName.includes("node_modules"));
  for (const f of [source, ...imported]) {
    f.forEachChild((n) => {
      if (ts.isInterfaceDeclaration(n) && !interfaces.has(n.name.text)) interfaces.set(n.name.text, n);
    });
  }
  source.forEachChild((n) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === name) hook = n;
  });
  if (!hook?.name || !hook.type) throw new Error(`emit-manifest: no exported function ${name} with a return type in ${file}`);
  const returns = hook.type.getText(source);
  // A field typed by the name of a union of words shows the words: `ValueKind` alone tells a reader nothing (D187).
  const written = (node: ts.TypeNode): string => {
    const type = checker.getTypeFromTypeNode(node);
    const words = ts.isTypeReferenceNode(node) && type.isUnion() && type.types.every((t) => t.isStringLiteral());
    return words ? checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.InTypeAlias) : node.getText().replace(/\s+/g, " ");
  };
  const membersOf = (decl: ts.InterfaceDeclaration): HookMember[] =>
    decl.members.map((m) => {
      const symbol = checker.getSymbolAtLocation(m.name!)!;
      return {
        name: symbol.name,
        type: ts.isPropertySignature(m) && m.type ? written(m.type) : checker.typeToString(checker.getTypeAtLocation(m)),
        required: !m.questionToken,
        default: defaultOf(symbol),
        description: text(symbol),
      };
    });
  const returned = interfaces.get(returns);
  if (!returned) throw new Error(`emit-manifest: ${name} returns ${returns}, an interface neither ${file} nor what it imports declares`);
  const members = membersOf(returned);
  // The interfaces the returned members mention, in order of first mention.
  const types = [...interfaces.keys()]
    .filter((k) => k !== returns && members.some((m) => new RegExp(`\\b${k}\\b`).test(m.type)))
    .sort((a, b) => members.findIndex((m) => m.type.includes(a)) - members.findIndex((m) => m.type.includes(b)))
    .map((k) => ({ name: k, fields: membersOf(interfaces.get(k)!) }));
  // The hook's own comment keeps its line breaks: it may hold an indented
  // usage example, which markdown renders as code.
  const description = withoutTrace(ts.displayPartsToString(checker.getSymbolAtLocation(hook.name)!.getDocumentationComment(checker)).trim(), name)
    // An indented example (TSDoc loses one space of its indent) becomes a fence.
    .replace(/(?:^ {2,}\S.*(?:\n|$))+/gm, (block) => {
      const lines = block.replace(/\n$/, "").split("\n");
      const indent = Math.min(...lines.map((l) => l.match(/^ */)![0].length));
      return "```tsx\n" + lines.map((l) => l.slice(indent)).join("\n") + "\n```\n";
    });
  return { name, description, returns, members, types };
}

const slotsByComponent = loadSlotContracts(join(root, "src"), COMPONENTS, COMPONENT_DIR);

const manifest = COMPONENTS.map((name) =>
  docgen.entry({
    file: join(root, "src", COMPONENT_DIR[name] ?? name, `${name}.tsx`),
    name,
    slots: slotsByComponent[name],
    accessibleName: a11yMeta[name]?.accessibleName,
    native: NATIVE_PROPS[name],
  }),
);
for (const name of Object.keys(NATIVE_PROPS)) {
  if (!COMPONENTS.includes(name)) throw new Error(`emit-manifest: native-props.ts lists ${name}, which is no component`);
}

// The icon roster has no other machine-readable form: emit-patterns reads
// src/icons off disk and throws the list away, which is why "22 icons" could
// rot on the public site undetected while component counts at least had a
// source to check against (D76).
const icons = readdirSync(join(root, "src", "icons"))
  .filter((f) => f.startsWith("Icon") && f.endsWith(".tsx"))
  .map((f) => f.replace(/\.tsx$/, ""))
  .sort();

// D145: an icon's props and meaning, so the MCP can index, search and check
// icons. Every icon declares the same IconProps; parse them all in one program
// and refuse to emit one shared table if any differs.
const iconDocs = docgen.readAll(icons.map((name) => join(root, "src", "icons", `${name}.tsx`)));
const iconProps = icons.map((name) => {
  const doc = iconDocs.find((d) => d.displayName === name);
  if (!doc) throw new Error(`emit-manifest: no export named "${name}" in icons/${name}.tsx`);
  return docgen.props(doc);
});
const sharedIconProps = JSON.stringify(iconProps[0]);
icons.forEach((name, i) => {
  if (JSON.stringify(iconProps[i]) !== sharedIconProps) {
    throw new Error(`emit-manifest: ${name}'s props differ from ${icons[0]}'s; the manifest states one icon prop table`);
  }
});
const keywords = JSON.parse(readFileSync(join(root, "src", "icons", "keywords.json"), "utf8")) as Record<string, string[]>;
const keywordKeys = Object.keys(keywords).sort();
if (JSON.stringify(keywordKeys) !== JSON.stringify(icons)) {
  const missing = icons.filter((n) => !keywords[n]);
  const extra = keywordKeys.filter((n) => !icons.includes(n));
  throw new Error(`emit-manifest: src/icons/keywords.json must list every icon once (missing: ${missing.join(", ") || "none"}; unknown: ${extra.join(", ") || "none"})`);
}
for (const name of icons) {
  if (keywords[name].length === 0) throw new Error(`emit-manifest: ${name} has no keywords in src/icons/keywords.json`);
}
const iconDetails = {
  props: iconProps[0].map((p) => ({
    ...p,
    description: p.description || ICON_PROP_DESCRIPTIONS[p.name] || "",
  })),
  attributes: docgen.attributesOf(icons[0]),
  keywords: Object.fromEntries(icons.map((n) => [n, keywords[n]])),
};

const contracts = JSON.parse(readFileSync(join(root, "src", "contracts.json"), "utf8")) as Record<string, string[]>;

const hooks = HOOKS.map((h) => hookDoc(h.name, join(root, "src", h.file)));

mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(
  join(root, "dist", "manifest.json"),
  JSON.stringify({ components: manifest, icons, iconDetails, hooks, contracts }, null, 2) + "\n",
);

const attributes = attributeSets();
for (const name of COMPONENTS) attributes.add(name, docgen.inheritedNames(name));
// D145: the SVG attributes every icon passes to its <svg>, one set for all.
const iconSet = attributes.store(docgen.inheritedNames(icons[0]));
writeFileSync(
  join(root, "dist", "attributes.json"),
  JSON.stringify({ sets: attributes.sets, components: attributes.components, icons: iconSet }) + "\n",
);
console.log(
  `[react] wrote dist/manifest.json (${manifest.length} components, ${icons.length} icons, ${attributes.sets.length} attribute sets)`,
);
