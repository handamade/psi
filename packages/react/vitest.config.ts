import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // D169: a pattern's preset module imports the package by name, as the
  // consumer who pastes it does. Here that is the source, not a stale dist.
  resolve: {
    alias: [
      { find: /^@handamade\/psi-react$/, replacement: fileURLToPath(new URL("./src/index.ts", import.meta.url)) },
    ],
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    css: { modules: { classNameStrategy: "non-scoped" } },
  },
});
