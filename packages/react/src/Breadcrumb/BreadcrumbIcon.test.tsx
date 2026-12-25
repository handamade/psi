import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { IconSettings } from "../icons/IconSettings.js";
import { Menu } from "../Menu/Menu.js";
import { Breadcrumb } from "./Breadcrumb.js";
import { BreadcrumbItem, LevelContext } from "./BreadcrumbItem.js";

const Link = ({ to, ...rest }: { to: string } & ComponentProps<"a">) => <a {...rest} href={to} />;

describe("BreadcrumbItem icon (D213)", () => {
  it("sits in the link or the text before the name, and is not part of it", () => {
    render(
      <Breadcrumb>
        <BreadcrumbItem href="/" icon={<IconSettings />}>Settings</BreadcrumbItem>
        <BreadcrumbItem icon={<IconSettings />}><Link to="/cards" className="mine">Cards</Link></BreadcrumbItem>
        <BreadcrumbItem icon={<IconSettings />} current>Card 4021</BreadcrumbItem>
      </Breadcrumb>,
    );
    const current = screen.getByText("Card 4021").parentElement!;
    expect(current).toHaveAttribute("aria-current", "page");
    for (const el of [screen.getByRole("link", { name: "Settings" }), screen.getByRole("link", { name: "Cards" }), current]) {
      const slot = el.firstElementChild!;
      expect(slot).toHaveAttribute("aria-hidden", "true");
      expect(slot.querySelector("svg")).not.toBeNull();
    }
    expect(screen.getByRole("link", { name: "Cards" })).toHaveClass("mine");
  });

  it("adds nothing without one", () => {
    render(<Breadcrumb><BreadcrumbItem href="/" icon={false}>Home</BreadcrumbItem></Breadcrumb>);
    expect(screen.getByRole("link").innerHTML).toBe("Home");
  });

  it("keeps the function a router's link takes as its children", () => {
    const NavLink = ({ to, children }: { to: string; children: (state: { isActive: boolean }) => React.ReactNode }) => (
      <a href={to}>{children({ isActive: true })}</a>
    );
    render(
      <Breadcrumb>
        <BreadcrumbItem icon={<IconSettings />}>
          <NavLink to="/a">{({ isActive }) => (isActive ? "Here" : "There")}</NavLink>
        </BreadcrumbItem>
      </Breadcrumb>,
    );
    expect(screen.getByRole("link", { name: "Here" }).querySelector("svg")).not.toBeNull();
  });

  it("is left out in the menu", () => {
    render(
      <Menu open onClose={() => {}} trigger={<button>t</button>}>
        <LevelContext.Provider value={{ in: "menu", index: 1, hidden: false }}>
          <BreadcrumbItem href="/a" icon={<IconSettings />}>Cards</BreadcrumbItem>
        </LevelContext.Provider>
      </Menu>,
    );
    expect(screen.getByRole("menuitem", { name: "Cards", hidden: true }).querySelector("svg")).toBeNull();
  });
});
