import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as react from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ts from "typescript";
import { beforeEach, expect, it, vi } from "vitest";
import * as psi from "./index";

/** D196: the control in the guide "Remember theme and density" is code to copy,
 * so the guide's own two blocks run here, on React and on Psi's components.
 * What needs a browser (first paint, other windows) is in the site gate. */

const guide = readFileSync(join(__dirname, "../../docs/guides/remember-choices.mdx"), "utf8");

function run(holds: string, modules: Record<string, unknown>) {
  const block = [...guide.matchAll(/```tsx\n([\s\S]*?)```/g)].map((m) => m[1]).filter((code) => code.includes(holds));
  expect(block).toHaveLength(1);
  const { outputText } = ts.transpileModule(block[0], {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const exports: Record<string, never> = {};
  new Function("require", "exports", outputText)((name: string) => {
    if (!(name in modules)) throw new Error(`the guide imports ${name}`);
    return modules[name];
  }, exports);
  return exports as Record<string, unknown>;
}

const root = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
  return () => {
    vi.unstubAllGlobals();
    delete root.dataset.psiTheme;
    delete root.dataset.psiDensity;
  };
});

it("the guide's control shows, stores and follows the choice", async () => {
  const preferences = run("// preferences.ts", { react });
  const { DisplaySettings } = run("DisplaySettings", {
    "react/jsx-runtime": jsxRuntime, "@handamade/psi-react": psi, "./preferences": preferences,
  }) as { DisplaySettings: react.ComponentType };
  render(<DisplaySettings />);
  expect(screen.getByRole("radio", { name: "System" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "Default" })).toBeChecked();

  await userEvent.click(screen.getByRole("radio", { name: "Dark" }));
  await userEvent.click(screen.getByRole("radio", { name: "Compact" }));
  expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
  expect([root.dataset.psiTheme, root.dataset.psiDensity]).toEqual(["dark", "compact"]);
  expect([localStorage.getItem("psi-theme"), localStorage.getItem("psi-density")]).toEqual(["dark", "compact"]);

  await userEvent.click(screen.getByRole("radio", { name: "System" }));
  expect(localStorage.getItem("psi-theme")).toBeNull();
  expect(root.dataset.psiTheme).toBe("light");

  // Another window of the app wrote to storage.
  localStorage.setItem("psi-density", "default");
  act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "psi-density" })));
  expect(screen.getByRole("radio", { name: "Default" })).toBeChecked();
});
