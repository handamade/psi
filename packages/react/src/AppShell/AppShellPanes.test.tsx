import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "./AppShell.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Split } from "../Split/Split.js";
import { SplitPane } from "../Split/SplitPane.js";

const Header = () => <header>Brand</header>;
const Nav = () => <nav aria-label="Workspace"><a href="#a">Overview</a></nav>;

function Desk({ sidebarOpen = true, collapse = false }: { sidebarOpen?: boolean; collapse?: boolean }) {
  return (
    <AppShell header={<Header />} sidebar={<Nav />} sidebarOpen={sidebarOpen}>
      <Split orientation="horizontal" label="Resize" size={collapse ? 0 : 50} onSizeChange={() => {}}>
        <SplitPane label="Positions" collapsible>p</SplitPane>
        <SplitPane>
          <Split orientation="vertical" label="Resize right">
            <SplitPane label="Prices">q</SplitPane>
            <SplitPane label="Charts">c</SplitPane>
          </Split>
        </SplitPane>
      </Split>
    </AppShell>
  );
}

const header = () => screen.getByText("Brand").parentElement!;
const sidebar = () => document.getElementById("sidebar")!;
const region = (name: string) => screen.getByRole("region", { name });

describe("AppShell F6 (D171)", () => {
  it("cycles header, sidebar and each leaf pane, and wraps", async () => {
    render(<Desk />);
    const order = [header(), sidebar(), region("Positions"), region("Prices"), region("Charts")];
    for (const stop of order) {
      await userEvent.keyboard("{F6}");
      expect(stop).toHaveFocus();
    }
    await userEvent.keyboard("{F6}");
    expect(header()).toHaveFocus();
    await userEvent.keyboard("{Shift>}{F6}{/Shift}");
    expect(region("Charts")).toHaveFocus();
  });

  it("starts from the stop that holds focus", async () => {
    render(<Desk />);
    screen.getByRole("link", { name: "Overview" }).focus();
    await userEvent.keyboard("{F6}");
    expect(region("Positions")).toHaveFocus();
  });

  it("skips a closed sidebar and a collapsed pane", async () => {
    render(<Desk sidebarOpen={false} collapse />);
    await userEvent.keyboard("{F6}{F6}");
    expect(region("Prices")).toHaveFocus();
  });

  it("stops at main when main holds no panes", async () => {
    render(<AppShell header={<Header />}><p>Page</p></AppShell>);
    await userEvent.keyboard("{F6}{F6}");
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("skips a sidebar slid shut", async () => {
    render(
      <AppShell header={<Header />} sidebar={<Nav />} sidebarOpen={false} sidebarMotion="slide">
        <p>Page</p>
      </AppShell>,
    );
    await userEvent.keyboard("{F6}{F6}");
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("does nothing when another handler prevented the key", async () => {
    const prevent = (e: KeyboardEvent) => e.preventDefault();
    window.addEventListener("keydown", prevent, { capture: true });
    render(<Desk />);
    await userEvent.keyboard("{F6}");
    expect(document.body).toHaveFocus();
    window.removeEventListener("keydown", prevent, { capture: true });
  });

  it("does nothing inside an open modal Dialog", async () => {
    render(
      <>
        <Desk />
        <Dialog open title="Confirm" onClose={() => {}}><button>Inside</button></Dialog>
      </>,
    );
    screen.getByRole("button", { name: "Inside" }).focus();
    await userEvent.keyboard("{F6}");
    expect(screen.getByRole("button", { name: "Inside" })).toHaveFocus();
  });

  it("removes its listener on unmount", async () => {
    const { unmount } = render(<Desk />);
    unmount();
    const outside = document.body.appendChild(document.createElement("button"));
    outside.focus();
    await userEvent.keyboard("{F6}");
    expect(outside).toHaveFocus();
    outside.remove();
  });
});
