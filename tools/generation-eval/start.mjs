// D208: starts a generation-eval run in an empty folder outside this repo.
//
//   node tools/generation-eval/start.mjs [--brief <file.md>] [--model <id>] [--dry-run]
//
// An agent started inside the repo is given its CLAUDE.md and the memory of
// earlier sessions, so three runs that said "MCP only" had the house rules too.
// Here the agent has the hosted MCP, Write and nothing else. It is a run of
// Claude on your account. The transcript and what it built stay in the folder,
// whose path is printed; score them with RUBRIC.md and log runs/<date>.md.
import { spawnSync } from "node:child_process";
import { mkdtempSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { briefIn, claudeArgs, startProblems } from "../lib/eval-start.mjs";

const { values } = parseArgs({
  options: { brief: { type: "string" }, model: { type: "string" }, "dry-run": { type: "boolean" } },
});
const brief = values.brief
  ? readFileSync(values.brief, "utf8")
  : briefIn(readFileSync(new URL("./PROMPT.md", import.meta.url), "utf8"));

const folder = mkdtempSync(join(tmpdir(), "psi-eval-"));
const config = join(folder, "mcp.json");
writeFileSync(config, JSON.stringify({ mcpServers: { psi: { type: "http", url: "https://psi.kurkin.de/mcp" } } }));
writeFileSync(join(folder, "brief.md"), brief);
const args = claudeArgs({ config, model: values.model });
console.log(`folder: ${folder}\nclaude ${args.join(" ")} < brief.md > transcript.jsonl`);
if (values["dry-run"]) process.exit(0);

const transcript = join(folder, "transcript.jsonl");
const run = spawnSync("claude", args, { cwd: folder, input: brief, stdio: ["pipe", openSync(transcript, "w"), "inherit"] });
const problems = startProblems(readFileSync(transcript, "utf8"), folder);
for (const problem of problems) console.error(`NOT A CLEAN RUN: ${problem}`);
if (run.error) console.error(run.error.message);
console.log(`transcript: ${transcript}`);
process.exit(problems.length > 0 ? 1 : (run.status ?? 1));
