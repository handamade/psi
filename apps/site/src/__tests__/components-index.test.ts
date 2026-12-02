import { describe, expect, it } from "vitest";
import { COMPONENTS_INDEX_INTRO, componentsIndexMd } from "../lib/components-index";

describe("componentsIndexMd", () => {
  it("lists each component in order, linked to its markdown twin, with its summary", () => {
    const md = componentsIndexMd([
      { slug: "app-shell", title: "AppShell", summary: "The page frame." },
      { slug: "button", title: "Button", summary: "Starts an action." },
    ]);
    expect(md).toBe(
      `# Components\n\n${COMPONENTS_INDEX_INTRO}\n\n` +
        "- [AppShell](https://psi.kurkin.de/docs/components/app-shell.md): The page frame.\n" +
        "- [Button](https://psi.kurkin.de/docs/components/button.md): Starts an action.\n",
    );
  });
});
