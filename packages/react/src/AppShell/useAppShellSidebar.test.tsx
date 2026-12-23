// D188: the state behind a sidebar toggle, and sidebarOpen left out.
import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { AppShell } from "./AppShell.js";
import { useAppShellSidebar } from "./useAppShellSidebar.js";
import { stubWindow } from "./narrowWindow.testutil.js";

let win: ReturnType<typeof stubWindow>;
beforeEach(() => {
  win = stubWindow(false);
});
afterEach(() => win.restore());

const state = () => document.querySelector("[data-psi-app-shell]")!.getAttribute("data-psi-sidebar-state");
const nav = <nav aria-label="Main"><a href="#a">Inside</a></nav>;

describe("AppShell without sidebarOpen (D188)", () => {
  it("is open in a wide window and closed in a narrow one, and follows a resize", () => {
    render(<AppShell sidebar={nav}>Page</AppShell>);
    expect(state()).toBe("open");
    win.resize(true);
    expect(state()).toBe("closed");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    win.resize(false);
    expect(state()).toBe("open");
  });

  it("true and false are obeyed at any width", () => {
    win.resize(true);
    const { rerender } = render(<AppShell sidebar={nav} sidebarOpen>Page</AppShell>);
    expect(state()).toBe("open");
    rerender(<AppShell sidebar={nav} sidebarOpen={false}>Page</AppShell>);
    win.resize(false);
    expect(state()).toBe("closed");
  });

  it("marks the server's HTML for the CSS to close below md, and only when nothing was chosen", () => {
    expect(renderToString(<AppShell sidebar={nav}>Page</AppShell>)).toContain("narrowClosed");
    expect(renderToString(<AppShell sidebar={nav} sidebarOpen>Page</AppShell>)).not.toContain("narrowClosed");
    expect(renderToString(<AppShell>Page</AppShell>)).not.toContain("narrowClosed");
  });

  it("printing changes nothing, in a wide window or a narrow one", () => {
    render(<AppShell sidebar={nav}>Page</AppShell>);
    win.print(true);
    expect(state()).toBe("open");
    win.print(false);
    win.resize(true);
    win.print(true);
    expect(state()).toBe("closed");
  });

  it("works where there is no matchMedia", () => {
    (window as { matchMedia?: unknown }).matchMedia = undefined;
    render(<AppShell sidebar={nav}>Page</AppShell>);
    expect(state()).toBe("open");
  });

  it("stops listening when it leaves", () => {
    const { unmount } = render(<AppShell sidebar={nav}>Page</AppShell>);
    expect(win.listening()).toBeGreaterThan(0);
    unmount();
    expect(win.listening()).toBe(0);
  });
});

describe("useAppShellSidebar (D188)", () => {
  it("starts with nothing chosen, so the first paint fits the window", () => {
    const { result } = renderHook(() => useAppShellSidebar());
    expect(result.current.sidebarOpen).toBeUndefined();
    expect(result.current.expanded).toBe(true);
  });

  it("toggles in a wide window", () => {
    const { result } = renderHook(() => useAppShellSidebar());
    act(() => result.current.toggle());
    expect(result.current.sidebarOpen).toBe(false);
    expect(result.current.expanded).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.expanded).toBe(true);
  });

  it("starts closed in a narrow window and opens there", () => {
    win.resize(true);
    const { result } = renderHook(() => useAppShellSidebar());
    expect(result.current.expanded).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.sidebarOpen).toBe(true);
    expect(result.current.expanded).toBe(true);
    act(() => result.current.onSidebarOpenChange(false));
    expect(result.current.expanded).toBe(false);
  });

  it("a window made narrow never opens the sidebar, and made wide again it has the wide choice", () => {
    const { result } = renderHook(() => useAppShellSidebar());
    win.resize(true);
    expect(result.current.expanded).toBe(false);
    act(() => result.current.toggle());
    win.resize(false);
    expect(result.current.expanded).toBe(true);
    act(() => result.current.toggle());
    win.resize(true);
    expect(result.current.expanded).toBe(false);
    win.resize(false);
    expect(result.current.expanded).toBe(false);
  });

  it("defaultOpen={false} starts closed at every width", () => {
    const { result } = renderHook(() => useAppShellSidebar({ defaultOpen: false }));
    expect(result.current.sidebarOpen).toBe(false);
    expect(result.current.expanded).toBe(false);
  });
});
