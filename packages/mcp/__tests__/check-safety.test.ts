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
      // 1,700 ms when every name was looked up; the limit is loose for a busy machine.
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

describe("check: a limit on time (D205)", () => {
  // Each further level doubles the parser's work: 25 levels are minutes.
  const endless = "<T>({x=".repeat(25) + "1" + "})".repeat(25);

  it("stops code that would keep the parser busy for minutes", () => {
    const start = performance.now();
    const md = checkMarkdown(endless, index, 200);
    expect(performance.now() - start).toBeLessThan(3_000);
    expect(listed(md)).toEqual(["- `1:1` **parse** The code takes too long to read. Check a smaller part of it."]);
    // And the next check is not disturbed.
    expect(run("<Button>A</Button>")).toContain("No problems found.");
  });

  it("has a limit of its own", () => {
    const start = performance.now();
    expect(run(endless)).toContain("takes too long to read");
    expect(performance.now() - start).toBeLessThan(10_000);
  }, 20_000);

  it("reads a const once, however many charts and items share it", () => {
    const shared = `const b = 1${" as A".repeat(1_200)};const columns=[${"b,".repeat(3_000)}];`;
    const charts = (open: string) => `${open}<>${'<Stat data={{columns}}/>'.repeat(300)}</>`;
    const start = performance.now();
    expect(run(charts(shared))).toContain("The first 50".toLowerCase());
    expect(run(charts(`const columns=[${"[],".repeat(3_000)}];`))).toContain("the first 50");
    expect(performance.now() - start).toBeLessThan(1_500);
  });

  it("reads long runs of semicolons and comments that never end", () => {
    const start = performance.now();
    for (const between of [`x${";".repeat(19_000)}y`, `x${"; ".repeat(9_000)}y`, "/*".repeat(9_000), `${"/ ".repeat(9_000)}`]) run(`<a/>${between}<b/>`);
    expect(performance.now() - start).toBeLessThan(1_500);
  });
});

describe("check: sibling elements and real syntax errors (D205)", () => {
  const parseErrors = (code: string) => listed(run(code)).filter((l) => l.includes("**parse**"));

  it("reads siblings that end in a semicolon, at their own positions", () => {
    const md = run('<Button>A</Button>\n<Button size="md">B</Button>;');
    expect(listed(md)).toHaveLength(1);
    expect(listed(md)[0]).toContain("`2:9` **invalid-value**");
    expect(listed(run('<Button>A</Button>\n// {a} <b>\n<Button size="md">B</Button>'))[0]).toContain("`3:9` **invalid-value**");
    for (const code of ["<Button>A</Button><Button>B</Button> ;\n", "<Button>A</Button>\n<Button>B</Button>;\n<Button>C</Button>;"]) {
      expect(run(code), code).toContain("No problems found.");
    }
  });

  it("still reads siblings with words or comments between them", () => {
    for (const between of [" or ", " = ", "\n// variant=\"ghost\" for the quiet one\n", "\n/* size=24; */\n", "\n// see https://example.com/a;\n", "\n// pass {size} here;\n"]) {
      expect(run(`<Button>A</Button>${between}<Button>B</Button>`), between).toContain("No problems found.");
    }
    for (const between of ["\n// quiet one\n", "\n/* the quiet\n one */\n", "\n// pass {size} here\n", '\n  // <Button size="md">old</Button>\n']) {
      expect(run(`<Button>A</Button>${between}<Button>B</Button>;`), between).toContain("No problems found.");
    }
  });

  it.each([
    "<Button>A</Button>\nlet y = ;",
    "<Button>A</Button>\nlet = 1; // why\n<Button>B</Button>",
    "<Button>A</Button>\nlet y = ;\n<Button>B</Button>",
    "<Button>A</Button>\nfoo(;",
    "<Button>A</Button>\nfoo bar;",
    "<Button>A</Button>\n<Button>B;",
  ])("reports the syntax error in %j", (code) => {
    expect(parseErrors(code)).toHaveLength(1);
  });
});
