import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { emitPatternStories, patternIdToExportName } from "./emit-pattern-stories.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

describe("patternIdToExportName", () => {
  it("PascalCases a kebab-case pattern id", () => {
    expect(patternIdToExportName("filter-toolbar")).toBe("FilterToolbar");
    expect(patternIdToExportName("data-table")).toBe("DataTable");
    expect(patternIdToExportName("action-feedback")).toBe("ActionFeedback");
  });
});

describe("emitPatternStories", () => {
  it("emits one named export per pattern, matching patterns.json 1:1", () => {
    const patterns = [
      { id: "filter-toolbar" },
      { id: "data-table" },
    ];
    const source = emitPatternStories(patterns);
    expect(source).toContain("export const FilterToolbar: Story = {");
    expect(source).toContain("export const DataTable: Story = {");
    expect((source.match(/^export const \w+: Story = \{$/gm) ?? []).length).toBe(2);
  });

  it("emits a second story for a pattern with optional parts (D177)", () => {
    const source = emitPatternStories([{ id: "destructive-confirm", presetWithOptional: "x" }]);
    expect(source).toContain('render: preset("destructive-confirm"),');
    expect(source).toContain("export const DestructiveConfirmWithOptional: Story = {");
    expect(source).toContain('render: preset("destructive-confirm", { withOptional: true }),');
  });

  it("mounts a hand-written preset in its demo screen (D169)", () => {
    const source = emitPatternStories([{ id: "table-toolbar", authored: true }]);
    expect(source).toContain("export const TableToolbar: Story = {\n  render: () => <demos.TableToolbar />,\n};");
    expect(source).not.toContain('preset("table-toolbar")');
  });

  it("double-emit is byte-identical (same discipline as emit-patterns.ts)", () => {
    const patterns = [{ id: "filter-toolbar" }];
    expect(emitPatternStories(patterns)).toBe(emitPatternStories(patterns));
  });

  it("real build output: generated file has one export per real patterns.json entry, plus one for each with optional parts", () => {
    const patternsPath = join(__dirname, "../../../packages/react/dist/patterns.json");
    const real = JSON.parse(readFileSync(patternsPath, "utf8")) as { patterns: Array<{ id: string; authored?: boolean; presetWithOptional?: string }> };
    const source = emitPatternStories(real.patterns);
    const exportCount = (source.match(/^export const \w+: Story = \{$/gm) ?? []).length;
    const withOptional = real.patterns.filter((p) => p.presetWithOptional !== undefined);
    expect(withOptional.map((p) => p.id)).toEqual(["destructive-confirm"]);
    expect(exportCount).toBe(real.patterns.length + withOptional.length);
    for (const p of real.patterns) {
      expect(source).toContain(`export const ${patternIdToExportName(p.id)}: Story = {`);
    }
  });

  it("committed Presets.stories.tsx has not drifted from what the generator currently produces", () => {
    const patternsPath = join(__dirname, "../../../packages/react/dist/patterns.json");
    const real = JSON.parse(readFileSync(patternsPath, "utf8")) as { patterns: Array<{ id: string; authored?: boolean; presetWithOptional?: string }> };
    const committedPath = join(__dirname, "../src/patterns/Presets.stories.tsx");
    const committed = readFileSync(committedPath, "utf8");
    expect(committed).toBe(emitPatternStories(real.patterns));
  });
});
