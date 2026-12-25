import { afterEach, describe, expect, it, vi } from "vitest";
import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { ScrollRegion } from "./ScrollRegion.js";

afterEach(() => vi.restoreAllMocks());

describe("ScrollRegion (D176)", () => {
  it("is a named region and a tab stop", () => {
    render(<ScrollRegion aria-label="Refused rows">rows</ScrollRegion>);
    const region = screen.getByRole("region", { name: "Refused rows" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveAttribute("data-psi-scroll-region");
    expect(region).toHaveTextContent("rows");
  });

  it("takes its name from another element", () => {
    render(
      <>
        <h2 id="t">12 rows refused</h2>
        <ScrollRegion aria-labelledby="t">rows</ScrollRegion>
      </>,
    );
    expect(screen.getByRole("region", { name: "12 rows refused" })).toBeInTheDocument();
  });

  it("can be a group instead of a landmark", () => {
    render(<ScrollRegion role="group" aria-label="Refused rows">rows</ScrollRegion>);
    expect(screen.getByRole("group", { name: "Refused rows" })).toBeInTheDocument();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("leaves the height to the token unless maxBlockSize is set", () => {
    const { container, rerender } = render(<ScrollRegion aria-label="a">x</ScrollRegion>);
    const el = container.firstChild as HTMLElement;
    expect(el.style.maxBlockSize).toBe("");
    rerender(<ScrollRegion aria-label="a" maxBlockSize={200}>x</ScrollRegion>);
    expect(el.style.maxBlockSize).toBe("200px");
    rerender(<ScrollRegion aria-label="a" maxBlockSize="50vh" style={{ color: "red" }}>x</ScrollRegion>);
    expect(el.style.maxBlockSize).toBe("50vh");
    expect(el.style.color).toBe("red");
  });

  it("warns once when the name is empty, and never when there is one", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<ScrollRegion aria-label="Refused rows">x</ScrollRegion>);
    expect(warn).not.toHaveBeenCalled();
    const { rerender } = render(<ScrollRegion aria-label="">x</ScrollRegion>);
    rerender(<ScrollRegion aria-label="">y</ScrollRegion>);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/Psi ScrollRegion.*no name/);
  });

  it("forwards its ref, merges className and keeps its own attributes", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      // @ts-expect-error tabIndex is not a prop: the region is always a tab stop
      <ScrollRegion ref={ref} className="custom" id="r" aria-label="a" tabIndex={-1}>
        x
      </ScrollRegion>,
    );
    expect(ref.current).toHaveAttribute("id", "r");
    expect(ref.current).toHaveAttribute("tabindex", "0");
    expect(ref.current!.className.split(" ").length).toBeGreaterThan(1);
  });
});
