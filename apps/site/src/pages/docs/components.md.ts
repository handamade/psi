import type { APIRoute } from "astro";
import { componentEntries, componentsIndexMd } from "../../lib/components-index";

export const GET: APIRoute = () =>
  new Response(componentsIndexMd(componentEntries()), { headers: { "content-type": "text/markdown; charset=utf-8" } });
