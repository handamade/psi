import { describe, expect, it } from "vitest";
import { claimedRange, rangeProblems, specNumbers } from "./decision-range.mjs";

const line = (range) => `- Specs live in \`docs/\` (decision log **${range}** in the specs).`;
const spec = (n) => ({ file: `2026-01-01-d${n}-x-design.md`, text: `# X (D${n})\n\nAfter D12.` });

describe("the decision range in CLAUDE.md (D208)", () => {
  it("reads ranges and single numbers", () => {
    expect([...claimedRange(line("D1–D3, D5, D7-D8"))]).toEqual([1, 2, 3, 5, 7, 8]);
    expect(claimedRange("no list here")).toBeNull();
    expect(claimedRange(line("D1 to D3"))).toBeNull();
  });

  it("reads a spec's own numbers, not the ones it mentions", () => {
    expect(specNumbers("2026-01-01-d80-d81-x-design.md", "# X\n\nSee D12.")).toEqual([80, 81]);
    expect(specNumbers("2026-01-01-x-design.md", "# X (D82)\n\n## Y (D83)")).toEqual([82]);
    expect(specNumbers("x.md", "# X (D210–D212)")).toEqual([210, 211, 212]);
  });

  it("finds a number that is missing, on either side", () => {
    const specs = [75, 76, 78].map(spec);
    expect(rangeProblems(line("D1–D76, D78"), specs)).toEqual([]);
    expect(rangeProblems(line("D1–D76"), specs)).toEqual([expect.stringContaining("leaves out D78, which 2026-01-01-d78-x-design.md has")]);
    expect(rangeProblems(line("D1–D78"), specs)).toEqual([expect.stringContaining("says D77 is taken")]);
    expect(rangeProblems("nothing", specs)).toEqual([expect.stringContaining("no readable range")]);
  });

  it("finds a number two specs have", () => {
    const other = { file: "2026-02-02-d76-y-design.md", text: "# Y (D76)" };
    expect(rangeProblems(line("D1–D76"), [spec(75), spec(76), other])).toEqual([expect.stringMatching(/D76 is taken twice, by 2026-01-01-d76.* and by 2026-02-02-d76/)]);
  });

  it("leaves the numbers before the first checked one alone", () => {
    expect(rangeProblems(line("D1–D75"), [spec(75), { file: "old-d9-x.md", text: "# Old (D9)" }])).toEqual([]);
  });
});
