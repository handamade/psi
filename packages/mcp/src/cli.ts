#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { loadIndex } from "./index.js";
import { createStore } from "./store.js";
import { createPsiServer } from "./server.js";

const [command] = process.argv.slice(2);

if (command === "init") {
  const { runInit } = await import("./init.js");
  await runInit({ cwd: process.cwd(), claude: process.argv.includes("--claude") });
} else {
  const index = await loadIndex();
  const store = createStore(index);
  // serveStdio picks the protocol era from the client's opening message and
  // serves 2025-era clients exactly as a hand-wired stdio server does (D151).
  serveStdio(() => createPsiServer(store, index.version, index));
}
