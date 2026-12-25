import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { briefIn, claudeArgs, startProblems } from "./eval-start.mjs";

const init = (over) => JSON.stringify({ type: "system", subtype: "init", cwd: "/private/t/psi-eval-1", tools: ["Write", "mcp__psi__get"], mcp_servers: [{ name: "psi", status: "connected" }], plugins: [{ name: "a", path: "builtin" }], memory_paths: { auto: "/u/projects/-t-psi-eval-1/memory/" }, ...over }) + '\n{"type":"result"}\n';

describe("a generation-eval run starts with the MCP and nothing else (D208)", () => {
  it("sends the prompt without the notes to the person who runs it", () => {
    const brief = briefIn(readFileSync("tools/generation-eval/PROMPT.md", "utf8"));
    expect(brief).toMatch(/### Build this/);
    expect(brief).not.toMatch(/Run cadence|RUBRIC|runs\//);
    expect(() => briefIn("# x")).toThrow(/no "## The prompt"/);
  });

  it("leaves out the user's own settings and every other server", () => {
    const args = claudeArgs({ config: "/t/mcp.json", model: "m" }).join(" ");
    expect(args).toContain("--strict-mcp-config --mcp-config /t/mcp.json --setting-sources project --tools Write,ToolSearch");
    expect(args).toMatch(/--model m$/);
  });

  it("says when the run was not clean", () => {
    expect(startProblems(init({}), "/t/psi-eval-1")).toEqual([]);
    expect(startProblems(init({ cwd: "/repo" }), "/t/psi-eval-1")).toEqual(["it ran in /repo, not in /t/psi-eval-1"]);
    expect(startProblems(init({ tools: ["Write", "Bash"] }), "/t/psi-eval-1")).toEqual(["it had other tools: Bash"]);
    expect(startProblems(init({ mcp_servers: [] }), "/t/psi-eval-1")).toEqual(["its MCP servers were none"]);
    expect(startProblems(init({ plugins: [{ name: "mine", path: "/u/mine" }] }), "/t/psi-eval-1")).toEqual(["it had plugins: mine"]);
    expect(startProblems(init({ memory_paths: { auto: "/u/projects/-repo/memory/" } }), "/t/psi-eval-1")).toEqual(["it had the memory in /u/projects/-repo/memory/"]);
    expect(startProblems(init({}).replace('{"type":"result"}', '{"type":"res'), "/t/psi-eval-1")).toEqual(["the transcript is cut off: it has no result"]);
    expect(startProblems(`${init({})}{"type":"system","subtype":"task_summary"}\n`, "/t/psi-eval-1")).toEqual([]);
    expect(startProblems("", "/t")).toEqual(["the transcript has no init event"]);
  });
});
