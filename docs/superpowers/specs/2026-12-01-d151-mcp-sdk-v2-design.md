# psi-mcp speaks MCP 2026-07-28 through TypeScript SDK v2, still answers 2025-era clients, and lets clients cache its tool list for a day (D151)

Date: 2026-12-01. Status: **Designed**, on branch `d151-mcp-sdk-v2`.
Milestone: 0.41.0. The changeset merges, then waits for that release (D148).

Provenance: on 2026-07-28 MCP published a new revision of the protocol.
TypeScript SDK v2 (`@modelcontextprotocol/server` 2.4.0, 2026-10-23)
implements it. `@handamade/psi-mcp` is still on v1
(`@modelcontextprotocol/sdk ^1.16.0`), and v1 gets support for only six
months after v2. The changes in the revision that affect Psi are:

- **The core is stateless.** There is no `initialize` handshake and no
  `Mcp-Session-Id` header. Each request carries its client info in
  `_meta`, and `server/discover` is optional. Psi's hosted endpoint has
  always been stateless, building a fresh server per request. On v1
  it gets there by turning sessions off; the new protocol makes stateless
  the norm.
- **Results can be cached.** Results that can be cached (the list results,
  `resources/read` and `server/discover`) carry `ttlMs` and `cacheScope`.
  Psi's tool list changes only with a release, and production deploys only
  on a release (D150). So a client may keep it for a day.
- **Some features are deprecated.** These are Roots, Sampling, Logging and
  HTTP+SSE, under a 12-month policy. Psi uses none of them.
- **New features are added.** These are multi-round-trip requests
  (`input_required`), Tasks, MCP Apps, and Enterprise Managed
  Authorization. Psi needs none of them now. MCP Apps is a separate
  request and stays a candidate until this one ships.

D151 was free on 2026-12-01: there is no `### D151` on `origin/main`
(56ca050, 0.40.0), no open PR, and no branch or changeset names it.
**Check the number again when the PR opens.**

## Decisions

### D151: psi-mcp moves to `@modelcontextprotocol/server` v2, serves both protocol eras over HTTP and stdio, and marks `tools/list` and `server/discover` cacheable for 24 hours, public

**1. Stay compatible; do not go modern-only.** `createMcpHandler` keeps
the SDK's default, `legacy: 'stateless'`, and stdio keeps `serveStdio`'s
default, `legacy: 'serve'`. This choice has three effects:

- A 2025-era client, Claude Code today among them, gets a fresh
  2025-era server for each request. That is what it gets from Psi now.
- A 2026-07-28 client is served natively.
- The hosted URL (`https://psi.kurkin.de/mcp`) and the stdio command
  (`npx @handamade/psi-mcp`) do not change.

Two approaches were rejected:

- **Stay on v1, at 1.32.** It does not speak the new revision, and its
  support ends.
- **Use v2 with `legacy: 'reject'`.** It would cut off every client that
  has not moved yet, including the ones Psi's own docs tell readers to
  use.

**2. Cache hints.** `createPsiServer` constructs its `McpServer` with these
hints:

```ts
cacheHints: {
  "tools/list": { ttlMs: 86_400_000, cacheScope: "public" },
  "server/discover": { ttlMs: 86_400_000, cacheScope: "public" },
}
```

- **Why 24 hours.** The tool list changes only when a release changes a
  tool's name, description or schema. Production deploys only on a
  release (D150), and releases are planned per milestone, about weekly
  (D148). So a day-old list is at worst a day behind.
- **Why public.** The list is the same for every caller. The server has
  no auth and no per-user state.
- **What is not cached.** `tools/call` results are not cacheable under the
  spec. Psi has no prompts or resources, so their list hints would never
  apply, and none are set.
- **2025-era responses are unaffected.** The SDK never adds cache fields
  to them.

**3. The public `./http` contract is unchanged.**
`createMcpHandler(index: PsiIndex)` from `@handamade/psi-mcp/http` still
returns a Node handler, `(req, res, parsedBody?) => Promise<void>`. Inside,
three things change:

- It builds the SDK's handler once:
  `createMcpHandler(() => createPsiServer(store, index.version, index))`
  from `@modelcontextprotocol/server`.
- It wraps that handler with `toNodeHandler` from
  `@modelcontextprotocol/node`.
- Psi's own POST-only guard is removed. The SDK's stateless legacy path
  already answers GET, DELETE and every other non-POST method with 405,
  `allow: POST` and a JSON-RPC error `-32000`, as Psi does today
  (measured against 2.4.0 on 2026-12-01).
- It passes two options, both for the serverless host:
  - `responseMode: "json"`. A 2026-07-28 reply is always a single JSON
    body and never an open stream. Psi's tools emit no progress, so
    nothing is lost.
  - `maxSubscriptions: 0`. A 2026-07-28 `subscriptions/listen` gets
    `-32603` "Subscription limit reached" at once, instead of an SSE
    stream the function holds until the platform timeout. Measured: by
    default the stream stays open, so this is the 2026 counterpart of
    today's 405 on GET.

**One wire change for 2025-era clients.** The SDK's legacy leg builds its
transport with `sessionIdGenerator: undefined` and nothing else. So a
2025-era reply is now one SSE event (`event: message`), and then the
response closes. Today's handler set `enableJsonResponse: true` and sent a
bare JSON body. The protocol requires every client to accept both forms,
since each POST already sends `accept: application/json,
text/event-stream`. So this is not breaking. Keeping JSON would mean
hand-routing with `isLegacyRequest` around a second transport, and the
gain is not worth that much code.

The rest stays as it is:

- `api/mcp.ts` keeps memoising `loadIndex().then(createMcpHandler)` and
  passing Vercel's parsed `req.body` through.
- The store is still built once per index. The server instance is still
  built once per request; the factory now does it.

**4. stdio uses `serveStdio`.** `cli.ts` calls
`serveStdio(() => createPsiServer(store, version, index))` from
`@modelcontextprotocol/server/stdio` instead of connecting a
`StdioServerTransport` by hand. This keeps the default `legacy: 'serve'`,
so stdio serves both eras just as HTTP does.

**5. Dependencies.**

- `@modelcontextprotocol/sdk` is removed.
- Added:
  - `@modelcontextprotocol/server ^2.4.0`
  - `@modelcontextprotocol/node ^2.1.2`
  - `zod ^4.2.0`, replacing `^3.25.0`, because v2 requires zod 4.
- Added as a dev dependency, for tests: `@modelcontextprotocol/client ^2.4.0`.
- Tool input schemas move from zod 3 raw shapes to `z.object({...})`. The
  shapes keep the same fields, limits (`max(500)` and the rest) and
  `.describe()` texts.

The tool names, descriptions, handlers and outputs (`search`, `get`,
`theme` and `check`) do not change.

**6. The server stops claiming its tool list can change.**

- **The problem.** `McpServer` advertises `tools: { listChanged: true }`
  by default, and v1 did too. But Psi never sends a list-changed
  notification: its tool list changes only with a release.
- **Why it matters now.** In 2026-07-28 that claim invites a client to
  open a `subscriptions/listen` stream, for nothing.
- **The fix.** `createPsiServer` passes
  `capabilities: { tools: { listChanged: false } }`. Measured on 2.4.0:
  both `initialize` and `server/discover` then report `false`.
- **Why the cache hint replaces it.** The 24-hour cache hint is the
  honest signal: refetch the list daily.

**7. It is a minor, with one breaking change (D150).**

- `createMcpHandler` from `@handamade/psi-mcp/http` and the CLI keep
  compiling and keep behaving as documented.
- The new protocol revision and the cache fields on list results are
  additive.
- `createPsiServer`, re-exported from the package root, now returns the
  v2 `McpServer`. Code that connected it to a v1 transport, or typed it as
  v1's class, stops compiling. That is breaking under D150, so its JSDoc
  carries a `Changed in 0.41.0` note and the changeset says so.
- It stays a minor bump because the packages are pre-1.0 and versioned in
  lockstep, so it ships as 0.41.0.

## What changes

| File | Change |
| --- | --- |
| `packages/mcp/package.json` | The dependency swap from D151.5. |
| `packages/mcp/src/server.ts` | Imports `McpServer` from `@modelcontextprotocol/server`, adds `cacheHints`, and uses zod 4 `z.object` input schemas. |
| `packages/mcp/src/http.ts` | Becomes the SDK's `createMcpHandler` wrapped by `toNodeHandler`, and drops the POST-only guard. |
| `packages/mcp/src/cli.ts` | Uses `serveStdio` with a factory. |
| `api/mcp.ts` | Changes only if the handler's types require it. Its shape and behaviour stay the same. |
| `packages/mcp/__tests__/server.test.ts` | Imports `Client` from `@modelcontextprotocol/client` instead. The assertions do not change. |
| `packages/mcp/__tests__/http.test.ts` | A reply helper for JSON or SSE, plus four new tests; see Testing. |
| `packages/mcp/__tests__/stdio.test.ts` | New: both protocol eras over stdio against the built CLI. |
| `packages/mcp/README.md`, `packages/mcp/llms.txt` | Each gets one clause: the server speaks MCP 2026-07-28 and still answers 2025-era clients. |
| `tools/verify-published.mjs` | The smoke test also imports `@handamade/psi-mcp/http` and builds a handler. |
| `packages/docs/guides/ai.mdx` | One bullet: the protocol revision and the 24-hour cache hint. |
| `.changeset/d151-mcp-sdk-v2.md` | A minor bump for `@handamade/psi-mcp`. |
| `pnpm-lock.yaml` | Regenerated. |

`init.ts` and the index build (`scripts/build-index.ts`) do not touch the
SDK, so they do not change.

## Testing

- **`server.test.ts`.** All seven tests keep their assertions: the tool
  list, theme, search, get, unknown ids, over-long input, and check. The
  only change is the v2 `Client` and `InMemoryTransport` from
  `@modelcontextprotocol/client`, which v2 still ships. One test is added:
  the server reports `tools.listChanged: false`.
- **`http.test.ts`.**
  - **Existing tests.** The five tests there today are initialize, a
    stateless `tools/call`, and get, theme and check through the handler.
    They keep their assertions, but read each reply through a helper that
    accepts both a JSON body and a single SSE event (see D151.3). The
    GET/DELETE 405 test stays as it is, and passes against the SDK's
    answer.
  - **New tests.**
    1. A 2026-07-28 `tools/list` request, sent with no `initialize` and
       with the `_meta` envelope, gets the four tools back as a JSON body.
       The result carries `ttlMs: 86400000` and `cacheScope: "public"`.
    2. A 2026-07-28 `server/discover` carries the same hint and reports
       `tools.listChanged: false`.
    3. A 2025-era `tools/list` result has no `ttlMs` and no `cacheScope`.
    4. A 2026-07-28 `subscriptions/listen` is answered at once with error
       `-32603`. The test sends it with a 2-second abort signal, so a
       handler that holds a stream open fails the test instead of hanging
       the suite.
- **New `stdio.test.ts`.** It spawns the built `dist/cli.js` with the
  v2 `StdioClientTransport`.
  - **A 2025-era client** lists the four tools and gets
    `component:Button`.
  - **A 2026-07-28 client** (`versionNegotiation: { mode: "auto" }`) gets
    the list with `ttlMs: 86400000`.
  - **It needs a build first**, like the other tests that read `dist`.
    The gates already run `pnpm build` before `pnpm test`.
- **`tools/verify-published.mjs`.** Its smoke test still runs `get`,
  `theme` and `check` against the installed tarball, which now also proves
  the v2 packages and zod 4 resolve outside the workspace. It also imports
  `/http` and builds a handler, proving `@modelcontextprotocol/node`
  resolves outside the workspace.
- **Gates.** All five:

  ```bash
  pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site
  ```

  No component or pattern count changes, so `check-docs-drift` should
  stay quiet. It still runs. `vr` is unaffected, because no story
  changes.
- **After the 0.41.0 release:** `pnpm verify:published`. Then send one
  `tools/list` with each protocol era to the hosted endpoint, to confirm
  the production build serves both.

## Not in scope

- **Multi-round-trip requests, Tasks and Enterprise Managed
  Authorization.** No Psi tool needs them.
- **MCP Apps** (`ui://` resources). This is a separate request, held
  until D151 ships.
- **Caching `tools/call` results.** The spec does not allow it.
- **Tool annotations or output schemas.** They are unchanged from today.

## Follow-ups

- **Log requests by `Mcp-Name`.** The new header says which tool a request
  calls without parsing the body. The hosted endpoint could log it, so we
  can see which tools are actually used.
- **MCP Apps.** Reconsider it once 0.41.0 has shipped.
