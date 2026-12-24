import type { IncomingMessage, ServerResponse } from "node:http";
import { createMcpHandler as createSdkHandler } from "@modelcontextprotocol/server";
import { toNodeHandler } from "@modelcontextprotocol/node";
import type { PsiIndex } from "./types.js";
import { createStore } from "./store.js";
import { createPsiServer } from "./server.js";

/** Here too, so that a function which serves HTTP needs nothing from the main
 * entry, which loads the parser behind `check` (D205). */
export { loadIndex } from "./load-index.js";

/** The SDK's words for the refusal this handler asks for: `maxSubscriptions: 0`. */
const LISTEN_REFUSED = "subscriptions/listen refused: subscription limit reached (0)";

/**
 * Stateless Streamable HTTP handler for both protocol eras (D151): the SDK
 * builds a fresh server from the factory per request. 2025-era requests take
 * its stateless legacy leg (no sessions; GET, DELETE and other non-POST
 * methods answer 405), and a 2025-era POST is answered with one server-sent
 * event, the one wire change an embedder sees. 2026-07-28 requests need no
 * initialize: each is one JSON body (responseMode "json"), tools/list and
 * server/discover carry a 24-hour public cache hint, and subscriptions/listen
 * is refused at once (maxSubscriptions 0) rather than held open. The SDK logs
 * a one-time responseMode "json" warning to stderr when the handler is built.
 * Suitable for a Vercel function (req.body may already be parsed) and for
 * plain node:http (body read from the stream).
 */
export function createMcpHandler(index: PsiIndex) {
  const store = createStore(index);
  const handle = toNodeHandler(
    createSdkHandler(() => createPsiServer(store, index.version, index), {
      // A 2026-07-28 reply is one JSON body, never an open stream; Psi's
      // tools emit no progress, so nothing is lost.
      responseMode: "json",
      // A listen stream would be held until the platform timeout, the 2026
      // counterpart of the GET stream the legacy leg answers 405 (D151.3).
      maxSubscriptions: 0,
      // The SDK swallows internal failures unless told where to send them. A
      // refused listen is not one: every 2026-07-28 client that tries would
      // print a stack trace (D205).
      onerror: (error: Error) => {
        if (error.message !== LISTEN_REFUSED) console.error(error);
      },
    }),
  );
  return async function handleMcpRequest(req: IncomingMessage & { body?: unknown }, res: ServerResponse): Promise<void> {
    return handle(req, res, req.body);
  };
}
