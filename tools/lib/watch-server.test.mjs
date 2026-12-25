import { spawn } from "node:child_process";
import { describe, expect, it } from "vitest";

const run = (script, stop) =>
  new Promise((done) => {
    const child = spawn(process.execPath, ["tools/watch-server.mjs", process.execPath, "-e", script]);
    let said = "";
    child.stderr.on("data", (d) => {
      said += d;
      if (stop && said.includes("ready")) child.kill(stop);
    });
    child.on("close", (code) => done({ code, said }));
  });

describe("the browser gates' server (D208)", () => {
  it("says that it stopped, how, and what it printed last", async () => {
    const { code, said } = await run('console.log("last words"); process.exitCode = 3;');
    expect(code).toBe(3);
    expect(said).toMatch(/THE SERVER STOPPED \d+ s after it started, with exit code 3/);
    expect(said).toMatch(/The last it printed:\n {2}last words/);
  });

  it("names the signal that killed it", async () => {
    const { code, said } = await run('process.kill(process.pid, "SIGKILL")');
    expect(code).toBe(137);
    expect(said).toContain("killed by SIGKILL");
  });

  it("stays silent when the run ends it", async () => {
    const { code, said } = await run('console.error("ready " + process.pid); setInterval(() => {}, 1000);', "SIGTERM");
    expect(code).toBe(0);
    expect(said).not.toContain("STOPPED");
    const pid = Number(/ready (\d+)/.exec(said)[1]);
    expect(() => process.kill(pid, 0), "the server is gone too").toThrow(/ESRCH/);
  });
});
