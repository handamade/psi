// D188: sidebarCollapse="rail", a closed sidebar that keeps its icons.
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { AppShell } from "./AppShell.js";
import type { AppShellProps } from "./AppShell.js";
import { Dialog } from "../Dialog/Dialog.js";
import { NavGroup } from "../NavTree/NavGroup.js";
import { NavItem } from "../NavTree/NavItem.js";
import { NavTree } from "../NavTree/NavTree.js";
import { IconSearch } from "../icons/IconSearch.js";
import { IconSettings } from "../icons/IconSettings.js";
import { stubWindow } from "./narrowWindow.testutil.js";

let win: ReturnType<typeof stubWindow>;
beforeEach(() => {
  win = stubWindow(false);
});
afterEach(() => win.restore());

function App({ initialOpen = false, groupOpen = false, ...props }: Partial<AppShellProps> & { initialOpen?: boolean; groupOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const [group, setGroup] = useState(groupOpen);
  return (
    <AppShell
      sidebarCollapse="rail"
      sidebarOpen={open}
      onSidebarOpenChange={setOpen}
      header={<button aria-controls="sidebar" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>}
      sidebar={
        <NavTree aria-label="Main">
          <NavItem href="#search" icon={<IconSearch />}>Search</NavItem>
          <NavGroup label="Settings" icon={<IconSettings />} open={group} onOpenChange={setGroup}>
            <NavItem href="#users">Users</NavItem>
          </NavGroup>
        </NavTree>
      }
      {...props}
    >
      {props.children ?? "Page"}
    </AppShell>
  );
}

const state = () => document.querySelector("[data-psi-app-shell]")!.getAttribute("data-psi-sidebar-state");
const hint = () => document.querySelector('[role="tooltip"]');
const groupButton = () => screen.getByRole("button", { name: "Settings" });

describe('AppShell sidebarCollapse="rail" (D188)', () => {
  for (const sidebarMotion of ["instant", "slide"] as const) {
    it(`${sidebarMotion}: closed, the entries keep their names and stay reachable`, () => {
      render(<App sidebarMotion={sidebarMotion} />);
      expect(state()).toBe("rail");
      const sidebar = document.getElementById("sidebar")!;
      expect(sidebar).not.toHaveAttribute("hidden");
      expect(sidebar).not.toHaveAttribute("inert");
      expect(within(sidebar).getByRole("link", { name: "Search" })).toBeInTheDocument();
      expect(groupButton()).toBeInTheDocument();
    });
  }

  it("below md there is no rail: a closed sidebar is hidden", () => {
    render(<App />);
    win.resize(true);
    expect(state()).toBe("closed");
    expect(document.getElementById("sidebar")).toHaveAttribute("hidden");
  });

  it("open, it is the ordinary sidebar", () => {
    render(<App initialOpen />);
    expect(state()).toBe("open");
    fireEvent.click(groupButton());
    expect(groupButton()).toHaveAttribute("aria-expanded", "true");
    fireEvent.focusIn(screen.getByRole("link", { name: "Search" }));
    expect(hint()).toBeNull();
  });

  it("pressing a group opens the sidebar with that group open", () => {
    render(<App />);
    fireEvent.click(groupButton());
    expect(state()).toBe("open");
    expect(groupButton()).toHaveAttribute("aria-expanded", "true");
  });

  it("pressing a group that is open already leaves it open", () => {
    render(<App groupOpen />);
    fireEvent.click(groupButton());
    expect(state()).toBe("open");
    expect(groupButton()).toHaveAttribute("aria-expanded", "true");
  });

  it("a group that is open says so only where its entries are drawn (D192)", () => {
    render(<App initialOpen groupOpen />);
    const list = () => document.getElementById(groupButton().getAttribute("aria-controls")!)!;
    expect(groupButton()).toHaveAttribute("aria-expanded", "true");
    expect(list()).not.toHaveAttribute("hidden");
    fireEvent.click(screen.getByText("Menu"));
    expect(state()).toBe("rail");
    expect(groupButton()).toHaveAttribute("aria-expanded", "false");
    expect(list()).toHaveAttribute("hidden");
    fireEvent.click(screen.getByText("Menu"));
    expect(groupButton()).toHaveAttribute("aria-expanded", "true");
    expect(list()).not.toHaveAttribute("hidden");
  });

  it("pressing a group in the rail tells the app only what changes (D192)", () => {
    const onOpenChange = vi.fn();
    const tree = (open: boolean) => (
      <NavTree aria-label="Main">
        <NavGroup label="Settings" icon={<IconSettings />} open={open} onOpenChange={onOpenChange}><NavItem href="#u">Users</NavItem></NavGroup>
      </NavTree>
    );
    const { unmount } = render(<App sidebar={tree(true)} />);
    fireEvent.click(groupButton());
    expect(state()).toBe("open");
    expect(onOpenChange).not.toHaveBeenCalled();
    unmount();
    render(<App sidebar={tree(false)} />);
    fireEvent.click(groupButton());
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  it("a group outside the rail follows open: in main, and in a Dialog the sidebar holds (D192)", () => {
    const group = (label: string) => (
      <NavTree aria-label={label}>
        <NavGroup label={label} open onOpenChange={() => {}}><NavItem href="#u">Users</NavItem></NavGroup>
      </NavTree>
    );
    render(<App sidebar={<Dialog open title="All pages" onClose={() => {}}>{group("In a dialog")}</Dialog>}>{group("In main")}</App>);
    expect(state()).toBe("rail");
    expect(screen.getByRole("button", { name: "In a dialog", hidden: true })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "In main", hidden: true })).toHaveAttribute("aria-expanded", "true");
  });

  it.each([
    ["a Dialog", (children: ReactNode) => <Dialog open title="All pages" onClose={() => {}}>{children}</Dialog>],
    ["a popover of the app's own", (children: ReactNode) => <div popover="auto">{children}</div>],
    ["a flyout a library moves to the body", (children: ReactNode) => createPortal(<div role="dialog">{children}</div>, document.body)],
  ])("a press on a group in %s the sidebar holds is the group's own (D192)", (_, wrap) => {
    const onOpenChange = vi.fn();
    const onSidebarOpenChange = vi.fn();
    render(
      <App onSidebarOpenChange={onSidebarOpenChange} sidebar={wrap(
        <NavTree aria-label="All pages">
          <NavGroup label="People" open onOpenChange={onOpenChange}><NavItem href="#u">Users</NavItem></NavGroup>
        </NavTree>,
      )} />,
    );
    const button = screen.getByRole("button", { name: "People", hidden: true });
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(button.getAttribute("aria-controls")!)).not.toHaveAttribute("hidden");
    fireEvent.click(button);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    expect(onSidebarOpenChange).not.toHaveBeenCalled();
  });

  it("a rail in a dialog is a rail all the same (D192)", () => {
    render(<dialog open><App groupOpen /></dialog>);
    expect(groupButton()).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(groupButton());
    expect(state()).toBe("open");
    expect(groupButton()).toHaveAttribute("aria-expanded", "true");
  });

  it("F6 stops at the rail", () => {
    render(<App />);
    screen.getByText("Menu").focus();
    fireEvent.keyDown(document.activeElement!, { key: "F6" });
    expect(document.getElementById("sidebar")).toHaveFocus();
  });

  it("closing with focus in a group's entries hands it to the toggle; an entry with an icon keeps it", () => {
    render(<App initialOpen groupOpen />);
    screen.getByRole("link", { name: "Users" }).focus();
    fireEvent.click(screen.getByText("Menu"));
    expect(screen.getByText("Menu")).toHaveFocus();
    fireEvent.click(screen.getByText("Menu"));
    screen.getByRole("link", { name: "Search" }).focus();
    fireEvent.click(screen.getByText("Menu"));
    expect(state()).toBe("rail");
    expect(screen.getByRole("link", { name: "Search" })).toHaveFocus();
  });

  it("warns about an entry with no icon, and when nothing listens for the open", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { unmount } = render(<App />);
    expect(warn).not.toHaveBeenCalled();
    unmount();
    render(<App onSidebarOpenChange={undefined} sidebar={<NavTree aria-label="Main"><NavItem href="#p">Plain</NavItem></NavTree>} />);
    const said = warn.mock.calls.map((call) => String(call[0]));
    expect(said.some((m) => m.includes("Plain") && m.includes("icon"))).toBe(true);
    expect(said.some((m) => m.includes("onSidebarOpenChange"))).toBe(true);
    warn.mockRestore();
  });
});

describe("AppShell: the rail's hints (D188)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  it("shows an entry's name on focus, and hides it on blur", () => {
    render(<App />);
    fireEvent.focusIn(screen.getByRole("link", { name: "Search" }));
    expect(hint()).toHaveTextContent("Search");
    // It repeats the name, so a screen reader must not read it.
    expect(hint()).toHaveAttribute("aria-hidden", "true");
    fireEvent.focusOut(screen.getByRole("link", { name: "Search" }));
    expect(hint()).toBeNull();
  });

  it("waits a moment on hover, moves from entry to entry, and leaves with the pointer", () => {
    render(<App />);
    fireEvent.mouseOver(screen.getByRole("link", { name: "Search" }));
    expect(hint()).toBeNull();
    wait(150);
    expect(hint()).toHaveTextContent("Search");
    fireEvent.mouseOver(groupButton());
    wait(150);
    expect(hint()).toHaveTextContent("Settings");
    fireEvent.mouseOver(hint()!);
    wait(150);
    expect(hint()).toHaveTextContent("Settings");
    fireEvent.mouseLeave(document.getElementById("sidebar")!);
    expect(hint()).toBeNull();
  });

  it("names what a reader hears: not the text inside an icon", () => {
    render(<App sidebar={<NavTree aria-label="Main"><NavItem href="#a" icon={<svg><title>Magnifier</title></svg>}>Find</NavItem></NavTree>} />);
    fireEvent.focusIn(screen.getByRole("link", { name: "Find" }));
    expect(hint()!.textContent).toBe("Find");
  });

  it("leaves the items of a menu in the navigation alone", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<App sidebar={<NavTree aria-label="Main"><li><button><i aria-hidden="true" />More</button><div popover="auto"><button>Rename</button></div></li></NavTree>} />);
    fireEvent.focusIn(screen.getByText("Rename"));
    expect(hint()).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("Escape hides it, and a hover that had begun does not bring it back", () => {
    render(<App />);
    fireEvent.focusIn(screen.getByRole("link", { name: "Search" }));
    fireEvent.mouseOver(groupButton());
    fireEvent.keyDown(document.body, { key: "Escape" });
    wait(500);
    expect(hint()).toBeNull();
  });

  it("goes when the sidebar opens", () => {
    render(<App />);
    fireEvent.focusIn(groupButton());
    fireEvent.click(groupButton());
    expect(hint()).toBeNull();
  });
});
