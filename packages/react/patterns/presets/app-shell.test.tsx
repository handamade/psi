import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShellPattern } from "./app-shell.js";

const width = (narrow: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: narrow && query.includes("width < 960px") }));
afterEach(() => vi.unstubAllGlobals());

const menu = () => screen.getByRole("button", { name: "Menu" });
const shell = () => document.querySelector("[data-psi-app-shell]")!.getAttribute("data-psi-sidebar-state");

describe("AppShellPattern (D239)", () => {
  it("starts open in a wide window, and the button says and changes it", async () => {
    width(false);
    render(<AppShellPattern />);
    expect(shell()).toBe("open");
    expect(menu()).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(menu().getAttribute("aria-controls")!)).toContainElement(screen.getByRole("navigation", { name: "Main" }));
    await userEvent.click(menu());
    expect(shell()).toBe("closed");
    expect(menu()).toHaveAttribute("aria-expanded", "false");
  });

  it("starts closed in a narrow one", () => {
    width(true);
    render(<AppShellPattern />);
    expect(shell()).toBe("closed");
    expect(menu()).toHaveAttribute("aria-expanded", "false");
  });
});
