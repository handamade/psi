import { afterEach, describe, expect, it, vi } from "vitest";
import { checkStyles, resetStylesCheck } from "./stylesCheck";

afterEach(() => vi.restoreAllMocks());

describe("checkStyles", () => {
  it("warns once, naming the stylesheet, when the sentinel is missing", () => {
    resetStylesCheck();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const el = document.createElement("figure");
    checkStyles(el);
    checkStyles(el);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/@handamade\/psi-charts\/styles/);
  });
  it("is quiet when the stylesheet is there", () => {
    resetStylesCheck();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: () => " 1" } as unknown as CSSStyleDeclaration);
    checkStyles(document.createElement("figure"));
    expect(warn).not.toHaveBeenCalled();
  });
});
