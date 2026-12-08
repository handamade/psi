import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { psiComponentsLayer } from "../react/scripts/components-layer";

export default defineConfig({
  plugins: [react()],
  // D94: component rules ship in @layer psi.components, as psi-react's do.
  css: { postcss: { plugins: [psiComponentsLayer()] } },
  build: {
    lib: { entry: "src/index.ts", formats: ["es"], fileName: "index" },
    rollupOptions: {
      external: ["react", "react-dom", "react/jsx-runtime", "@handamade/psi-react", /^@visx\//],
      output: { assetFileNames: "styles[extname]" },
    },
    cssCodeSplit: false,
  },
});
