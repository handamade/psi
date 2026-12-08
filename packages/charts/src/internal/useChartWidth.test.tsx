import { render, screen, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useChartWidth } from "./useChartWidth";

class FakeObserver {
  static instances: FakeObserver[] = [];
  observed: Element[] = [];
  disconnected = false;
  constructor(private cb: (entries: { contentRect: { width: number } }[]) => void) {
    FakeObserver.instances.push(this);
  }
  observe(el: Element) { this.observed.push(el); }
  disconnect() { this.disconnected = true; }
  fire(width: number) { this.cb([{ contentRect: { width } }]); }
}

function Harness({ show, fixed }: { show: boolean; fixed?: number }) {
  const [ref, width] = useChartWidth(fixed);
  return (
    <div>
      <output data-testid="w">{width}</output>
      {show ? <div ref={ref} data-testid="plot" /> : null}
    </div>
  );
}

beforeEach(() => {
  FakeObserver.instances = [];
  vi.stubGlobal("ResizeObserver", FakeObserver);
});
afterEach(() => vi.unstubAllGlobals());

describe("useChartWidth", () => {
  it("measures a plot that mounts after the first render", () => {
    const { rerender } = render(<Harness show={false} />);
    expect(FakeObserver.instances).toHaveLength(0);
    rerender(<Harness show />);
    expect(FakeObserver.instances).toHaveLength(1);
    expect(FakeObserver.instances[0]!.observed[0]).toBe(screen.getByTestId("plot"));
    act(() => FakeObserver.instances[0]!.fire(480));
    expect(screen.getByTestId("w")).toHaveTextContent("480");
  });
  it("reads 0 until measured", () => {
    render(<Harness show />);
    expect(screen.getByTestId("w")).toHaveTextContent("0");
  });
  it("disconnects when the plot unmounts", () => {
    const { rerender } = render(<Harness show />);
    const observer = FakeObserver.instances[0]!;
    rerender(<Harness show={false} />);
    expect(observer.disconnected).toBe(true);
  });
  it("returns a fixed width without observing", () => {
    render(<Harness show fixed={320} />);
    expect(screen.getByTestId("w")).toHaveTextContent("320");
    expect(FakeObserver.instances).toHaveLength(0);
  });
});
