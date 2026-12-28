import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "../Button/Button.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Price } from "./Price.js";

const drawn = (el: Element) => el.querySelector('[aria-hidden="true"]')!.textContent;
const said = (el: Element) => el.querySelector(".psi-sr-only")!.textContent;
const at = (ui: React.ReactElement, locale = "en-GB") => {
  const { container } = render(<PsiProvider formats={{ locale }}>{ui}</PsiProvider>);
  return container.querySelector("[data-psi-price]")!;
};

afterEach(() => vi.restoreAllMocks());

describe("Price (D223)", () => {
  it("draws the pieces and says one plain number", () => {
    const el = at(<Price value="1.08512" decimals={5} />);
    expect(drawn(el)).toBe("1.08512");
    expect(said(el)).toBe("1.08512");
    expect(el.querySelector("[role], [aria-live]")).toBeNull();
    expect(el).not.toHaveAttribute("aria-live");
  });

  it("puts the last digit in a raised part, and has none with an even number of decimals", () => {
    expect(at(<Price value="154.327" decimals={3} />).querySelector('[class*="raised"]')!.textContent).toBe("7");
    expect(at(<Price value="154.32" decimals={2} />).querySelector('[class*="raised"]')).toBeNull();
  });

  it("follows the provider's locale", () => {
    const el = at(<Price value="1234.5" decimals={3} />, "de-DE");
    expect(drawn(el)).toBe("1.234,500");
    expect(said(el)).toBe("1.234,500");
  });

  it("says the move, and draws a triangle for it", () => {
    const up = at(<Price value="1.08512" decimals={5} move="up" />);
    expect(said(up)).toBe("1.08512, up");
    expect(up.querySelectorAll("svg path")).toHaveLength(1);
    expect(up.className).toMatch(/up/);
    expect(said(at(<Price value="1.08512" decimals={5} move="down" />))).toBe("1.08512, down");
  });

  it("keeps the triangle's room with null, and has none without the prop", () => {
    const still = at(<Price value="1.08512" decimals={5} move={null} />);
    expect(still.querySelector("svg")).not.toBeNull();
    expect(still.querySelector("svg path")).toBeNull();
    expect(said(still)).toBe("1.08512");
    expect(at(<Price value="1.08512" decimals={5} />).querySelector("svg")).toBeNull();
  });

  it("says a price is out of date, and drops the move's colour", () => {
    const el = at(<Price value="1.08512" decimals={5} move="up" stale />);
    expect(said(el)).toBe("1.08512, up, out of date");
    expect(el.className).toMatch(/stale/);
    expect(el.className).not.toMatch(/up/);
  });

  it.each([null, undefined, ""])("shows a dash for %j and says there is no price", (value) => {
    const el = at(<Price value={value} decimals={5} move="up" stale />);
    expect(drawn(el)).toBe("\u2014");
    expect(said(el)).toBe("No price");
    expect(el.querySelector("svg path")).toBeNull();
    expect(el.className).not.toMatch(/stale|up/);
  });

  it("shows what is no number as formatValue does", () => {
    const el = at(<Price value="n/a" decimals={5} />);
    expect(drawn(el)).toBe("\u2013");
    expect(said(el)).toBe("No price");
  });

  it("shows more decimals than it was told, and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(said(at(<Price value="1.085129" decimals={5} />))).toBe("1.085129");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/^Price: 1\.085129 has more decimals/);
    at(<Price value="1.0851200" decimals={5} />);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("warns once, not on every update of a feed", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<Price value="1.085129" decimals={5} />);
    rerender(<Price value="1.085131" decimals={5} />);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("takes its words from PsiProvider", () => {
    const words = { Price: { upLabel: "steigt", staleLabel: "veraltet", missingLabel: "Kein Kurs" } };
    const { container } = render(
      <PsiProvider words={words} formats={{ locale: "de-DE" }}>
        <Price value="1.08512" decimals={5} move="up" stale />
        <Price value={null} decimals={5} />
      </PsiProvider>,
    );
    expect([...container.querySelectorAll("[data-psi-price] .psi-sr-only")].map((n) => n.textContent)).toEqual(["1,08512, steigt, veraltet", "Kein Kurs"]);
  });

  it("names a button with the number once, and describes one by its id", () => {
    render(
      <PsiProvider formats={{ locale: "en-GB" }}>
        <Button variant="sell" caption="Sell EUR"><Price value="1.08512" decimals={5} move="down" /></Button>
        <Button variant="buy" caption="Buy EUR" aria-label="Buy EUR" aria-describedby="ask">
          <Price id="ask" value="1.08523" decimals={5} />
        </Button>
      </PsiProvider>,
    );
    expect(screen.getByRole("button", { name: "Sell EUR 1.08512, down" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Buy EUR" })).toHaveAccessibleDescription("1.08523");
  });

  it("gives the pips a colour of their own, but not under `pipColor=\"price\"`, stale or missing (D239)", () => {
    const pips = (node: React.ReactElement) => at(node).querySelector(".pips");
    expect(pips(<Price value="1.08512" decimals={5} />)).toHaveTextContent("51");
    expect(pips(<Price value="1.08512" decimals={5} />)).not.toHaveClass("text");
    expect(pips(<Price value="1.08512" decimals={5} pipColor="text" move="up" />)).toHaveClass("text");
    expect(pips(<Price value="1.08512" decimals={5} pipColor="price" />)).toBeNull();
    expect(pips(<Price value="1.08512" decimals={5} stale />)).toBeNull();
    expect(pips(<Price value={null} decimals={5} />)).toBeNull();
  });

  it("passes ref, className and the rest to the span", () => {
    const ref = createRef<HTMLSpanElement>();
    const el = at(<Price ref={ref} value="1" decimals={2} className="mine" title="Bid" />);
    expect(ref.current).toBe(el);
    expect(el).toHaveClass("mine");
    expect(el).toHaveAttribute("title", "Bid");
  });
});
