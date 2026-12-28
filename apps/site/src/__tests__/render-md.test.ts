import { describe, expect, it } from "vitest";
import { mdToHtml, slugify, splitSections, wrapTables } from "../lib/render-md";

describe("wrapTables (D217)", () => {
  it("puts each table in a named, focusable region, named for the heading above it", () => {
    const html = wrapTables(
      '<h2 id="a">Quick <code>keys</code></h2><table><tr><td>1</td></tr></table><table><tr><td>2</td></tr></table><h3 id="b">B &amp; C</h3><table><tr><td>3</td></tr></table>',
      "Shortcuts",
    );
    expect([...html.matchAll(/<div class="docs-scroll" role="region" aria-label="([^"]*)" tabindex="0"><table>/g)].map((m) => m[1])).toEqual([
      "Quick keys", "Quick keys 2", "B &amp; C",
    ]);
    expect(html.match(/<\/table><\/div>/g)).toHaveLength(3);
  });

  it("names a table above every heading for the page", () => {
    expect(wrapTables("<table></table>", "Shortcuts")).toContain('aria-label="Shortcuts"');
  });
});

describe("splitSections (D217)", () => {
  it("cuts a page's markdown at its headings and leaves out its title", () => {
    expect(splitSections("# Color tokens\n\nIntro.\n\n## Up, down, buy and sell\n\nA\n\n### Nested corners\n\nB\n")).toEqual([
      { depth: 0, text: "", slug: "", md: "Intro." },
      { depth: 2, text: "Up, down, buy and sell", slug: "up-down-buy-and-sell", md: "A" },
      { depth: 3, text: "Nested corners", slug: "nested-corners", md: "B" },
    ]);
  });
  it("keeps the anchors the pages had", () => {
    expect(["Z-index", "Semantic colours", "Focus ring"].map(slugify)).toEqual(["z-index", "semantic-colours", "focus-ring"]);
  });
});

describe("a code block", () => {
  it("is reached by the keyboard, since a long line scrolls inside it", () => {
    expect(mdToHtml('```tsx\n<Stack gap={16} />\n```')).toContain('<pre tabindex="0"><code class="language-tsx">');
  });
});
