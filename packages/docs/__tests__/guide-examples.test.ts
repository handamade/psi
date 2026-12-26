import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** D228: a recipe in a guide is cut from an example, which is type-checked, runs
 * on its page and is tried in a browser. The recipe has the example's lines, one
 * after another, and a line of "…" wherever some are left out. */
const RECIPES = [
  { guide: "forms", starts: "const [kind, setKind]", example: "toolbar/dependent-field" },
  { guide: "forms", starts: "const NONE = {", example: "toolbar/clear-filters" },
  { guide: "focus", starts: "const barRef = useRef", example: "table/approve-selected" },
];

const root = join(__dirname, "..");
const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

describe("a guide's recipe is the example it names (D228)", () => {
  it.each(RECIPES)("$guide: $example", ({ guide, starts, example }) => {
    const text = readFileSync(join(root, "guides", `${guide}.mdx`), "utf8");
    const recipe = [...text.matchAll(/```tsx\n([\s\S]*?)```/g)].map((m) => m[1]).filter((code) => code.startsWith(starts));
    expect(recipe).toHaveLength(1);
    expect(text).toContain(`as \`${example.split("/")[1]}\``);

    const source = lines(readFileSync(join(root, "examples", `${example}.tsx`), "utf8"));
    let from = 0;
    for (const part of lines(recipe[0]).join("\n").split(/^…$/m)) {
      const block = lines(part);
      const at = source.findIndex((_, i) => i >= from && block.every((line, n) => source[i + n] === line));
      expect(at === -1 ? block : [], `not in ${example} one after another`).toEqual([]);
      from = at + block.length;
    }
  });
});
