import { screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

describe("jsdom popover polyfill", () => {
  it("showPopover and hidePopover exist and toggle data-open", () => {
    const el = document.createElement("div");
    el.setAttribute("popover", "auto");
    document.body.appendChild(el);

    expect(typeof el.showPopover).toBe("function");
    el.showPopover();
    expect(el.getAttribute("data-open")).toBe("");

    el.hidePopover();
    expect(el.hasAttribute("data-open")).toBe(false);
  });

  it("lets a role query and axe see any open popup, and none that is closed (D208)", () => {
    const el = document.createElement("div");
    el.setAttribute("popover", "manual");
    el.setAttribute("role", "listbox");
    document.body.appendChild(el);

    expect(screen.queryByRole("listbox")).toBeNull();
    el.showPopover();
    expect(screen.getByRole("listbox")).toBeVisible();
    el.hidePopover();
    expect(screen.queryByRole("listbox")).toBeNull();
    el.remove();
  });
});
