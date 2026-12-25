import { codeToHtml, createCssVariablesTheme } from "shiki";

import type { CodeLink } from "./link-components";

/** Shiki emits var(--shiki-*) instead of colours; docs.css maps each one
 * to a --psi-* token, so code follows the theme like everything else. */
export const psiShikiTheme = createCssVariablesTheme({
  name: "psi",
  variablePrefix: "--shiki-",
  variableDefaults: {},
  fontStyle: true,
});

export async function highlight(
  code: string,
  lang: "tsx" | "ts" | "bash" | "css" | "json" | "html",
  links: CodeLink[] = [],
): Promise<string> {
  return codeToHtml(code.trimEnd(), { lang, theme: psiShikiTheme, decorations: links });
}
