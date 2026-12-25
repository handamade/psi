import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as react from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { fireEvent, render, screen } from "@testing-library/react";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as psi from "./index";

/** D208: the guide "Keyboard shortcuts" is code to copy, so its own two blocks
 * run here. */
const guide = readFileSync(join(__dirname, "../../docs/guides/shortcuts.mdx"), "utf8");
const source = [...guide.matchAll(/```tsx\n([\s\S]*?)```/g)].map((m) => m[1]!).join("\n");
const names = ["Tooltip", "IconButton", "IconSearch"] as const;
const { outputText } = ts.transpileModule(`${source}\nexport { SearchButton };`, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});
const exported = {} as { SearchButton: (p: { openSearch: () => void }) => react.ReactElement };
new Function("require", "exports", ...names, outputText)(
  (name: string) => ({ react, "react/jsx-runtime": jsxRuntime })[name],
  exported,
  ...names.map((n) => psi[n]),
);

let modal = false;
let openSearch: ReturnType<typeof vi.fn<() => void>>;
beforeEach(() => {
  modal = false;
  openSearch = vi.fn<() => void>();
  // jsdom has no :modal.
  const real = document.querySelector.bind(document);
  vi.spyOn(document, "querySelector").mockImplementation((q: string) => (q === "dialog:modal" ? (modal ? document.body : null) : real(q)));
  render(<><exported.SearchButton openSearch={openSearch} /><input aria-label="Field" /></>);
});
afterEach(() => {
  vi.restoreAllMocks();
});
const platform = (value: string) => vi.spyOn(navigator, "platform", "get").mockReturnValue(value);
/** Whether the key ran the action. The browser does not get it when it did, or
 * when `kept` says so. */
const press = (init: KeyboardEventInit, on: Element = document.body, kept?: "kept") => {
  openSearch.mockClear();
  const prevented = !fireEvent.keyDown(on, { cancelable: true, ...init });
  const ran = openSearch.mock.calls.length === 1;
  expect(prevented).toBe(ran || kept === "kept");
  return ran;
};

describe("the shortcuts guide's code (D208)", () => {
  it("runs on Ctrl+K, and on Cmd+K only on a Mac", () => {
    platform("Win32");
    expect(press({ key: "k", code: "KeyK", ctrlKey: true })).toBe(true);
    expect(press({ key: "k", code: "KeyK", metaKey: true })).toBe(false);
    platform("MacIntel");
    expect(press({ key: "k", code: "KeyK", ctrlKey: true })).toBe(false);
    expect(press({ key: "k", code: "KeyK", metaKey: true })).toBe(true);
  });

  it("goes by the letter, and by the place on a keyboard with no Latin letters", () => {
    platform("Win32");
    expect(press({ key: "k", code: "KeyV", ctrlKey: true }), "Dvorak").toBe(true);
    expect(press({ key: "t", code: "KeyK", ctrlKey: true }), "Dvorak's T").toBe(false);
    expect(press({ key: "л", code: "KeyK", ctrlKey: true }), "Ukrainian").toBe(true);
    expect(press({ key: ",", code: "KeyK", ctrlKey: true }), "a comma there, as at M on a French one").toBe(false);
  });

  it("leaves other keys, a held key, a composed one and a handled one alone", () => {
    platform("Win32");
    const base = { key: "k", code: "KeyK", ctrlKey: true };
    for (const more of [{ altKey: true }, { shiftKey: true }, { metaKey: true }, { ctrlKey: false }, { isComposing: true }]) {
      expect(press({ ...base, ...more }), JSON.stringify(more)).toBe(false);
    }
    // Held down: once is enough, and the browser does not get the rest.
    expect(press({ ...base, repeat: true }, document.body, "kept")).toBe(false);
    const stop = (e: Event) => e.preventDefault();
    document.body.addEventListener("keydown", stop);
    fireEvent.keyDown(document.body, base);
    document.body.removeEventListener("keydown", stop);
    expect(openSearch).not.toHaveBeenCalled();
  });

  it("works in a field, not behind a modal, and is told on the button", () => {
    platform("Win32");
    const base = { key: "k", code: "KeyK", ctrlKey: true };
    expect(press(base, screen.getByRole("textbox"))).toBe(true);
    modal = true;
    expect(press(base, document.body, "kept")).toBe(false);
    expect(screen.getByRole("button", { name: "Search" })).toHaveAttribute("aria-keyshortcuts", "Control+K Meta+K");
  });
});
