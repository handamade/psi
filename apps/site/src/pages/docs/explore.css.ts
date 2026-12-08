import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { APIRoute } from "astro";
import { exploreCss } from "@handamade/psi-docs/explore-css";
import { chartsRoot, reactRoot, tokensRoot } from "@handamade/psi-docs/node";

const token = (name: string) => readFileSync(join(tokensRoot, "dist", name), "utf8");

export const GET: APIRoute = () =>
  new Response(
    exploreCss({
      base: token("base.css"),
      components: token("components.css"),
      utilities: token("utilities.css"),
      react: readFileSync(join(reactRoot, "dist", "styles.css"), "utf8"),
      charts: readFileSync(join(chartsRoot, "dist", "styles.css"), "utf8"),
    }),
    { headers: { "content-type": "text/css; charset=utf-8" } },
  );
