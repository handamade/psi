import { describe, expect, it } from "vitest";
import { CHARTS_INDEX_INTRO, COMPONENTS_INDEX_INTRO, componentEntries, componentsIndexMd } from "../lib/components-index";

describe("componentsIndexMd", () => {
  it("lists each component in order, linked to its markdown twin, with its summary", () => {
    const md = componentsIndexMd([
      { slug: "app-shell", title: "AppShell", summary: "The page frame." },
      { slug: "button", title: "Button", summary: "Starts an action." },
    ]);
    expect(md).toBe(
      `# Components\n\n${COMPONENTS_INDEX_INTRO}\n\n` +
        "- [AppShell](https://psi.kurkin.de/docs/components/app-shell.md): The page frame.\n" +
        "- [Button](https://psi.kurkin.de/docs/components/button.md): Starts an action.\n",
    );
  });

  it("lists chart pages after the rest, under their own Charts heading (D166)", () => {
    const md = componentsIndexMd([
      { slug: "button", title: "Button", summary: "Starts an action." },
      { slug: "bar-chart", title: "BarChart", summary: "Bars by category.", package: "@handamade/psi-charts" },
    ]);
    expect(md).toBe(
      `# Components\n\n${COMPONENTS_INDEX_INTRO}\n\n` +
        "- [Button](https://psi.kurkin.de/docs/components/button.md): Starts an action.\n\n" +
        `## Charts\n\n${CHARTS_INDEX_INTRO}\n\n` +
        "- [BarChart](https://psi.kurkin.de/docs/components/bar-chart.md): Bars by category.\n",
    );
  });

  it("gives every chart page an entry, after every react page", () => {
    const entries = componentEntries();
    const firstChart = entries.findIndex((e) => e.package);
    expect(entries.slice(firstChart).every((e) => e.package === "@handamade/psi-charts")).toBe(true);
    expect(entries.filter((e) => e.package).map((e) => e.slug)).toEqual(["bar-chart", "candlestick-chart", "chart-table", "line-chart", "sparkline", "stat"]);
  });
});
