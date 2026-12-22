import { StrictMode, useEffect } from "react";
import type { ReactNode } from "react";
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "../Dialog/Dialog.js";
import { ToastProvider } from "../Toast/ToastProvider.js";
import { PsiProvider } from "./PsiProvider.js";
import { useAnnouncer } from "./useAnnouncer.js";
import type { Announcer } from "./useAnnouncer.js";

let say: Announcer["announce"];
function Grab() {
  say = useAnnouncer().announce;
  return null;
}

const regions = (root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>("[data-psi-live-region]")];
const textIn = (root: ParentNode, politeness = "polite") =>
  [...root.querySelectorAll(`[data-psi-live-region][aria-live="${politeness}"] > *`)].map((el) => el.textContent);
/** What stands in the regions that belong to no dialog. */
const onPage = (politeness?: string) =>
  [...document.querySelectorAll(`[data-psi-live-region][aria-live="${politeness ?? "polite"}"]`)]
    .filter((el) => !el.closest("dialog"))
    .flatMap((el) => [...el.children].map((c) => c.textContent));
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("PsiProvider's live regions (D180)", () => {
  it("are one polite and one assertive, empty, after the children", () => {
    const { container } = render(<PsiProvider><p>Page</p></PsiProvider>);
    expect(container.firstElementChild).toHaveTextContent("Page");
    expect(regions().map((el) => el.getAttribute("aria-live"))).toEqual(["polite", "assertive"]);
    for (const region of regions()) {
      expect(region).toBeEmptyDOMElement();
      expect(region).toHaveAttribute("aria-atomic", "false");
      expect(region).toHaveClass("psi-sr-only");
    }
  });

  it("are in the server's markup", () => {
    expect(renderToString(<PsiProvider>Page</PsiProvider>)).toContain('aria-live="polite"');
  });

  it("get a line 100ms after it was asked for, for a second", () => {
    render(<PsiProvider><Grab /></PsiProvider>);
    act(() => say("Pair moved to column 2 of 11"));
    expect(onPage()).toEqual([]);
    wait(100);
    expect(onPage()).toEqual(["Pair moved to column 2 of 11"]);
    expect(onPage("assertive")).toEqual([]);
    wait(999);
    expect(onPage()).toHaveLength(1);
    wait(1);
    expect(onPage()).toEqual([]);
  });

  it("keep the app's lines apart, and say the same one twice", () => {
    render(<PsiProvider><Grab /></PsiProvider>);
    act(() => {
      say("Saved");
      say("Saved");
    });
    wait(100);
    expect(onPage()).toEqual(["Saved", "Saved"]);
  });

  it("route by politeness", () => {
    render(<PsiProvider><Grab /></PsiProvider>);
    act(() => say("Connection lost", { politeness: "assertive" }));
    wait(100);
    expect(onPage("assertive")).toEqual(["Connection lost"]);
    expect(onPage()).toEqual([]);
  });

  it("say what was announced as the page mounted, in StrictMode too", () => {
    function OnMount() {
      const { announce } = useAnnouncer();
      useEffect(() => announce("Loaded"), [announce]);
      return null;
    }
    render(<StrictMode><PsiProvider><OnMount /></PsiProvider></StrictMode>);
    wait(100);
    expect(new Set(onPage())).toEqual(new Set(["Loaded"]));
  });

  it("leave nothing running after unmount", () => {
    const { unmount } = render(<PsiProvider><Grab /></PsiProvider>);
    act(() => say("One"));
    wait(100);
    act(() => say("Two"));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("in an open Dialog (D180)", () => {
  const App = ({ outer = false, inner = false, children }: { outer?: boolean; inner?: boolean; children?: ReactNode }) => (
    <PsiProvider>
      <Grab />
      {children}
      <Dialog open={outer} onClose={() => {}} title="Outer">
        <Dialog open={inner} onClose={() => {}} title="Inner">Inner body</Dialog>
      </Dialog>
    </PsiProvider>
  );
  const dialogs = () => [...document.querySelectorAll("dialog")];

  it("a line goes into the dialog, and to the page once it has closed", () => {
    const { rerender } = render(<App outer />);
    act(() => say("In the dialog"));
    wait(100);
    expect(textIn(dialogs()[0])).toEqual(["In the dialog"]);
    expect(onPage()).toEqual([]);
    rerender(<App />);
    act(() => say("On the page"));
    wait(100);
    expect(regions(dialogs()[0])).toEqual([]);
    expect(onPage()).toEqual(["On the page"]);
  });

  it("follows nested dialogs, in and out", () => {
    const { rerender } = render(<App outer />);
    rerender(<App outer inner />);
    act(() => say("Nested"));
    wait(100);
    expect(textIn(dialogs()[1])).toEqual(["Nested"]);
    rerender(<App outer />);
    act(() => say("Back"));
    wait(100);
    expect(regions(dialogs()[1])).toEqual([]);
    expect(textIn(dialogs()[0])).toEqual(["Back"]);
  });

  it("a line said in the outer dialog is not there again when an inner one has opened and closed", () => {
    const { rerender } = render(<App outer />);
    act(() => say("Once"));
    wait(100);
    rerender(<App outer inner />);
    rerender(<App outer />);
    expect(textIn(dialogs()[0])).toEqual([]);
  });

  it("its regions stay exposed under a React Aria overlay", () => {
    render(<App />);
    expect(regions().every((el) => el.getAttribute("data-react-aria-top-layer") === "true")).toBe(true);
  });

  it("a line announced as the dialog closes is said on the page", () => {
    const { rerender } = render(<App outer />);
    act(() => say("Saved"));
    rerender(<App />);
    wait(100);
    expect(onPage()).toEqual(["Saved"]);
  });

  it("waits 100ms from the moment a dialog opens", () => {
    const { rerender } = render(<App />);
    act(() => say("Opened"));
    wait(60);
    rerender(<App outer />);
    wait(60);
    expect(textIn(dialogs()[0])).toEqual([]);
    wait(40);
    expect(textIn(dialogs()[0])).toEqual(["Opened"]);
  });

  it("finds its way back when the dialog is removed while open", () => {
    const Removed = ({ shown }: { shown: boolean }) => (
      <PsiProvider>
        <Grab />
        {shown && <Dialog open onClose={() => {}} title="T">Body</Dialog>}
      </PsiProvider>
    );
    const { rerender } = render(<Removed shown />);
    rerender(<Removed shown={false} />);
    act(() => say("Gone"));
    wait(100);
    expect(onPage()).toEqual(["Gone"]);
  });

  it("a provider inside the dialog speaks from where it is", () => {
    render(
      <Dialog open onClose={() => {}} title="T">
        <div data-testid="inside"><PsiProvider><Grab /></PsiProvider></div>
      </Dialog>,
    );
    act(() => say("Here"));
    wait(100);
    expect(textIn(screen.getByTestId("inside"))).toEqual(["Here"]);
    expect(textIn(document)).toEqual(["Here"]);
  });
});

describe("announce and onAnnounce (D180)", () => {
  it("onAnnounce gets each line at once, with its politeness", () => {
    const onAnnounce = vi.fn();
    render(<PsiProvider onAnnounce={onAnnounce}><Grab /></PsiProvider>);
    act(() => say("Saved"));
    act(() => say("Lost", { politeness: "assertive" }));
    expect(onAnnounce.mock.calls).toEqual([
      ["Saved", { politeness: "polite" }],
      ["Lost", { politeness: "assertive" }],
    ]);
    wait(100);
    expect(onPage()).toEqual(["Saved"]);
  });

  it("announce={false} renders no live region, on the page or in a dialog, and still hands lines over", () => {
    const onAnnounce = vi.fn();
    render(
      <PsiProvider announce={false} onAnnounce={onAnnounce}>
        <Grab />
        <Dialog open onClose={() => {}} title="T">Body</Dialog>
      </PsiProvider>,
    );
    act(() => say("Saved"));
    wait(100);
    expect(document.querySelectorAll("[aria-live]")).toHaveLength(0);
    expect(onAnnounce).toHaveBeenCalledExactlyOnceWith("Saved", { politeness: "polite" });
  });

  it("a nested provider adds no regions and can answer for its own part", () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const { rerender } = render(<PsiProvider onAnnounce={outer}><PsiProvider><Grab /></PsiProvider></PsiProvider>);
    act(() => say("One"));
    wait(100);
    expect(onPage()).toEqual(["One"]);
    expect(regions()).toHaveLength(2);
    expect(outer).toHaveBeenCalledTimes(1);
    rerender(<PsiProvider onAnnounce={outer}><PsiProvider announce={false} onAnnounce={inner}><Grab /></PsiProvider></PsiProvider>);
    act(() => say("Two"));
    wait(100);
    expect(onPage()).not.toContain("Two");
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).toHaveBeenCalledTimes(1);
  });
});

describe("useAnnouncer (D180)", () => {
  it("speaks through the toasts' region when there is no PsiProvider", () => {
    render(<ToastProvider><Grab /></ToastProvider>);
    act(() => void say("Copied"));
    expect(document.querySelector("[data-psi-announcement]")).toHaveTextContent("Copied");
  });

  it("throws with neither provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Grab />)).toThrow(/Psi useAnnouncer: no PsiProvider/);
  });

  it("warns when PsiProvider is inside ToastProvider", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<ToastProvider><PsiProvider>Page</PsiProvider></ToastProvider>);
    expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("outside ToastProvider"));
  });
});
