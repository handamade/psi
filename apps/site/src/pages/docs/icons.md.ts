import type { APIRoute } from "astro";
import { iconsMd } from "../../lib/markdown";

export const GET: APIRoute = () => new Response(iconsMd(), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
