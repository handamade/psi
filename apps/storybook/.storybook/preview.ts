import type { Preview } from "@storybook/react-vite";
import { createElement } from "react";

import "./layers.css";
import "@handamade/psi-tokens/base.css";
import "@handamade/psi-tokens/light.css";
import "@handamade/psi-tokens/dark.css";
import "@handamade/psi-tokens/acme.css";
import "@handamade/psi-tokens/ember.css";
import "@handamade/psi-tokens/utilities.css";
import "@handamade/psi-tokens/components.css";
import "./preview.css";

// D218: the accessibility addon runs axe after every story. `vr` reads its
// report, in Chromium. The behaviour specs also run in Firefox and WebKit, which
// need no second opinion from it, and Playwright's WebKit crashes when axe reads
// the styles of tabs that scroll. A person's own browser is not `webdriver`.
const axeOnRequest = navigator.webdriver && !/Chrome\//.test(navigator.userAgent);

const preview: Preview = {
  // Generated docs page per component — public link targets for the website
  tags: ["autodocs"],
  globalTypes: {
    theme: {
      description: "Design system theme",
      toolbar: {
        title: "Theme",
        icon: "paintbrush",
        items: [
          { value: "light", title: "Light", icon: "sun" },
          { value: "dark", title: "Dark", icon: "moon" },
          { value: "acme", title: "Acme", icon: "paintbrush" },
          { value: "ember", title: "Ember", icon: "circlehollow" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "light",
    vr: false,
    a11y: { manual: axeOnRequest },
  },
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme ?? "light";
      // The preview iframe is the app root: per the house rule, the theme
      // lives on <html> and the canvas paints bg/fg itself (preview.css) —
      // theme CSS never paints backgrounds (HAN-38). It does declare
      // color-scheme, so the browser's own parts follow the theme (D116).
      document.documentElement.dataset.psiTheme = theme;
      return createElement("div", { style: { padding: "1rem" } }, createElement(Story));
    },
  ],
};

export default preview;
