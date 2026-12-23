import { createRef } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Meter } from "./Meter.js";

const root = (c: HTMLElement) => c.firstElementChild as HTMLElement;
const ratio = (c: HTMLElement) =>
  (c.querySelector("[aria-hidden='true']") as HTMLElement).style.getPropertyValue("--psi-meter-ratio");

afterEach(() => vi.restoreAllMocks());

describe("Meter (D165): levels", () => {
  it.each([
    [449, "ok"],
    [450, "near"],
    [500, "near"],
    [501, "over"],
  ])("a limit: %i of 500 is %s", (value, level) => {
    const { container } = render(<Meter label="Groceries" value={value} max={500} />);
    expect(root(container)).toHaveAttribute("data-level", level);
  });

  it.each([
    [1999, "filling"],
    [2000, "reached"],
    [2500, "reached"],
  ])("a goal: %i of 2000 is %s", (value, level) => {
    const { container } = render(<Meter kind="goal" label="Holiday fund" value={value} max={2000} />);
    expect(root(container)).toHaveAttribute("data-level", level);
  });

  it("takes a custom warnAt", () => {
    const { container, rerender } = render(<Meter label="Fuel" value={374} max={500} warnAt={0.75} />);
    expect(root(container)).toHaveAttribute("data-level", "ok");
    rerender(<Meter label="Fuel" value={375} max={500} warnAt={0.75} />);
    expect(root(container)).toHaveAttribute("data-level", "near");
  });

  it("a negative value is ok, or filling for a goal, with an empty bar", () => {
    const { container, rerender } = render(<Meter label="Groceries" value={-20} max={500} />);
    expect(root(container)).toHaveAttribute("data-level", "ok");
    expect(ratio(container)).toBe("0");
    rerender(<Meter kind="goal" label="Fund" value={-20} max={500} />);
    expect(root(container)).toHaveAttribute("data-level", "filling");
  });
});

describe("Meter (D165): the bar", () => {
  it("fills value / max of the track, capped at 1", () => {
    const { container, rerender } = render(<Meter label="Groceries" value={340} max={500} />);
    expect(ratio(container)).toBe("0.68");
    rerender(<Meter label="Groceries" value={540} max={500} />);
    expect(ratio(container)).toBe("1");
  });
});

describe("Meter (D165): accessibility", () => {
  it("is a meter named by its label, with the range and the text", () => {
    render(<Meter label="Groceries" value={340} max={500} valueText="€340 of €500" />);
    const meter = screen.getByRole("meter", { name: "Groceries" });
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "500");
    expect(meter).toHaveAttribute("aria-valuenow", "340");
    expect(meter).toHaveAttribute("aria-valuetext", "€340 of €500");
  });

  it("clamps aria-valuenow to the range, and keeps the text true", () => {
    const { rerender } = render(<Meter label="Groceries" value={540} max={500} valueText="€540 of €500" />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "500");
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "€540 of €500");
    rerender(<Meter label="Groceries" value={-20} max={500} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "0");
  });

  it("defaults valueText to `value of max`, shown and spoken", () => {
    render(<Meter label="Seats" value={3} max={8} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "3 of 8");
    expect(screen.getByText("3 of 8")).toBeInTheDocument();
  });

  it("hides the track from assistive tech", () => {
    const { container } = render(<Meter label="Seats" value={3} max={8} />);
    expect(container.querySelectorAll("[aria-hidden='true']")).toHaveLength(1);
  });

  it("forwards ref and className to the root", () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<Meter ref={ref} className="mine" label="Seats" value={3} max={8} />);
    expect(ref.current).toBe(root(container));
    expect(root(container)).toHaveClass("mine");
  });
});

describe("Meter (D165): invalid input", () => {
  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])("max of %s warns, and renders no meter and an empty bar", (max) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(<Meter label="Seats" value={3} max={max} valueText="3 seats" />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi Meter: max"));
    expect(screen.queryByRole("meter")).toBeNull();
    expect(ratio(container)).toBe("0");
    expect(screen.getByText("Seats")).toBeInTheDocument();
    expect(screen.getByText("3 seats")).toBeInTheDocument();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "value of %s warns, and renders no meter and an empty bar",
    (value) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { container } = render(<Meter label="Seats" value={value} max={500} valueText="some seats" />);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi Meter: value"));
      expect(screen.queryByRole("meter")).toBeNull();
      expect(container.querySelector("[aria-valuenow]")).toBeNull();
      expect(ratio(container)).toBe("0");
      expect(screen.getByText("Seats")).toBeInTheDocument();
      expect(screen.getByText("some seats")).toBeInTheDocument();
    },
  );

  it.each([0, 1.2])("warnAt of %s warns and falls back to 0.9", (warnAt) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(<Meter label="Groceries" value={450} max={500} warnAt={warnAt} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Psi Meter: warnAt"));
    expect(root(container)).toHaveAttribute("data-level", "near");
  });

  it("warnAt is no business of a goal's: nothing warns (D187)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Meter label="Savings" kind="goal" value={450} max={500} warnAt={0} />);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("the default text and the provider's never say NaN or Infinity; the app's own is left alone (D187)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container, rerender } = render(<Meter label="A" value={Number.NaN} max={500} />);
    expect(container).toHaveTextContent("– of 500");
    rerender(<Meter label="A" value={-Infinity} max={Infinity} />);
    expect(container).toHaveTextContent("– of –");
    rerender(
      <PsiProvider words={{ Meter: { valueText: (value, max) => `${new Intl.NumberFormat("de").format(value)} von ${max}` } }}>
        <Meter label="A" value={Infinity} max={500} />
      </PsiProvider>,
    );
    expect(container).toHaveTextContent("– von 500");
    rerender(
      <PsiProvider formats={{ locale: "ru" }} words={{ Meter: { valueText: (value, max) => `${new Intl.NumberFormat("ru").format(value)} из ${max}` } }}>
        <Meter label="A" value={Number.NaN} max={500} />
      </PsiProvider>,
    );
    expect(container).toHaveTextContent("– из 500");
    rerender(<Meter label="A" value={Number.NaN} max={500} valueText="NaN bread" />);
    expect(container).toHaveTextContent("NaN bread");
    warn.mockRestore();
  });

  it("warnAt of exactly 1 is valid", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { container } = render(<Meter label="Groceries" value={499} max={500} warnAt={1} />);
    expect(warn).not.toHaveBeenCalled();
    expect(root(container)).toHaveAttribute("data-level", "ok");
  });
});
