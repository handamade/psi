import type { IncomingMessage, ServerResponse } from "node:http";
import { createMcpHandler as createSdkHandler } from "@modelcontextprotocol/server";
import { toNodeHandler } from "@modelcontextprotocol/node";
import type { PsiIndex } from "./types.js";
import { createStore } from "./store.js";
import { createPsiServer } from "./server.js";

/**
 * Stateless Streamable HTTP handler for both protocol eras (D151): the SDK
 * builds a fresh server from the factory per request. 2025-era requests take
 * its stateless legacy leg (no sessions; GET, DELETE and other non-POST
 * methods answer 405). Suitable for a Vercel function (req.body may already
 * be parsed) and for plain node:http (body read from the stream).
 */
export function createMcpHandler(index: PsiIndex) {
  const store = createStore(index);
  const handle = toNodeHandler(createSdkHandler(() => createPsiServer(store, index.version, index)));
  return function handleMcpRequest(req: IncomingMessage & { body?: unknown }, res: ServerResponse): Promise<void> {
    return handle(req, res, req.body);
  };
}
