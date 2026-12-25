// Type-checks everything no build does, all projects at the same time, and
// fails on a test file that none of them reads (D208). Part of `pnpm lint`.
import { execFile, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import { PROJECTS, readOutput, unread } from "./lib/typecheck.mjs";

const root = process.cwd();
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
const read = new Set();
let failed = false;

const check = (project) =>
  new Promise((done) => {
    execFile(process.execPath, [tsc, "--noEmit", "--listFiles", "-p", project], { cwd: root, maxBuffer: 1 << 28 }, (error, stdout, stderr) => {
      const { files, errors } = readOutput(stdout, root);
      for (const file of files) read.add(file);
      if (error) {
        failed = true;
        console.error(`${project}\n${[...errors, stderr.trim()].filter(Boolean).join("\n") || error.message}\n`);
      }
      done();
    });
  });

const queue = [...PROJECTS];
await Promise.all(
  Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await check(next);
  }),
);

const tracked = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 }).split("\0").filter((f) => f && existsSync(f));
for (const file of unread(tracked, read)) {
  failed = true;
  console.error(`${file}: no project in tools/lib/typecheck.mjs reads this test, so its types are unchecked`);
}

if (failed) process.exit(1);
console.log(`types hold in ${PROJECTS.length} projects, and each test file is read by one`);
