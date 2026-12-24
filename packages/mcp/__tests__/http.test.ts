import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { createServer, type Server } from "node:http";
import { createMcpHandler } from "../src/http.js";
import { loadTestIndex } from "./test-index.js";

let server: Server;
let url: string;

const HEADERS = {
  "content-type": "application/json",
  accept: "application/json, text/event-stream",
};

function rpc(id: number, method: string, params: object) {
  return JSON.stringify({ jsonrpc: "2.0", id, method, params });
}

// The SDK's 2025-era leg answers a POST with one SSE event and then closes
// the response; Psi's v1 handler sent a bare JSON body (D151.3). Every
// client must accept both, so the tests read both.
async function reply(res: Response) {
  const text = await res.text();
  if (!(res.headers.get("content-type") ?? "").startsWith("text/event-stream")) return JSON.parse(text);
  const messages = text
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice("data: ".length)));
  const final = messages.find((m) => "result" in m || "error" in m);
  if (!final) throw new Error(`No JSON-RPC reply in the event stream: ${text.slice(0, 200)}`);
  return final;
}

// A 2026-07-28 request: no initialize, the client's identity in a per-request
// `_meta` envelope, and the protocol version and method in headers.
const MODERN_META = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { name: "test", version: "0" },
  "io.modelcontextprotocol/clientCapabilities": {},
};

function modern(id: number, method: string, params: object = {}): RequestInit {
  return {
    method: "POST",
    headers: { ...HEADERS, "mcp-protocol-version": "2026-07-28", "mcp-method": method },
    body: rpc(id, method, { ...params, _meta: MODERN_META }),
  };
}

beforeAll(async () => {
  const index = await loadTestIndex();
  const handler = createMcpHandler(index);
  server = createServer((req, res) => void handler(req, res));
  await new Promise<void>((ok) => server.listen(0, ok));
  const addr = server.address() as { port: number };
  url = `http://127.0.0.1:${addr.port}/mcp`;
});

afterAll(() => new Promise<void>((ok) => server.close(() => ok())));

describe("streamable HTTP handler (stateless)", () => {
  it("answers initialize", async () => {
    const res = await fetch(url, {
      method: "POST",
      headers: HEADERS,
      body: rpc(1, "initialize", {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "0" },
      }),
    });
    expect(res.status).toBe(200);
    const body = await reply(res);
    expect(body.result.serverInfo.name).toBe("psi");
  });

  it("answers tools/call without a session (fresh server per request)", async () => {
    const res = await fetch(url, {
      method: "POST",
      headers: HEADERS,
      body: rpc(2, "tools/call", { name: "search", arguments: { query: "button" } }),
    });
    expect(res.status).toBe(200);
    const body = await reply(res);
    const briefs = JSON.parse(body.result.content[0].text);
    expect(briefs[0].id).toBe("component:Button");
  });

  it("answers a get call through the handler", async () => {
    const res = await fetch(url, {
      method: "POST",
      headers: HEADERS,
      body: rpc(3, "tools/call", { name: "get", arguments: { id: "component:Button" } }),
    });
    expect(res.status).toBe(200);
    const body = await reply(res);
    expect(body.result.content[0].text).toContain("## Examples");
  });

  it("answers a theme call through the handler", async () => {
    const res = await fetch(url, {
      method: "POST",
      headers: HEADERS,
      body: rpc(4, "tools/call", { name: "theme", arguments: { hue: 264, name: "ocean" } }),
    });
    expect(res.status).toBe(200);
    const body = await reply(res);
    expect(body.result.content[0].text).toContain('[data-psi-theme="ocean-dark"]');
  });

  it("answers a check call through the handler", async () => {
    const res = await fetch(url, {
      method: "POST",
      headers: HEADERS,
      body: rpc(5, "tools/call", { name: "check", arguments: { code: '<Button size="md">x</Button>' } }),
    });
    expect(res.status).toBe(200);
    const body = await reply(res);
    expect(body.result.content[0].text).toContain("invalid-value");
  });

  it("leaves 2025-era list results without cache fields", async () => {
    const res = await fetch(url, { method: "POST", headers: HEADERS, body: rpc(6, "tools/list", {}) });
    expect(res.status).toBe(200);
    const body = await reply(res);
    expect(body.result.tools).toHaveLength(4);
    expect(body.result).not.toHaveProperty("ttlMs");
    expect(body.result).not.toHaveProperty("cacheScope");
  });

  // A stateless server sends nothing of its own, so it offers no standalone
  // event stream. Accepting the GET held it open until the host killed it:
  // on Vercel, every client's stream ran the full 300s timeout and kept an
  // instance alive around the clock. Psi's own guard answered 405 under v1;
  // since D151 the SDK's stateless legacy leg does, with the same status,
  // `allow` header and error code.
  it.each(["GET", "DELETE"])("answers %s with 405 at once instead of holding a stream open", async (method) => {
    const res = await fetch(url, {
      method,
      headers: { accept: "text/event-stream" },
      // A handler that holds the stream open fails here instead of hanging the suite.
      signal: AbortSignal.timeout(2_000),
    });
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST");
    const body = await res.json();
    expect(body).toMatchObject({ jsonrpc: "2.0", error: { code: -32000 }, id: null });
  });
});

describe("2026-07-28 requests", () => {
  it("list the tools with no initialize, as JSON a client may cache for a day", async () => {
    const res = await fetch(url, modern(10, "tools/list"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^application\/json/);
    const body = await res.json();
    expect(body.result.tools.map((t: { name: string }) => t.name).sort()).toEqual(["check", "get", "search", "theme"]);
    expect(body.result).toMatchObject({ ttlMs: 86_400_000, cacheScope: "public" });
  });

  it("discover the server with the same hint and no list-changed claim", async () => {
    const res = await fetch(url, modern(11, "server/discover"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.result.supportedVersions).toContain("2026-07-28");
    expect(body.result.capabilities.tools.listChanged).toBe(false);
    expect(body.result).toMatchObject({ ttlMs: 86_400_000, cacheScope: "public" });
  });

  // A listen stream would be held open until the platform timeout, the 2026
  // counterpart of the GET stream answered 405 above (D151.3).
  it("refuse a subscriptions/listen at once instead of holding a stream open", async () => {
    // Refusing is by design, so it prints nothing (D205).
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await fetch(url, {
      ...modern(12, "subscriptions/listen", { notifications: { toolsListChanged: true } }),
      // A handler that holds the stream open fails here instead of hanging the suite.
      signal: AbortSignal.timeout(2_000),
    });
    const body = await reply(res);
    expect(body).toMatchObject({ jsonrpc: "2.0", id: 12, error: { code: -32603 } });
    expect(logged).not.toHaveBeenCalled();
    logged.mockRestore();
  });
});
