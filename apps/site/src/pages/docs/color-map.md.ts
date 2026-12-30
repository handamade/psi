import type { APIRoute } from "astro";
import { colorMapMd } from "../../color/page";

export const GET: APIRoute = () => new Response(colorMapMd(), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
