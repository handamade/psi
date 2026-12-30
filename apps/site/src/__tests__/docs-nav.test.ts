import { describe, expect, it } from "vitest";
import { componentPages } from "@handamade/psi-docs";
import { docsNav } from "../content/docs-nav";

describe("docsNav", () => {
  it("has Get started, Components, Charts and Tokens, in that order", () => {
    expect(docsNav.map((s) => s.label)).toEqual(["Get started", "Components", "Charts", "Tokens"]);
  });

  it("lists react pages under Components and psi-charts pages under Charts (D166)", () => {
    const hrefsOf = (label: string) => docsNav.find((s) => s.label === label)!.links.map((l) => l.href);
    const href = (slug: string) => `/docs/components/${slug}/`;
    expect(hrefsOf("Components")).toEqual(componentPages.filter((p) => !p.package).map((p) => href(p.slug)));
    expect(hrefsOf("Charts")).toEqual(componentPages.filter((p) => p.package === "@handamade/psi-charts").map((p) => href(p.slug)));
    expect(hrefsOf("Charts")).toContain("/docs/components/bar-chart/");
  });

  it("lists the icons page and the color map under Get started, after Explore (D217, D236)", () => {
    expect(docsNav[0].links.slice(0, 4).map((l) => l.href)).toEqual(["/docs/", "/docs/explore/", "/docs/icons/", "/docs/color-map/"]);
  });

  it("uses absolute /docs/ hrefs ending in a slash, each once", () => {
    const hrefs = docsNav.flatMap((s) => s.links.map((l) => l.href));
    expect(hrefs.every((h) => h.startsWith("/docs/") && h.endsWith("/"))).toBe(true);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
