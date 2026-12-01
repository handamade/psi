---
"@handamade/psi-mcp": minor
---

The MCP server now speaks MCP 2026-07-28, through version 2 of the official TypeScript SDK, and still answers clients on the 2025 protocol versions, hosted and over stdio. A 2026-07-28 client may cache the tool list for 24 hours. The server no longer claims its tool list can change, and the hosted endpoint refuses a list-change subscription at once instead of holding a stream open. A client on a 2025 version now gets each hosted reply as one server-sent event instead of a bare JSON body; the protocol requires every client to accept both. `createMcpHandler` from `@handamade/psi-mcp/http` keeps its signature. `createPsiServer` now returns the SDK v2 `McpServer`, so code that connected it to a v1 transport moves to a v2 one.
