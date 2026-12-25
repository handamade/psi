// @vitest-environment node
import { describe, expect, it } from "vitest";
import { canopy } from "../examples/canopy";
import { highlight } from "../lib/highlight";
import { componentLinks } from "../lib/link-components";

const names = (source: string) => componentLinks(source).map((d) => `${source.slice(d.start, d.end)} ${d.properties.href}`);

describe("componentLinks (D217)", () => {
  it("links a name in Psi's import and where it opens a tag, and nothing else", () => {
    const source = `import { useState } from "react";
import { Button, IconMenu, TableRow, useToast } from "@handamade/psi-react";
// A Button in a comment
const Own = () => <Button aria-label="Button"><IconMenu /><Local /></Button>;`;
    expect(names(source)).toEqual([
      "Button /docs/components/button/",
      "IconMenu /docs/icons/",
      "TableRow /docs/components/table/",
      "useToast /docs/components/toast/",
      "Button /docs/components/button/",
      "IconMenu /docs/icons/",
    ]);
  });

  it("covers every name Canopy imports from Psi, and keeps the code as it is written", async () => {
    const imported = canopy.source.match(/import \{([^}]*)\} from "@handamade\/psi-react"/)![1].split(",").map((s) => s.trim()).filter(Boolean);
    const linked = new Set(componentLinks(canopy.source).map((d) => canopy.source.slice(d.start, d.end)));
    expect(imported.filter((n) => !linked.has(n))).toEqual([]);
    const linkedHtml = await highlight(canopy.source, "tsx", componentLinks(canopy.source));
    const text = (html: string) => html.replace(/<[^>]*>/g, "");
    expect(text(linkedHtml)).toBe(text(await highlight(canopy.source, "tsx")));
    expect([...linkedHtml.matchAll(/<a [^>]*>(.*?)<\/a>/g)].map((m) => text(m[1]))).toEqual(
      componentLinks(canopy.source).map((d) => canopy.source.slice(d.start, d.end)),
    );
  });
});
