import { describe, it, expect } from "vitest";
import { fileURLToPath } from "node:url";
import { buildIndex } from "../src/index-builder.js";

const pkgs = fileURLToPath(new URL("../..", import.meta.url));

// Runs against the REAL sibling dist output — doubles as an
// artifact-shape regression gate (spec: Testing).
const inputs = {
  tokensDist: `${pkgs}tokens/dist`,
  reactDist: `${pkgs}react/dist`,
  reactDocs: `${pkgs}react/docs`,
  chartsDist: `${pkgs}charts/dist`,
  chartsDocs: `${pkgs}charts/docs`,
  version: "0.0.0-test",
  upgrades: [],
};

describe("buildIndex", () => {
  it("indexes every manifest component with props and doc text", async () => {
    const index = await buildIndex(inputs);
    expect(index.components.length).toBeGreaterThanOrEqual(11);
    const button = index.components.find((c) => c.name === "Button");
    expect(button).toBeDefined();
    const variant = button!.props.find((p) => p.name === "variant");
    expect(variant!.type).toContain("accent-subtle");
    expect(button!.doc).toContain("Button");
  });

  it("carries attribute sets, contracts and the export surface (D129)", async () => {
    const index = await buildIndex(inputs);
    const button = index.components.find((c) => c.name === "Button")!;
    expect(button.attributes).toBe("ButtonHTMLAttributes");
    expect(index.attributeSets[button.attributeSet!]).toContain("onClick");
    expect(index.contracts.interactive).toContain("Button");
    expect(index.exports).toEqual(expect.arrayContaining(["Button", "ButtonProps", "IconPlus"]));
  });

  it("indexes tokens with formula and per-theme values", async () => {
    const index = await buildIndex(inputs);
    expect(index.themes).toEqual(["light", "dark", "acme", "ember"]);
    const bg = index.tokens.find((t) => t.name === "bgPrimary");
    expect(bg!.formula).toBe("slot(canvas)");
    for (const theme of index.themes) {
      expect(bg!.values[theme].hex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(bg!.values[theme].oklch.l).toBeTypeOf("number");
    }
  });

  it("exposes guidance keys and getting-started as topics", async () => {
    const index = await buildIndex(inputs);
    for (const key of ["variants", "rules", "states", "motion", "getting-started"]) {
      expect(index.topics[key]).toBeDefined();
    }
    expect(index.scales).toHaveProperty("space");
    expect(index.version).toBe("0.0.0-test");
  });

  it("getting-started lists the component styles import (HAN-16)", async () => {
    const index = await buildIndex(inputs);
    const gs = index.topics["getting-started"] as { cssImports: string[] };
    expect(gs.cssImports.some((l) => l.includes("@handamade/psi-react/styles"))).toBe(true);
  });

  it("exposes themes and scales as topics (HAN-16)", async () => {
    const index = await buildIndex(inputs);
    const themes = index.topics.themes as { themes: string[]; customerThemes: string };
    expect(themes.themes).toEqual(["light", "dark", "acme", "ember"]);
    expect(themes.customerThemes).toContain("acme");
    expect(index.topics.scales).toHaveProperty("space");
    expect(index.topics.scales).toHaveProperty("radius");
  });

  it("every component carries a non-empty description (HAN-16)", async () => {
    const index = await buildIndex(inputs);
    for (const c of index.components) {
      expect(c.description, `${c.name} has no description`).not.toBe("");
    }
  });

  it("passes slot contracts through (D45)", async () => {
    const index = await buildIndex(inputs);
    const button = index.components.find((c) => c.name === "Button");
    expect(button!.slots).toEqual([]);
    const dialog = index.components.find((c) => c.name === "Dialog");
    expect(dialog!.slots.map((s) => s.name)).toEqual(["title", "body", "footer"]);
  });

  it("indexes patterns from react/dist/patterns.json (D47/D48)", async () => {
    const index = await buildIndex(inputs);
    expect(index.patterns.length).toBeGreaterThanOrEqual(3);
    const destructiveConfirm = index.patterns.find((p) => p.id === "destructive-confirm");
    expect(destructiveConfirm).toBeDefined();
    expect(destructiveConfirm!.blocked).toBe(false);
    expect(destructiveConfirm!.preset).toBeTypeOf("string");
  });

  it("indexes the chart components, each with its package (D166)", async () => {
    const index = await buildIndex(inputs);
    const line = index.components.find((c) => c.name === "LineChart");
    expect(line).toMatchObject({ package: "@handamade/psi-charts" });
    expect(line!.doc).toContain("LineChart");
    expect(index.components.find((c) => c.name === "Button")!.package).toBe("@handamade/psi-react");
    for (const name of ["BarChart", "LineChart", "CandlestickChart", "Sparkline", "Stat", "ChartTable"]) {
      expect(index.components.find((c) => c.name === name)?.package, name).toBe("@handamade/psi-charts");
    }
  });

  it("lists each package's exports, and keeps exports react's (D166)", async () => {
    const index = await buildIndex(inputs);
    expect(Object.keys(index.packages).sort()).toEqual(["@handamade/psi-charts", "@handamade/psi-react"]);
    const charts = index.packages["@handamade/psi-charts"];
    expect(charts).toEqual(expect.arrayContaining(["BarChart", "BarChartProps", "TypedTable"]));
    expect(charts).toEqual([...charts].sort());
    expect(charts.some((n) => n.startsWith("type "))).toBe(false);
    expect(index.packages["@handamade/psi-react"]).toEqual(index.exports);
    expect(index.exports).not.toContain("BarChart");
  });

  it("keeps every attributeSet index valid across both packages (D166)", async () => {
    const index = await buildIndex(inputs);
    for (const c of index.components) {
      if (c.attributeSet !== null) expect(index.attributeSets[c.attributeSet], c.name).toBeDefined();
    }
    const button = index.components.find((c) => c.name === "Button")!;
    expect(index.attributeSets[button.attributeSet!]).toContain("onClick");
  });

  it("getting-started names every chart, from the manifest (D205)", async () => {
    const index = await buildIndex(inputs);
    const gs = index.topics["getting-started"] as { charts: string };
    const charts = index.components.filter((c) => c.package === "@handamade/psi-charts").map((c) => c.name);
    expect(gs.charts).toContain(` — ${charts.join(", ")} on visx 4`);
    for (const c of index.components) expect([true, false, null], c.name).toContain(c.forwardsRest);
  });

  it("getting-started names the charts package and its stylesheet (D166)", async () => {
    const index = await buildIndex(inputs);
    const gs = index.topics["getting-started"] as { install: string; charts: string; cssImports: string[] };
    expect(gs.install).toBe("npm install @handamade/psi-tokens @handamade/psi-react");
    expect(gs.charts).toContain("npm install @handamade/psi-charts");
    expect(gs.cssImports).toHaveLength(6);
    expect(gs.cssImports[5]).toMatch(/^@handamade\/psi-charts\/styles/);
  });
});
