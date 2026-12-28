import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { attributesByComponent, wrapperName } from "./pattern-bindings.js";
import { loadPatterns } from "./patterns-loader.js";
import { hasOptionalParts, renderPreset, validatePatterns, type Pattern } from "./patterns.js";
import { recipeMismatches } from "./recipe-mismatches.js";

const root = join(import.meta.dirname, "..");
const manifest = JSON.parse(readFileSync(join(root, "dist/manifest.json"), "utf8"));
const contracts = JSON.parse(readFileSync(join(root, "src/contracts.json"), "utf8"));
const patterns = loadPatterns(join(root, "patterns"));
// D143: pass-through attributes (D129), so a trigger may carry onClick.
const attributes = attributesByComponent(JSON.parse(readFileSync(join(root, "dist/attributes.json"), "utf8")));
// The PUBLIC surface, matching emit-patterns: an icon file that exists but is
// not re-exported from src/index.ts is unimportable by a consumer, so it must
// not satisfy a pattern's `requires`.
const publicExports = readFileSync(join(root, "src/index.ts"), "utf8");
const icons = [...publicExports.matchAll(/\b(Icon[A-Za-z0-9]+)\b/g)]
  .map((m) => m[1])
  .filter((n) => existsSync(join(root, "src/icons", `${n}.tsx`)));

/** Every preset that ships: one per ungapped pattern, and a second for a
 * pattern with optional parts (D177). */
const variants = patterns
  .filter((p) => p.gaps.length === 0)
  .flatMap((pattern) => [
    { id: pattern.id, pattern, withOptional: false },
    ...(hasOptionalParts(pattern) ? [{ id: `${pattern.id}-with-optional`, pattern, withOptional: true }] : []),
  ]);

describe("seed patterns against the real manifest", () => {
  it("all thirty-one load and validate; the backlog is empty (D67, D99, D104, D169)", () => {
    const { gaps } = validatePatterns(patterns, manifest.components, contracts, icons, attributes);
    expect(patterns.map((p) => p.id).sort()).toEqual([
      "account-menu",
      "action-feedback",
      "active-filters",
      "announcer",
      "app-shell",
      "bulk-action-bar",
      "column-settings",
      "copyable-cell",
      "copyable-id",
      "cursor-pagination",
      "data-table",
      "date-range-filter",
      "destructive-confirm",
      "detail-drawer",
      "empty-state",
      "export-menu",
      "feedback-form",
      "filter-form",
      "filter-popover",
      "filter-toolbar",
      "form-feedback",
      "loading-table",
      "page-banner",
      "required-field",
      "reveal-once",
      "row-actions",
      "settings-form-row",
      "summary-tiles",
      "tabbed-workspace",
      "table-pagination",
      "table-toolbar",
    ]);
    // Empty on both counts (D71): every pattern composes only components that
    // exist, *and* every affordance its content declares resolves. Before D71
    // only the first half was checked, which is how row-actions shipped
    // specifying an icon the library did not contain.
    expect(gaps).toEqual({});
  });
  it("Field declares its prop-slots in the manifest, error included (D125)", () => {
    const field = manifest.components.find((c: { name: string }) => c.name === "Field");
    expect(field.slots.map((s: { name: string }) => s.name)).toEqual(["label", "body", "description", "error"]);
  });

  it("a pattern can fill a Field's error, which renders as the error prop (D125)", () => {
    const probe: Pattern = {
      id: "field-error-probe",
      intent: "A field showing its error",
      match: ["field error probe"],
      compose: {
        component: "Field",
        slots: {
          label: ["{content:label}"],
          body: [{ component: "Input" }],
          error: ["{content:error}"],
        },
      },
      parameters: [],
      content: { label: "Email", error: "Enter an email address." },
      gaps: [],
      requires: [],
    };
    expect(validatePatterns([probe], manifest.components, contracts, icons).gaps).toEqual({});
    expect(renderPreset(probe, manifest.components)).toContain('error="Enter an email address."');
  });
  it("Tag lists children like the other content-bearing leaves (eval run 07-21)", () => {
    const tag = manifest.components.find((c: { name: string }) => c.name === "Tag");
    expect(tag.props.map((p: { name: string }) => p.name)).toContain("children");
  });

  // The preset is a copy-paste artifact, so "renders" is not enough — it has to
  // parse. The angle-bracket fill convention (`<verb the object>`) shipped
  // presets whose text children read as unclosed elements; class 9 now blocks
  // that at the validator, and this parses the real emitted string to prove it.
  // Gapped patterns (D59) are excluded: renderPreset intentionally returns
  // null for those (no manifest component to render), which emit-patterns.ts
  // surfaces as blocked: true / preset: null rather than a parse failure.
  it("every shipped ungapped preset parses as JSX", () => {
    for (const { id, pattern, withOptional } of variants) {
      const preset = renderPreset(pattern, manifest.components, { withOptional });
      expect(preset, `${id} has no preset`).not.toBeNull();
      // A pattern with state or inputs renders as a whole module (D143).
      const source = /^import /m.test(preset!) ? preset! : `const _ = (\n${preset});\n`;
      const { diagnostics } = ts.transpileModule(source, {
        compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext },
        fileName: "preset.tsx",
        reportDiagnostics: true,
      });
      const messages = (diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, " "));
      expect(messages, `${id} preset does not parse`).toEqual([]);
    }
  });

  // Parsing is not compiling. D143's first wrapper name, `AppShell` for
  // app-shell, parsed and passed check while colliding with the `AppShell` it
  // imports (TS2440; esbuild drops the import and the wrapper recurses). This
  // type-checks every preset against the built package's declarations.
  it("every shipped ungapped preset type-checks against the package (D143)", () => {
    const dir = join(root, ".preset-typecheck");
    const files = new Map<string, string>();
    for (const { id, pattern, withOptional } of variants) {
      const preset = renderPreset(pattern, manifest.components, { withOptional })!;
      const source = preset.startsWith("import ")
        ? preset
        : `import { ${[...new Set([...preset.matchAll(/<([A-Z][A-Za-z0-9]*)/g)].map((m) => m[1]))].sort().join(", ")} } from "@handamade/psi-react";\nexport const preset = (\n${preset});\n`;
      files.set(join(dir, `${id}.tsx`), source);
    }
    // D169: an authored preset's props are exactly the inputs its pattern lists.
    for (const { id, pattern } of variants) {
      if (pattern.module === undefined) continue;
      const file = join(dir, `${id}.tsx`);
      if (!pattern.inputs?.length) {
        files.set(file, `${files.get(file)}\nexport const noProps: () => unknown = ${wrapperName(id)};\n`);
        continue;
      }
      files.set(
        file,
        `${files.get(file)}
interface Declared { ${pattern.inputs.map((i) => `${i.key}: ${i.type};`).join(" ")} }
type Props = Parameters<typeof ${wrapperName(id)}>[0];
export const listed = (p: Declared): Props => p;
export const missing = (p: Props): Declared => p;
export const keys = (k: keyof Props): keyof Declared => k;
`,
      );
    }
    const options: ts.CompilerOptions = {
      strict: true,
      // Stricter than most apps, so a pasted preset compiles in all of them.
      noUncheckedIndexedAccess: true,
      noUnusedLocals: true,
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2022,
      skipLibCheck: true,
      noEmit: true,
      baseUrl: root,
      paths: { "@handamade/psi-react": ["dist/index.d.ts"] },
      types: [],
    };
    const host = ts.createCompilerHost(options);
    const { getSourceFile, fileExists, readFile } = host;
    host.fileExists = (f) => files.has(f) || fileExists.call(host, f);
    host.readFile = (f) => files.get(f) ?? readFile.call(host, f);
    host.getSourceFile = (f, lang, ...rest) => {
      const text = files.get(f);
      return text !== undefined ? ts.createSourceFile(f, text, lang) : getSourceFile.call(host, f, lang, ...rest);
    };
    const program = ts.createProgram([...files.keys()], options, host);
    const messages = [...files.keys()].flatMap((f) => {
      const sf = program.getSourceFile(f)!;
      const id = f.slice(dir.length + 1, -".tsx".length);
      return [...program.getSyntacticDiagnostics(sf), ...program.getSemanticDiagnostics(sf)].map(
        (d) => `${id}: ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`,
      );
    });
    expect(files.size).toBeGreaterThanOrEqual(20);
    expect(messages).toEqual([]);
    // About a second alone; a full compile, so it needs room on a busy machine.
  }, 30_000);
});

// D169: a hand-written preset and its recipe are two files. The type check
// above holds the props to `inputs`; this holds the rest.
describe("an authored preset matches its recipe (D169)", () => {
  const authored = patterns.filter((p) => p.module !== undefined);
  const toolbar = authored.find((p) => p.id === "table-toolbar")!;

  it("covers the frame of an app, the table toolbar's four, the filter popover and the date range filter", () => {
    expect(authored.map((p) => p.id)).toEqual(["active-filters", "app-shell", "column-settings", "date-range-filter", "export-menu", "filter-popover", "table-toolbar"]);
  });

  it.each(authored.map((p) => [p.id, p] as const))("%s: same components, props, icons and words", (_id, pattern) => {
    expect(recipeMismatches(pattern)).toEqual([]);
  });

  // The guard, exercised: without these, the test above only proves that the
  // two agree today.
  it.each([
    ["a component", /<Tag\b/g, "<Mark", "no <Tag> with onDismiss"],
    ["a named prop", / onDismiss=/g, " onGone=", "no <Tag> with onDismiss"],
    ["a literal prop's value", /variant="accent"/g, 'variant="neutral"', 'no <Button> with variant="accent"'],
    ["a word", /Clear all/g, "Reset", 'content "clear-label"'],
  ])("fails when the module lacks %s", (_what, from, to, message) => {
    const broken = { ...toolbar, module: toolbar.module!.replace(from, to) };
    expect(broken.module).not.toBe(toolbar.module);
    expect(recipeMismatches(broken).join("\n")).toContain(message);
  });

  it("fails when the module uses a component the recipe does not list", () => {
    const broken = { ...toolbar, module: toolbar.module!.replace("import { Button,", "import { Button, Card,") };
    expect(recipeMismatches(broken)).toEqual(["the module uses Card, which the recipe does not list"]);
  });
});

describe("declared affordances resolve (D71)", () => {
  it("row-actions requires the ellipsis icon, and it exists", () => {
    const rowActions = patterns.find((p) => p.id === "row-actions")!;
    expect(rowActions.requires).toEqual([
      { content: "trigger-icon", kind: "icon", name: "IconMoreHorizontal" },
    ]);
    expect(icons).toContain("IconMoreHorizontal");
  });

  it("row-actions names its row, and app-shell folds its sidebar with an icon button and has icons to fold to (D216)", () => {
    const row = renderPreset(patterns.find((p) => p.id === "row-actions")!, manifest.components)!;
    expect(row).toContain("aria-label={label}");
    expect(row).toContain("  label: string;");
    expect(row.match(/aria-label/g)).toHaveLength(1); // the menu is named by its button (D179)

    const shell = renderPreset(patterns.find((p) => p.id === "app-shell")!, manifest.components)!;
    expect(shell).toMatch(/<IconButton[^>]*aria-label="Menu"[^>]*aria-controls="sidebar"/);
    expect(shell).toContain("<IconMenu />");
    // From the hook, which closes the sidebar in a narrow window (D239).
    expect(shell).toContain("onSidebarOpenChange, expanded, toggle } = useAppShellSidebar();");
    expect(shell).toContain("onSidebarOpenChange={onSidebarOpenChange}"); // what the rail needs to open
    expect(shell.match(/icon=\{<Icon\w+ \/>\}/g)).toHaveLength(3); // each top-level entry
  });

  it("would block row-actions if the icon vanished", () => {
    // The guard, exercised: strip the roster and the pattern must go blocked.
    // Without this the test above only proves the icon is present today.
    const rowActions = patterns.find((p) => p.id === "row-actions")!;
    const { gaps } = validatePatterns([rowActions], manifest.components, contracts, [], attributes);
    expect(gaps["row-actions"]).toEqual(["IconMoreHorizontal"]);
  });

  it("renders the icon into the preset rather than prose", () => {
    const rowActions = patterns.find((p) => p.id === "row-actions")!;
    const preset = renderPreset(rowActions, manifest.components)!;
    expect(preset).toContain("<IconMoreHorizontal />");
    expect(preset).not.toContain("[icon]");
  });

  it("detail-drawer's body is a real DescriptionList, not a sentence", () => {
    const drawer = patterns.find((p) => p.id === "detail-drawer")!;
    const preset = renderPreset(drawer, manifest.components)!;
    expect(preset).toContain("<DescriptionList");
    expect(preset).toContain("<DescriptionItem term=");
    expect(preset).not.toContain("key-value summary of the selected record");
  });
});

describe("the manifest describes children (D72)", () => {
  // react-docgen-typescript reports `children` only when the declaration
  // carries a JSDoc comment — not because of propFilter, extends, or the type
  // spelling, all of which D70 wrongly blamed and D72 disproved with a probe.
  const TAKES_NO_CHILDREN = ["Input", "Textarea", "Pagination", "MenuSeparator", "CursorPagination", "Skeleton", "CopyButton", "Count", "Meter", "Combobox", "FileInput", "NumberInput", "Calendar", "DatePicker", "DateRangePicker", "StatusGlyph", "TableSortMark", "Divider", "Price", "RollingFigure"];

  it("lists children for every component that accepts it", () => {
    const missing = manifest.components
      .filter((c: { name: string; props: { name: string }[] }) => !TAKES_NO_CHILDREN.includes(c.name))
      .filter((c: { props: { name: string }[] }) => !c.props.some((p) => p.name === "children"))
      .map((c: { name: string }) => c.name);
    expect(missing).toEqual([]);
  });

  it("omits children from the ones that take none", () => {
    // Publishing a prop that does not apply is worse than omitting one that
    // does — an agent cross-checking the manifest would pass children to an
    // <input>.
    for (const name of TAKES_NO_CHILDREN) {
      const c = manifest.components.find((x: { name: string }) => x.name === name);
      expect(c.props.some((p: { name: string }) => p.name === "children"), name).toBe(false);
    }
  });

  it("aligns filter-form on its controls, so a field's error line can hang below (D92)", () => {
    const filterForm = patterns.find((p) => p.id === "filter-form")!;
    expect(filterForm.compose.props?.align).toBe("start");
    const preset = renderPreset(filterForm, manifest.components)!;
    expect(preset).toContain('align="start"');
    expect(preset).not.toContain('align="end"');
    // The restriction D87 imposed is gone, and the two costs of D92 are stated.
    expect(filterForm.intent).not.toMatch(/no description or error line/);
    expect(filterForm.intent).toMatch(/error line is the Field's own/);
    expect(filterForm.intent).toMatch(/one line/);
  });

  it("gives filter-toolbar's controls accessible names (D73)", () => {
    const preset = renderPreset(patterns.find((p) => p.id === "filter-toolbar")!, manifest.components)!;
    expect(preset).toContain('<Input aria-label=');
    expect(preset).toMatch(/<Select\s+aria-label=/);
  });
});

describe("every icon is importable from the package root", () => {
  // Shipped broken in 0.14.0: IconMoreHorizontal was added to
  // src/icons/index.ts but not to the hand-written re-export list in
  // src/index.ts, so `row-actions`' preset emitted <IconMoreHorizontal /> —
  // code no consumer could compile. The build was green; only the D68 external
  // consumer run against the published tarball caught it.
  it("re-exports every icon in the barrel from src/index.ts", () => {
    const barrel = readFileSync(join(root, "src/icons/index.ts"), "utf8");
    const inBarrel = [...new Set([...barrel.matchAll(/\b(Icon[A-Za-z0-9]+)\b/g)].map((m) => m[1]))];
    const missing = inBarrel.filter((n) => !icons.includes(n));
    expect(missing).toEqual([]);
  });

  it("has a file on disk for every icon the root exports", () => {
    // The other direction: a name re-exported but deleted would break the build,
    // but this pins the two lists as the same set rather than merely overlapping.
    expect(icons.length).toBeGreaterThan(0);
    for (const n of icons) {
      expect(existsSync(join(root, "src/icons", `${n}.tsx`)), n).toBe(true);
    }
  });
});
