// D208: the parts of tools/generation-eval/start.mjs that test without a run.

/** Built-in tools the agent may have: it writes its files, and loads a tool's schema. */
const ALLOWED = ["Write", "ToolSearch"];

/**
 * The prompt in PROMPT.md: all that stands under "## The prompt".
 *
 * @param {string} promptMd
 */
export function briefIn(promptMd) {
  const at = promptMd.indexOf("\n## The prompt\n");
  if (at < 0) throw new Error('PROMPT.md has no "## The prompt" heading');
  return promptMd.slice(at + "\n## The prompt\n".length).trim();
}

/** @param {{ config: string, model?: string }} options */
export function claudeArgs({ config, model }) {
  return [
    "-p",
    // The files it writes stay in its folder.
    "--restricted",
    "--output-format", "stream-json",
    "--verbose",
    "--strict-mcp-config",
    "--mcp-config", config,
    // Not the user's settings: their CLAUDE.md, plugins and hooks come with those.
    "--setting-sources", "project",
    "--tools", ALLOWED.join(","),
    "--allowedTools", `mcp__psi,${ALLOWED.join(",")}`,
    ...(model ? ["--model", model] : []),
  ];
}

/**
 * What the transcript's first event shows that a clean run would not have.
 *
 * @param {string} transcript JSON lines
 * @param {string} folder
 * @returns {string[]}
 */
export function startProblems(transcript, folder) {
  const events = transcript.split("\n").filter(Boolean).flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return []; // cut off
    }
  });
  const init = events.find((e) => e.type === "system" && e.subtype === "init");
  if (!init) return ["the transcript has no init event"];
  const problems = [];
  if (!init.cwd?.endsWith(folder)) problems.push(`it ran in ${init.cwd}, not in ${folder}`);
  const servers = (init.mcp_servers ?? []).map((s) => `${s.name} (${s.status})`);
  if (servers.join() !== "psi (connected)") problems.push(`its MCP servers were ${servers.join(", ") || "none"}`);
  const extra = (init.tools ?? []).filter((t) => !t.startsWith("mcp__psi__") && !ALLOWED.includes(t));
  if (extra.length > 0) problems.push(`it had other tools: ${extra.join(", ")}`);
  // A plugin of the user's own, or the memory of another folder, may bring anything.
  const plugins = (init.plugins ?? []).filter((p) => p.path !== "builtin").map((p) => p.name);
  if (plugins.length > 0) problems.push(`it had plugins: ${plugins.join(", ")}`);
  const memory = Object.values(init.memory_paths ?? {}).filter((path) => !path.includes(folder.split("/").at(-1)));
  if (memory.length > 0) problems.push(`it had the memory in ${memory.join(", ")}`);
  // The result is not always the last event: a summary of the session can follow it.
  if (!events.some((e) => e.type === "result")) problems.push("the transcript is cut off: it has no result");
  return problems;
}
