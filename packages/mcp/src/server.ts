import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { CheckIndex } from "./check/index.js";
import type { Store } from "./store.js";
import { ThemeError, themeMarkdown } from "./theme.js";

/**
 * Builds the Psi MCP server: the `search`, `get`, `theme` and `check` tools over one store.
 *
 * Changed in 0.41.0: returns the `McpServer` of MCP TypeScript SDK v2 (`@modelcontextprotocol/server`) instead of v1's (`@modelcontextprotocol/sdk`); connect it with a v2 transport, or serve it with `createMcpHandler` from `@handamade/psi-mcp/http` or `serveStdio` from `@modelcontextprotocol/server/stdio`.
 */
export function createPsiServer(store: Store, version: string, index: CheckIndex): McpServer {
  const server = new McpServer(
    { name: "psi", version },
    {
      // The tool list changes only with a release, and production deploys
      // only on a release (D150), so a client may keep it for a day; it is
      // the same for every caller. 2025-era responses never carry these (D151).
      cacheHints: {
        "tools/list": { ttlMs: 86_400_000, cacheScope: "public" },
        "server/discover": { ttlMs: 86_400_000, cacheScope: "public" },
      },
      // No list-changed notification is ever sent; claiming one invites
      // 2026-07-28 clients to open a listen stream for nothing (D151.6).
      capabilities: { tools: { listChanged: false } },
    },
  );

  server.registerTool(
    "search",
    {
      title: "Search the Psi design system",
      description:
        "Keyword search over Psi components, icons (by name or by what they show), hooks, " +
        "composition patterns, semantic tokens, utility classes, the charts' data format, and guidance topics. Returns compact briefs " +
        "with ids for the get tool. Empty query returns an overview: one row for each kind, " +
        "naming every topic, guide, component and pattern. A token is found by its CSS name too " +
        "('--psi-bg-primary'), and any other --psi-* name finds the page about it.",
      inputSchema: z.object({ query: z.string().max(500).describe("Keywords, e.g. 'button variants' or 'bg token'") }),
    },
    async ({ query }) => ({
      content: [{ type: "text", text: JSON.stringify(store.search(query), null, 1) }],
    }),
  );

  server.registerTool(
    "get",
    {
      title: "Get Psi docs by id",
      description:
        "The docs for one id from search, as markdown: a component's whole docs page " +
        "(examples, props, keyboard, theming, rules — the same text as " +
        "psi.kurkin.de/docs/components/<page>.md), a token page ('tokens:color'), a guide " +
        "('guide:theming'), one token ('token:bgPrimary': formula and value in every theme), " +
        "a pattern ('pattern:destructive-confirm': recipe and preset), a topic " +
        "('topic:variants'), an icon ('icon:IconTrash'; 'icons:all' lists all of them), " +
        "a hook ('hook:useToast': the page that tables its API), or the data every chart " +
        "takes ('type:TypedTable': column kinds, time grains and number formats), or a utility class ('utility:psi-sr-only'). " +
        "A bare name also works, and 'guide:*', 'token:*' and so on list a kind's ids. " +
        "Before or after upgrading Psi, get 'upgrade:<the version the app has>' " +
        "('upgrade:0.46.0', or 'upgrade:0.46.0..0.47.0' for a range): what an app can notice " +
        "in each later release with none of its own code changed.",
      inputSchema: z.object({ id: z.string().max(200).describe("An id from search results, or a bare name") }),
    },
    async ({ id }) => {
      const page = store.get(id);
      if (!page) {
        const near = store.suggest(id);
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Unknown id "${id}".${near.length ? ` Nearest: ${near.join(", ")}.` : ""} Use the search tool to discover ids.`,
            },
          ],
        };
      }
      return { content: [{ type: "text", text: page.markdown }] };
    },
  );

  server.registerTool(
    "theme",
    {
      title: "Make a Psi theme from a colour",
      description:
        "Derive a light and a dark Psi theme from one brand colour or a hue, solved so every " +
        "text and control pair meets WCAG AA. Returns the CSS to save, how to import it, and " +
        "the contrast of every gated pair. It never calls a model: to start from a brief such " +
        "as 'calm fintech', choose hue, chroma and radius yourself.",
      inputSchema: z.object({
        color: z.string().optional().describe("A brand colour: a hex such as #3b82f6, or an oklch() string. Pass this or hue."),
        hue: z.number().optional().describe("OKLCH hue, 0 to 359. Pass this or color."),
        chroma: z
          .enum(["muted", "calm", "balanced", "vivid", "electric"])
          .optional()
          .describe("How saturated the accent is. From a colour, the nearest word is picked for you."),
        radius: z
          .union([z.literal(4), z.literal(6), z.literal(8), z.literal(12)])
          .optional()
          .describe("Control corner radius in px. Default 8."),
        name: z.string().optional().describe("kebab-case theme name. Default brand-<hue>."),
      }),
    },
    async (input) => {
      try {
        return { content: [{ type: "text", text: themeMarkdown(input) }] };
      } catch (err) {
        if (err instanceof ThemeError) return { isError: true, content: [{ type: "text", text: err.message }] };
        throw err;
      }
    },
  );

  server.registerTool(
    "check",
    {
      title: "Check JSX against the Psi API",
      description:
        "Report where a JSX snippet uses Psi wrongly: a name Psi does not export, an unknown " +
        "prop, a value outside a prop's allowed values (size=\"md\", variant=\"primary\"), a " +
        "missing required prop, a child a slot does not accept, too few or too many of them, a component without the " +
        "accessible name it needs, an aria-* or data-* attribute that a component drops, a wrong field in a " +
        "chart's data, or a chart prop that names a column the data does not have. Icons are checked too. At most 50 problems are listed. Reports only; never rewrites the code. Spreads and computed " +
        "values are listed as skipped, not guessed.",
      inputSchema: z.object({
        code: z.string().describe("TSX or JSX: a module, or one or more elements. At most 20000 characters."),
      }),
    },
    async ({ code }) => {
      // Loaded on the first check: it brings the JSX parser, and most sessions
      // only read the docs (D205).
      const { CheckInputError, checkMarkdown } = await import("./check/index.js");
      try {
        return { content: [{ type: "text", text: checkMarkdown(code, index) }] };
      } catch (err) {
        if (err instanceof CheckInputError) return { isError: true, content: [{ type: "text", text: err.message }] };
        throw err;
      }
    },
  );

  return server;
}
