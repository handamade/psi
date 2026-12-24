import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const dist = new URL("../dist/", import.meta.url);
const run = promisify(execFile);

/** Runs a script in a process of its own, where nothing else has loaded the
 * parser, and says whether it is loaded after each step. Reads the built
 * package: run `pnpm build` first. */
async function parserLoaded(steps: string): Promise<boolean[]> {
  if (!existsSync(fileURLToPath(new URL("http.js", dist)))) throw new Error("dist is missing: run pnpm build first");
  const script = `
    import { registerHooks } from "node:module";
    let loaded = false;
    registerHooks({ load(url, context, next) { if (url.includes("@babel/parser")) loaded = true; return next(url, context); } });
    const seen = [];
    const note = () => seen.push(loaded);
    const from = (file) => import(new URL(file, ${JSON.stringify(dist.href)}).href);
    ${steps}
    console.log(JSON.stringify(seen));
  `;
  const { stdout } = await run(process.execPath, ["--input-type=module", "-e", script]);
  return JSON.parse(stdout.trim().split("\n").at(-1)!);
}

describe("the JSX parser (D205)", () => {
  it("is not loaded by the hosted function's import, only by a check", async () => {
    const seen = await parserLoaded(`
      const { createMcpHandler, loadIndex } = await from("http.js");
      createMcpHandler(await loadIndex());
      note();
      await from("check/index.js");
      note();
    `);
    expect(seen).toEqual([false, true]);
  }, 20_000);
});
