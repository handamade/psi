import { StrictMode } from "react";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDevWarnings, type DevWarning } from "./useDevWarnings";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function Warns({ of }: { of: DevWarning[] }) {
  useDevWarnings(of);
  return null;
}

describe("useDevWarnings", () => {
  it("logs each warning once, in StrictMode too, and a new one when it comes", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const app = (of: string[]) => <StrictMode><Warns of={of} /></StrictMode>;
    const { rerender } = render(app(["a"]));
    rerender(app(["a"]));
    rerender(app([]));
    rerender(app(["a", "b"]));
    expect(warn.mock.calls.flat()).toEqual(["a", "b"]);
  });
  it("logs one whose text follows the data once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<Warns of={[{ once: "time at", text: "row 3" }]} />);
    rerender(<Warns of={[{ once: "time at", text: "row 2" }]} />);
    expect(warn.mock.calls.flat()).toEqual(["row 3"]);
  });
  it("says nothing in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Warns of={["a"]} />);
    expect(warn).not.toHaveBeenCalled();
  });
});
