import type { StorybookConfig } from "@storybook/react-vite";
import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import { psiComponentsLayer } from "../../../packages/react/scripts/components-layer.ts";

const config: StorybookConfig = {
  stories: [
    "../src/**/*.stories.tsx",
    "../../../packages/react/src/**/*.stories.tsx",
    "../../../packages/charts/src/**/*.stories.tsx",
  ],
  // The logo and the tab icon (D217).
  staticDirs: ["../public"],
  addons: ["@storybook/addon-a11y", "@storybook/addon-docs"],
  framework: "@storybook/react-vite",
  // D94: Storybook compiles the component CSS Modules from source, so it needs
  // the same layer wrap as the library build, or `vr` would render the old
  // cascade.
  // D166: psi-charts imports `@handamade/psi-react` by name, which resolves to
  // react's dist, whose class names only its dist/styles.css styles, and the
  // preview loads none. Point the bare name at react's source so the chart
  // stories render the same TabsBar, SegmentedControl, TabPanel and Table as
  // react's own stories. The `/styles` subpaths keep resolving to dist.
  viteFinal: (config) =>
    mergeConfig(config, {
      css: { postcss: { plugins: [psiComponentsLayer()] } },
      resolve: {
        alias: [
          {
            find: /^@handamade\/psi-react$/,
            replacement: fileURLToPath(new URL("../../../packages/react/src/index.ts", import.meta.url)),
          },
        ],
      },
    }),
};

export default config;
