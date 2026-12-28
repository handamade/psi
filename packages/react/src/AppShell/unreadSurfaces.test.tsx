import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell, type AppShellProps } from "./AppShell.js";

afterEach(() => {
  vi.restoreAllMocks();
  document.head.querySelector("[data-tokens]")?.remove();
});

const DEFAULTS = `
  --psi-transparent: transparent; --psi-radius-0: 0; --psi-radius-12: 0.75rem; --psi-bg-primary: white; --psi-bg-secondary: silver;
  --psi-app-shell-bg: transparent; --psi-app-shell-main-bg: transparent; --psi-app-shell-main-radius: 0;
  --psi-app-shell-frame-bg: silver; --psi-app-shell-frame-main-bg: white; --psi-app-shell-frame-main-radius: 0.75rem;`;

function warnings(theme: string, props: Partial<AppShellProps> = {}) {
  const sheet = document.createElement("style");
  sheet.dataset.tokens = "";
  sheet.textContent = `main { ${DEFAULTS} ${theme} }`;
  document.head.append(sheet);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { rerender } = render(<AppShell header="Head" sidebar="Side" {...props}>Page</AppShell>);
  rerender(<AppShell header="Head" sidebar="Side" {...props}>Another</AppShell>);
  return warn.mock.calls.flat();
}

describe("a theme that sets the frame's other names (D239)", () => {
  it("is quiet for a theme that sets neither, with and without frameTheme", () => {
    expect(warnings("")).toEqual([]);
    expect(warnings("", { frameTheme: "dark" })).toEqual([]);
  });

  it("says once which names a shell with frameTheme does not read, and what it reads", () => {
    const [said, ...more] = warnings("--psi-app-shell-main-bg: snow; --psi-app-shell-main-radius: 1rem;", { frameTheme: "dark" });
    expect(said).toContain("sets --psi-app-shell-main-bg, --psi-app-shell-main-radius, which a shell with `frameTheme` does not read");
    expect(said).toContain("--psi-app-shell-frame-main-bg");
    expect(more).toEqual([]);
  });

  it("and the other way round", () => {
    const [said] = warnings("--psi-app-shell-frame-main-bg: snow;");
    expect(said).toContain("sets --psi-app-shell-frame-main-bg, which a shell without `frameTheme` does not read");
  });

  it("is quiet for a theme that sets both", () => {
    const both = "--psi-app-shell-main-bg: snow; --psi-app-shell-frame-main-bg: snow;";
    expect(warnings(both)).toEqual([]);
    expect(warnings(both, { frameTheme: "dark" })).toEqual([]);
  });
});
