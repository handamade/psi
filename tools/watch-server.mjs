// D208: runs the browser gates' static server and says so when it stops.
// Once, `test:site`'s server died in the middle of a run, and all that was left
// was ECONNREFUSED in every later test. 42,000 requests, one in three of them
// cut off, did not bring it down, so the cause is not known. The next time, this
// says when it stopped, how, and what it printed last. It starts nothing again:
// a run whose server died has not tested what it says it has.
//
// Usage: node tools/watch-server.mjs <command> [args…]
import { spawn } from "node:child_process";
import { constants } from "node:os";

const [command, ...args] = process.argv.slice(2);
const began = Date.now();
const last = [];

const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
for (const stream of [child.stdout, child.stderr]) {
  stream.setEncoding("utf8");
  stream.on("data", (text) => {
    // Its requests go to stdout: kept for the end, not printed one by one.
    if (stream === child.stderr) process.stderr.write(text);
    last.push(...text.split("\n").filter((line) => line.trim()));
    last.splice(0, last.length - 10);
  });
}

// Playwright ends the run by stopping this process: then the server goes too, in silence.
let asked = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    asked = true;
    child.kill(signal);
  });
}

child.on("error", (error) => {
  console.error(`THE SERVER DID NOT START: ${error.message}`);
  process.exit(1);
});
child.on("close", (code, signal) => {
  if (asked) process.exit(0);
  console.error(
    [
      "",
      `THE SERVER STOPPED ${Math.round((Date.now() - began) / 1000)} s after it started, ${signal ? `killed by ${signal}` : `with exit code ${code}`}.`,
      "Every test after this fails with ERR_CONNECTION_REFUSED, and that says nothing about the page.",
      "The last it printed:",
      ...(last.length > 0 ? last.map((line) => `  ${line}`) : ["  nothing"]),
      "",
    ].join("\n"),
  );
  process.exit(code || (signal ? 128 + constants.signals[signal] : 1));
});
