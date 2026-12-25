import { describe, it, expect, beforeAll } from "vitest";
import { renderAgentsBlock, applyBlock, START_MARKER, END_MARKER } from "../src/init.js";
import type { PsiIndex } from "../src/types.js";
import { loadTestIndex } from "./test-index.js";

let index: PsiIndex;
let block: string;

beforeAll(async () => {
  index = await loadTestIndex();
  block = renderAgentsBlock(index);
});

describe("renderAgentsBlock", () => {
  it("is marker-delimited and versioned", () => {
    expect(block.startsWith(START_MARKER)).toBe(true);
    expect(block.trimEnd().endsWith(END_MARKER)).toBe(true);
    expect(block).toContain("0.0.0-test");
  });

  it("carries the house rules and every component with its axes", () => {
    expect(block).toContain("24 | 32 | 40 | 48");
    expect(block).toContain("utilities.css");
    expect(block).toContain("@handamade/psi-react/styles");
    expect(block).toContain("@handamade/psi-charts/styles");
    expect(block).toContain("data-psi-theme");
    for (const c of index.components) expect(block).toContain(`- ${c.name}`);
    expect(block).toContain("accent-subtle");
  });

  it("names the charts from the index, not from a list of its own (D205)", () => {
    const charts = index.components.filter((c) => c.package === "@handamade/psi-charts");
    expect(block).toContain(`(@handamade/psi-charts: ${charts.map((c) => c.name).join(", ")})`);
    const renamed = { ...index, components: [...index.components, { ...charts[0], name: "PieChart" }] };
    expect(renderAgentsBlock(renamed)).toContain("ChartTable, PieChart)");
  });

  it("lists every family of utility classes, from the index (D208)", () => {
    const { families } = index.topics.utilities as { families: Array<{ prefix: string }> };
    expect(families.length).toBeGreaterThan(5);
    const line = block.split("\n").find((l) => l.startsWith("- Utility classes"))!;
    expect(line.match(/`[^`]+`/g)!.map((c) => c.slice(1, -1))).toEqual([...families.map((f) => f.prefix), "topic:utilities"]);
    expect(renderAgentsBlock({ ...index, topics: {} })).not.toContain("- Utility classes");
  });

  it("includes both MCP connection methods", () => {
    expect(block).toContain("https://psi.kurkin.de/mcp");
    expect(block).toContain("npx @handamade/psi-mcp");
  });

  it("carries the pattern-first house rule (D43/D44)", () => {
    expect(block).toContain("search for a matching pattern");
  });

  it("names the id that lists what the next upgrade changes (D183)", () => {
    expect(block).toContain("get `upgrade:0.0.0-test`");
  });
});

describe("applyBlock", () => {
  it("creates, preserves surroundings, and is idempotent", () => {
    const fresh = applyBlock(null, block);
    expect(fresh).toContain(START_MARKER);

    const surrounded = `# My app\n\nnotes above\n\n${block}\n\nnotes below\n`;
    const updated = applyBlock(surrounded, renderAgentsBlock({ ...index, version: "9.9.9" }));
    expect(updated).toContain("notes above");
    expect(updated).toContain("notes below");
    expect(updated).toContain("9.9.9");
    expect(updated).not.toContain("0.0.0-test");
    expect(updated.match(new RegExp(START_MARKER, "g"))!.length).toBe(1);

    expect(applyBlock(updated, renderAgentsBlock({ ...index, version: "9.9.9" }))).toBe(updated);
  });

  it("appends to a file without markers", () => {
    const out = applyBlock("# Existing content\n", block);
    expect(out.startsWith("# Existing content")).toBe(true);
    expect(out).toContain(START_MARKER);
  });
});
