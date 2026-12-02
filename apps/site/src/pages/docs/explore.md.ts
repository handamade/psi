import type { APIRoute } from "astro";
import { exploreMd } from "../../explore/sections";

export const GET: APIRoute = () =>
  new Response(exploreMd(), { headers: { "content-type": "text/markdown; charset=utf-8" } });
