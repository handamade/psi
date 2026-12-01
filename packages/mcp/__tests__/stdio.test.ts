import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

// The published entry point, run as `npx @handamade/psi-mcp` runs it. It
// loads the index baked next to it, so this needs `pnpm build` first, like
// every test here that reads a package's dist.
const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));

type ToolCallResult = { content: Array<{ type: string; text: string }>; isError?: boolean };

async function connect(mode: "legacy" | "auto"): Promise<Client> {
  if (!existsSync(cli)) throw new Error(`${cli} is missing: run pnpm build first`);
  // "legacy" is the plain 2025 handshake; "auto" probes with server/discover
  // and speaks 2026-07-28 when the server offers it.
  const client = new Client({ name: "test", version: "0.0.0" }, { versionNegotiation: { mode } });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [cli] }));
  return client;
}

describe("stdio CLI, both protocol eras (D151)", () => {
  it("serves a 2025-era client", async () => {
    const client = await connect("legacy");
    try {
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name).sort()).toEqual(["check", "get", "search", "theme"]);
      const res = (await client.callTool({ name: "get", arguments: { id: "component:Button" } })) as ToolCallResult;
      expect(res.content[0].text).toContain("## Examples");
    } finally {
      await client.close();
    }
  }, 20_000);

  it("serves a 2026-07-28 client a tool list it may cache for a day", async () => {
    const client = await connect("auto");
    try {
      const list = await client.listTools();
      expect(list.tools).toHaveLength(4);
      expect(list).toMatchObject({ ttlMs: 86_400_000, cacheScope: "public" });
      expect(client.getServerCapabilities()?.tools?.listChanged).toBe(false);
    } finally {
      await client.close();
    }
  }, 20_000);
});
