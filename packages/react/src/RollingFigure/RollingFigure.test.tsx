import { Activity, Suspense, createRef, use } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatValue } from "../format/formatValue.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { RollingFigure } from "./RollingFigure.js";

/** What turns, and where, is in apps/storybook/vr/rolling-figure.interaction.spec.ts:
 * jsdom lays nothing out and animates nothing. */

const eur = { kind: "money", currency: "EUR" } as const;
const GB = { locale: "en-GB" };
const inGB = (node: React.ReactNode) => <PsiProvider formats={GB}>{node}</PsiProvider>;
const figure = () => screen.getByTestId("f");

afterEach(() => vi.unstubAllGlobals());

describe("RollingFigure (D233)", () => {
  it("writes the number as useFormat does, in the app's language", () => {
    const { rerender } = render(inGB(<RollingFigure value={123450} format={eur} data-testid="f" />));
    expect(figure()).toHaveTextContent(/^€1,234.50$/);
    rerender(<PsiProvider formats={{ locale: "de" }}><RollingFigure value={123450} format={eur} data-testid="f" /></PsiProvider>);
    expect(figure().textContent).toBe(formatValue(123450, eur, "de"));
  });

  it("is a count without a format, and takes a number in a string", () => {
    render(inGB(<><RollingFigure value={18240} data-testid="f" /><RollingFigure value="12.5" format={{ kind: "percent" }} data-testid="p" /></>));
    expect(figure()).toHaveTextContent(/^18,240$/);
    expect(screen.getByTestId("p")).toHaveTextContent(/^12.5%$/);
  });

  it("says a missing number and one that cannot be read as useFormat does", () => {
    const { rerender } = render(<RollingFigure value={null} data-testid="f" />);
    expect(figure()).toHaveTextContent(/^—$/);
    rerender(<RollingFigure value="soon" data-testid="f" />);
    expect(figure()).toHaveTextContent(/^–$/);
  });

  it("is text and nothing else at rest: no role, no live region, nothing hidden", () => {
    render(<RollingFigure value={5} data-testid="f" />);
    expect(figure().closest("[role], [aria-live]")).toBeNull();
    expect(figure().querySelector("[role], [aria-live], [aria-hidden], [style]")).toBeNull();
  });

  it("has the final number in the server's HTML, and hydrates it as it is", async () => {
    const node = inGB(<RollingFigure value={123450} format={eur} />);
    const host = document.createElement("div");
    host.innerHTML = renderToString(node);
    expect(host.textContent).toBe("€1,234.50");
    const before = host.innerHTML;
    const failed = vi.fn();
    await act(async () => { hydrateRoot(host, node, { onRecoverableError: failed }); });
    expect(failed).not.toHaveBeenCalled();
    expect(host.innerHTML).toBe(before);
  });

  it("has the new number at once, and none of the old one, where nothing can move", () => {
    const { rerender } = render(<RollingFigure value={5} data-testid="f" />);
    rerender(<RollingFigure value={12} data-testid="f" />);
    expect(figure().textContent).toBe("12");
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
    rerender(<RollingFigure value={13} data-testid="f" />);
    expect(figure().textContent).toBe("13");
  });

  describe("where a page may move", () => {
    const moves = () => vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("no-preference") }));

    it("takes a new number where nothing is laid out, as in an app's own tests", () => {
      moves();
      const { rerender } = render(<RollingFigure value={5} data-testid="f" />);
      rerender(<RollingFigure value={12} data-testid="f" />);
      expect(figure().textContent).toBe("12");
    });

    it("takes a new number while an Activity hides it", () => {
      moves();
      const at = (value: number, mode: "visible" | "hidden") => <Activity mode={mode}><RollingFigure value={value} data-testid="f" /></Activity>;
      const { rerender } = render(at(5, "visible"));
      rerender(at(5, "hidden"));
      rerender(at(12, "hidden"));
      rerender(at(13, "visible"));
      expect(figure().textContent).toBe("13");
    });

    it("takes a new number while a Suspense hides it", async () => {
      moves();
      let done: (what: string) => void;
      const ready = Promise.resolve("a");
      const later = new Promise<string>((resolve) => { done = resolve; });
      const Loads = ({ what }: { what: Promise<string> }) => <span>{use(what)}</span>;
      const at = (value: number, what: Promise<string>) => (
        <Suspense fallback="Loading"><RollingFigure value={value} data-testid="f" /><Loads what={what} /></Suspense>
      );
      const { rerender } = await act(async () => render(at(5, ready)));
      await act(async () => rerender(at(12, later)));
      expect(screen.getByText("Loading")).toBeInTheDocument();
      await act(async () => done!("b"));
      expect(figure().textContent).toBe("12");
      expect(figure()).toBeVisible();
    });
  });

  it("passes ref, className, id and data attributes to the span", () => {
    const ref = createRef<HTMLSpanElement>();
    render(<RollingFigure value={5} ref={ref} className="own" id="total" data-testid="f" />);
    expect(figure()).toBe(ref.current);
    expect(figure().tagName).toBe("SPAN");
    expect(figure()).toHaveClass("own");
    expect(figure().id).toBe("total");
  });
});
