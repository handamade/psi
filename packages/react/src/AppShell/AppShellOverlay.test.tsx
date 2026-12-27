// D188: sidebarNarrow="overlay", a sidebar over the page below md.
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AppShell } from "./AppShell.js";
import type { AppShellProps } from "./AppShell.js";
import { Dialog } from "../Dialog/Dialog.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { useAppShellSidebar } from "./useAppShellSidebar.js";
import { stubWindow } from "./narrowWindow.testutil.js";

let win: ReturnType<typeof stubWindow>;
beforeEach(() => {
  win = stubWindow(true);
});
afterEach(() => win.restore());

function App({ settings = false, ...props }: Partial<AppShellProps> & { settings?: boolean }) {
  const { expanded, toggle, ...shell } = useAppShellSidebar();
  return (
    <AppShell
      sidebarNarrow="overlay"
      skipLink={<a href="#main">Skip</a>}
      header={<button aria-controls="sidebar" aria-expanded={expanded} onClick={toggle}>Menu</button>}
      sidebar={
        <nav aria-label="Main">
          <a href="#one">One</a>
          <a href="#new" target="_blank" rel="noreferrer">New tab</a>
          <button>Act</button>
        </nav>
      }
      {...shell}
      {...props}
    >
      <a href="#page">Page link</a>
      <Dialog open={settings} onClose={() => {}} title="Settings">
        <button>Save</button>
      </Dialog>
    </AppShell>
  );
}

const menu = () => screen.getByText("Menu");
const state = () => document.querySelector("[data-psi-app-shell]")!.getAttribute("data-psi-sidebar-state");
const scrim = () => screen.queryByRole("button", { name: "Close sidebar" });
const open = () => {
  menu().focus();
  fireEvent.click(menu());
};

for (const sidebarMotion of ["instant", "slide"] as const) {
  describe(`AppShell sidebarNarrow="overlay", ${sidebarMotion} (D188)`, () => {
    it("opens over the page: focus goes in and the rest is inert", () => {
      render(<App sidebarMotion={sidebarMotion} />);
      expect(state()).toBe("closed");
      expect(scrim()).toBeNull();
      open();
      expect(state()).toBe("open");
      expect(screen.getByText("One")).toHaveFocus();
      for (const el of [screen.getByText("Skip"), menu(), screen.getByRole("main")]) {
        expect(el.closest("[inert]")).not.toBeNull();
      }
      expect(document.getElementById("sidebar")!.closest("[inert]")).toBeNull();
      expect(scrim()).toBeInTheDocument();
      expect(scrim()!.closest("[inert]")).toBeNull();
    });

    it("Escape closes it, focus returns to the toggle, and the page is live again", () => {
      render(<App sidebarMotion={sidebarMotion} />);
      open();
      expect(fireEvent.keyDown(document.activeElement!, { key: "Escape" })).toBe(false);
      expect(state()).toBe("closed");
      expect(menu()).toHaveFocus();
      expect(screen.getByRole("main").closest("[inert]")).toBeNull();
      expect(menu().closest("[inert]")).toBeNull();
      expect(scrim()).toBeNull();
    });

    it("a press on the scrim closes it, wherever focus was", () => {
      render(<App sidebarMotion={sidebarMotion} />);
      open();
      (document.activeElement as HTMLElement).blur();
      fireEvent.click(scrim()!);
      expect(state()).toBe("closed");
      expect(menu()).toHaveFocus();
      open();
      scrim()!.focus();
      fireEvent.click(scrim()!);
      expect(menu()).toHaveFocus();
    });

    it("following a link closes it, also one a router prevented", () => {
      render(<App sidebarMotion={sidebarMotion} />);
      open();
      screen.getByText("One").addEventListener("click", (e) => e.preventDefault());
      fireEvent.click(screen.getByText("One"));
      expect(state()).toBe("closed");
      expect(menu()).toHaveFocus();
    });
  });
}

describe('AppShell sidebarNarrow="overlay" (D188)', () => {
  it("stays open for a new tab, a modified click and a button", () => {
    render(<App />);
    open();
    fireEvent.click(screen.getByText("New tab"));
    fireEvent.click(screen.getByText("One"), { metaKey: true });
    fireEvent.click(screen.getByText("One"), { ctrlKey: true });
    fireEvent.click(screen.getByText("Act"));
    expect(state()).toBe("open");
  });

  it("leaves an Escape that something else used, or that ends a composition", () => {
    render(<App />);
    open();
    const act = screen.getByText("Act");
    const prevent = (e: Event) => e.preventDefault();
    act.addEventListener("keydown", prevent);
    fireEvent.keyDown(act, { key: "Escape" });
    act.removeEventListener("keydown", prevent);
    fireEvent.keyDown(act, { key: "Escape", isComposing: true });
    fireEvent.keyDown(act, { key: "Escape", keyCode: 229 });
    fireEvent.keyDown(act, { key: "Enter" });
    expect(state()).toBe("open");
  });

  it("a Dialog the page opens from it is not inert, and has Escape first", () => {
    const { rerender } = render(<App />);
    open();
    rerender(<App settings />);
    const dialog = screen.getByRole("dialog");
    expect(dialog.closest("[inert]")).toBeNull();
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(state()).toBe("open");
    rerender(<App />);
    expect(screen.getByRole("main").closest("[inert]")).not.toBeNull();
  });

  it("leaves an element the app made inert as it was", () => {
    render(<App skipLink={<p inert>Ours</p>} />);
    open();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.getByText("Ours")).toHaveAttribute("inert");
  });

  it("is an ordinary column in a wide window: nothing inert, no scrim, links leave it open", () => {
    win.resize(false);
    render(<App />);
    expect(state()).toBe("open");
    expect(scrim()).toBeNull();
    expect(document.querySelector("[inert]")).toBeNull();
    expect(document.body).toHaveFocus();
    fireEvent.click(screen.getByText("One"));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(state()).toBe("open");
  });

  it("stops being modal when the window grows", () => {
    render(<App />);
    open();
    win.resize(false);
    expect(document.querySelector("[inert]")).toBeNull();
    expect(scrim()).toBeNull();
  });

  it("F6 does nothing while it lies over the page", () => {
    render(<App />);
    open();
    fireEvent.keyDown(document.activeElement!, { key: "F6" });
    expect(screen.getByText("One")).toHaveFocus();
  });

  it("skips a hidden control, and falls back to the sidebar itself", () => {
    const { unmount } = render(
      <App sidebar={<nav aria-label="Main"><ul hidden><li><a href="#x">Hidden</a></li></ul><button disabled>Off</button><a href="#y">Shown</a></nav>} />,
    );
    open();
    expect(screen.getByText("Shown")).toHaveFocus();
    unmount();
    render(<App sidebar={<p>Nothing to press</p>} />);
    open();
    expect(document.getElementById("sidebar")).toHaveFocus();
  });

  it("skips a control that CSS hides, in the sidebar and in a Dialog", () => {
    // jsdom focuses an element that is display: none, which a browser does not.
    const focus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function (this: HTMLElement, options?: FocusOptions) {
      if (!this.closest("[data-unseen]")) focus.call(this, options);
    };
    try {
      render(<App sidebar={<nav aria-label="Main"><a href="#x" data-unseen="">Collapse</a><a href="#y">Shown</a></nav>} />);
      open();
      expect(screen.getByText("Shown")).toHaveFocus();
    } finally {
      HTMLElement.prototype.focus = focus;
    }
  });

  it("a part that arrives while it is open is inert too", async () => {
    const { rerender } = render(<App skipLink={null} />);
    open();
    rerender(<App />);
    await waitFor(() => expect(screen.getByText("Skip")).toHaveAttribute("inert"));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.getByText("Skip")).not.toHaveAttribute("inert");
  });

  it("a link that leaves for the same tab closes it, whatever its target is called", () => {
    render(<App sidebar={<nav aria-label="Main"><a href="#t" target="_top">Top</a></nav>} />);
    open();
    fireEvent.click(screen.getByText("Top"));
    expect(state()).toBe("closed");
  });

  it("the provider names the scrim", () => {
    render(
      <PsiProvider words={{ AppShell: { closeSidebarLabel: "Seitenleiste schließen" } }}>
        <App />
      </PsiProvider>,
    );
    open();
    expect(screen.getByRole("button", { name: "Seitenleiste schließen" })).toBeInTheDocument();
  });

  it("without the prop a narrow window is as before", () => {
    render(<App sidebarNarrow={undefined} />);
    open();
    expect(state()).toBe("open");
    expect(menu()).toHaveFocus();
    expect(document.querySelector("[inert]")).toBeNull();
    expect(scrim()).toBeNull();
  });

  it("warns when nothing listens for the close", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<App />);
    expect(warn).not.toHaveBeenCalled();
    rerender(<App onSidebarOpenChange={undefined} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("onSidebarOpenChange");
    warn.mockRestore();
  });
});
