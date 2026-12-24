import { beforeAll, describe, expect, it } from "vitest";

import { MAX_CODE, checkMarkdown } from "../src/check/index.js";
import { tagOf, walk, type AnyNode } from "../src/check/parse.js";
import type { PsiIndex } from "../src/types.js";
import { loadTestIndex } from "./test-index.js";

let index: PsiIndex;
beforeAll(async () => {
  index = await loadTestIndex();
});
const run = (code: string) => {
  expect(code.length).toBeLessThanOrEqual(MAX_CODE);
  return checkMarkdown(code, index);
};
const listed = (md: string) => md.split("\n").filter((l) => /^- `\d+:\d+` \*\*/.test(l));
const LETTERS = "abcdefghijklmnopqrstuvwxyz";

describe("check: a bounded answer (D205)", () => {
  it("lists the first 50 findings in source order, and says how many it left out", () => {
    const md = run(`<Button ${"q ".repeat(120)}>x</Button>`);
    expect(md).toContain("120 problems; the first 50 are listed.");
    expect(listed(md)).toHaveLength(50);
    expect(listed(md)[0]).toContain("`1:9`");
    expect(listed(md)[49]).toContain(`\`1:${9 + 49 * 2}\``);
    expect(md).toContain("70 more problems are not listed. Fix these and check again.");
  });

  it("says nothing about a cap it did not reach", () => {
    const md = run(`<Button ${"q ".repeat(50)}>x</Button>`);
    expect(md).toContain("50 problems.");
    expect(listed(md)).toHaveLength(50);
    expect(md).not.toContain("not listed");
  });

  it("stays small and quick on 20,000 characters of attributes, repeated or all different", () => {
    const repeated = Array.from({ length: 9900 }, (_, i) => LETTERS[i % 26]).join(" ");
    const different = Array.from({ length: 4900 }, (_, i) => `${LETTERS[i % 26]}${LETTERS[Math.floor(i / 26) % 26]}${LETTERS[Math.floor(i / 676)]}`).join(" ");
    for (const attrs of [repeated, different]) {
      const start = performance.now();
      const md = run(`<Button ${attrs}>x</Button>`);
      expect(md.length).toBeLessThan(12_000);
      // 1,700 ms before the lookup was kept; the limit is loose for a busy machine.
      expect(performance.now() - start).toBeLessThan(1_500);
    }
  });

  it("caps the not-checked and the skipped lists, and cuts a long name", () => {
    const unknown = run(`<>${Array.from({ length: 100 }, (_, i) => `<Zz${i} />`).join("")}</>`);
    expect(unknown).toContain("Zz19 (not a Psi export), and 80 more.");
    expect(unknown).not.toContain("Zz20");
    const spreads = run(`<>${"<Button {...a}/>".repeat(100)}</>`);
    expect(spreads).toContain("and 80 more.");
    for (const code of [`<Button ${"a".repeat(15_000)}>x</Button>`, `<${"Z".repeat(15_000)} />`, `<Button variant="${"a".repeat(15_000)}">x</Button>`]) {
      const md = run(code);
      expect(md.length).toBeLessThan(1_000);
      expect(md).toContain("…");
    }
  });
});

describe("check: deep code (D205)", () => {
  it("reads a member chain thousands of levels deep", () => {
    const md = run(`<A${".b".repeat(9_900)} />`);
    expect(md).toContain("No problems found.");
    expect(md).toContain("(member expression)");
    expect(md.length).toBeLessThan(400);
  });

  it("reads fragments, elements and Fields nested thousands deep, in time", () => {
    const nest = (open: string, close: string, n: number) => open.repeat(n) + close.repeat(n);
    const start = performance.now();
    for (const code of [`<DescriptionList>${nest("<>", "</>", 1_500)}</DescriptionList>`, nest("<a>", "</a>", 1_500), nest('<Field label="a">', "</Field>", 700)]) {
      expect(run(code)).toContain("## Checked");
    }
    expect(performance.now() - start).toBeLessThan(3_000);
  });

  it("says when code is nested too deeply for the parser", () => {
    const md = run("(".repeat(9_900) + "1" + ")".repeat(9_900));
    expect(listed(md)).toEqual(["- `1:1` **parse** The code is nested too deeply to read. Check a smaller part of it."]);
  });

  it("walks in source order and hands each node's value down to its children", () => {
    const leaf = (name: string) => ({ type: "Leaf", name });
    const tree = { type: "Root", a: [leaf("1"), { type: "Mark", child: leaf("2") }], b: leaf("3") } as unknown as AnyNode;
    const seen: string[] = [];
    walk(tree, "out", (n, from) => {
      if (n.type === "Leaf") seen.push(`${n.name}:${from}`);
      return n.type === "Mark" ? "in" : from;
    });
    expect(seen).toEqual(["1:out", "2:in", "3:out"]);
  });

  it("names a tag as written", () => {
    const id = (name: string) => ({ type: "JSXIdentifier", name });
    expect(tagOf({ type: "JSXMemberExpression", object: { type: "JSXMemberExpression", object: id("A"), property: id("B") }, property: id("C") })).toBe("A.B.C");
    expect(tagOf({ type: "JSXNamespacedName" })).toBeNull();
  });
});

describe("check: sibling elements and real syntax errors (D205)", () => {
  const parseErrors = (code: string) => listed(run(code)).filter((l) => l.includes("**parse**"));

  it("reads siblings that end in a semicolon, at their own positions", () => {
    const md = run('<Button>A</Button>\n<Button size="md">B</Button>;');
    expect(listed(md)).toHaveLength(1);
    expect(listed(md)[0]).toContain("`2:9` **invalid-value**");
    for (const code of ["<Button>A</Button><Button>B</Button> ;\n", "<Button>A</Button>\n<Button>B</Button>;\n<Button>C</Button>;"]) {
      expect(run(code), code).toContain("No problems found.");
    }
  });

  it("still reads siblings with words between them", () => {
    expect(run("<Button>A</Button> or <Button>B</Button>")).toContain("No problems found.");
  });

  it.each([
    "<Button>A</Button>\nlet y = ;",
    "<Button>A</Button>\nlet y = ;\n<Button>B</Button>",
    "<Button>A</Button>\nfoo(;",
    "<Button>A</Button>\nfoo bar;",
    "<Button>A</Button>\n<Button>B;",
  ])("reports the syntax error in %j", (code) => {
    expect(parseErrors(code)).toHaveLength(1);
  });
});
