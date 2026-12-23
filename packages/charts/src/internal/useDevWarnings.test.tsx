import { StrictMode } from "react";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDevWarnings } from "./useDevWarnings";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function Warns({ of }: { of: string[] }) {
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
  it("says nothing in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Warns of={["a"]} />);
    expect(warn).not.toHaveBeenCalled();
  });
});
