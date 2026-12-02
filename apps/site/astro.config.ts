import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

import { psiShikiTheme } from "./src/lib/highlight";
import { psiFacts } from "./vite-plugin-psi-facts";

export default defineConfig({
  site: "https://psi.kurkin.de",
  output: "static",
  // Keep Astro 6's whitespace handling: the homepage's inline runs were
  // written against it (Astro 7 defaults compressHTML to "jsx").
  compressHTML: true,
  integrations: [
    react(),
    mdx(),
    // The standalone example and specimen pages are noindex iframe targets.
    sitemap({ filter: (page) => !page.includes("/docs/examples/") && !page.includes("/docs/explore/frame/") }),
  ],
  vite: {
    plugins: [psiFacts()],
    // loadIndex() reads psi-index.json beside its own module; bundled into a
    // prerender chunk that file does not exist, so keep the package external.
    environments: { prerender: { resolve: { external: ["@handamade/psi-mcp"] } } },
  },
  markdown: { shikiConfig: { theme: psiShikiTheme } },
  server: { port: 5199 },
});
