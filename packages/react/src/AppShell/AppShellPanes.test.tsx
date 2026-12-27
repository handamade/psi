import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "./AppShell.js";
import { DatePicker } from "../DatePicker/DatePicker.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Split } from "../Split/Split.js";
import { SplitPane } from "../Split/SplitPane.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";

const Header = () => <header>Brand</header>;
const Nav = () => <nav aria-label="Workspace"><a href="#a">Overview</a></nav>;

function Desk({
  sidebarOpen = true,
  collapse = false,
  ...names
}: { sidebarOpen?: boolean; collapse?: boolean; headerLabel?: string; sidebarLabel?: string }) {
  return (
    <AppShell header={<Header />} sidebar={<Nav />} sidebarOpen={sidebarOpen} {...names}>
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

  it("leaves the open calendar of a DatePicker, which belongs to the pane around it (D207)", async () => {
    render(
      <AppShell header={<Header />} sidebar={<Nav />}>
        <DatePicker aria-label="Due" locale="en-GB" today="2026-12-24" defaultValue="2026-12-24" />
      </AppShell>,
    );
    await userEvent.click(document.querySelector("[data-psi-date-open]")!);
    const day = document.querySelector<HTMLElement>('[data-date="2026-12-24"]')!;
    day.focus();
    expect(day).toHaveFocus();
    await userEvent.keyboard("{F6}");
    expect(header()).toHaveFocus();
    day.focus();
    await userEvent.keyboard("{Shift>}{F6}{/Shift}");
    expect(sidebar()).toHaveFocus();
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

  it("works in a dialog that is not modal (D192)", async () => {
    render(
      <>
        <dialog open><button>Find</button></dialog>
        <Desk />
      </>,
    );
    screen.getByRole("button", { name: "Find" }).focus();
    await userEvent.keyboard("{F6}");
    expect(header()).toHaveFocus();
  });

  it("does nothing while a modal Dialog is open, wherever focus is (D192)", async () => {
    render(
      <>
        <Desk />
        <Dialog open title="Confirm" onClose={() => {}}><button>Inside</button></Dialog>
      </>,
    );
    act(() => (document.activeElement as HTMLElement).blur());
    await userEvent.keyboard("{F6}");
    expect(document.body).toHaveFocus();
  });

  it("leaves Ctrl, Alt and Meta with F6 alone, and the F6 of an input method", () => {
    render(<Desk />);
    for (const chord of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { isComposing: true }, { keyCode: 229 }]) {
      // fireEvent returns false when the handler prevented the default.
      expect(fireEvent.keyDown(document.body, { key: "F6", ...chord })).toBe(true);
      expect(document.body).toHaveFocus();
    }
  });

  it("starts at the last pane with Shift when nothing has focus", async () => {
    render(<Desk />);
    await userEvent.keyboard("{Shift>}{F6}{/Shift}");
    expect(region("Charts")).toHaveFocus();
  });

  it("goes on from a pane whose padding was clicked", async () => {
    render(<Desk />);
    await userEvent.click(region("Positions"));
    expect(region("Positions")).toHaveFocus();
    await userEvent.keyboard("{F6}");
    expect(region("Prices")).toHaveFocus();
  });

  it("goes on from a handle to the pane after it, and back to the one before (D192)", async () => {
    render(<Desk />);
    const handle = screen.getByRole("separator", { name: "Resize right" });
    handle.focus();
    await userEvent.keyboard("{F6}");
    expect(region("Charts")).toHaveFocus();
    handle.focus();
    await userEvent.keyboard("{Shift>}{F6}{/Shift}");
    expect(region("Prices")).toHaveFocus();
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

describe("AppShell's own F6 stops have a name (D207)", () => {
  it("the header and the sidebar are named groups while F6 has focus there, not more landmarks", async () => {
    render(<Desk />);
    await userEvent.keyboard("{F6}");
    expect(screen.getByRole("group", { name: "Header" })).toBe(header());
    expect(header()).toHaveFocus();
    await userEvent.keyboard("{F6}");
    expect(screen.getByRole("group", { name: "Sidebar" })).toBe(sidebar());
    expect(sidebar()).toHaveFocus();
    expect(screen.queryByRole("group", { name: "Header" })).toBeNull();
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
  });

  // axe's "region" rule takes a name outside a landmark for content.
  it("a page at rest has no name on them, and none is left when focus goes inside", async () => {
    render(<Desk />);
    for (const stop of [header(), sidebar()]) {
      expect(stop).not.toHaveAttribute("role");
      expect(stop).not.toHaveAttribute("aria-label");
    }
    await userEvent.keyboard("{F6}{F6}");
    expect(sidebar()).toHaveAttribute("aria-label", "Sidebar");
    await userEvent.tab();
    expect(sidebar()).toContainElement(document.activeElement as HTMLElement);
    expect(sidebar()).not.toHaveAttribute("role");
    expect(sidebar()).not.toHaveAttribute("aria-label");
  });

  it("the name stays while another window has focus", async () => {
    render(<Desk />);
    await userEvent.keyboard("{F6}");
    fireEvent.blur(header());
    expect(header()).toHaveAttribute("aria-label", "Header");
  });

  it("the app's words name them", async () => {
    render(
      <PsiProvider words={{ AppShell: { headerLabel: "Kopfzeile", sidebarLabel: "Seitenleiste" } }}>
        <Desk />
      </PsiProvider>,
    );
    await userEvent.keyboard("{F6}");
    expect(header()).toHaveAccessibleName("Kopfzeile");
    await userEvent.keyboard("{F6}");
    expect(sidebar()).toHaveAccessibleName("Seitenleiste");
  });

  it("props name them with no provider, and win over one (D225)", async () => {
    const { rerender } = render(<Desk headerLabel="Desk header" sidebarLabel="Desks" />);
    await userEvent.keyboard("{F6}");
    expect(header()).toHaveAccessibleName("Desk header");
    await userEvent.keyboard("{F6}");
    expect(sidebar()).toHaveAccessibleName("Desks");
    rerender(
      <PsiProvider words={{ AppShell: { headerLabel: "Kopfzeile", sidebarLabel: "Seitenleiste" } }}>
        <Desk headerLabel="Desk header" />
      </PsiProvider>,
    );
    await userEvent.keyboard("{F6}");
    expect(header()).toHaveAccessibleName("Desk header");
    await userEvent.keyboard("{F6}");
    expect(sidebar()).toHaveAccessibleName("Seitenleiste");
  });
});
