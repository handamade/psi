import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, within } from "@testing-library/react";
import { useRef } from "react";
import type { CSSProperties } from "react";
import { usePopupPlacement } from "./usePopupPlacement.js";
import type { PopupPlacement, PopupSide } from "./usePopupPlacement.js";

function Harness({
  matchWidth,
  placement = "bottom-start",
  css,
}: {
  matchWidth?: boolean;
  placement?: PopupPlacement | PopupSide;
  css?: CSSProperties;
}) {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  usePopupPlacement({ popoverRef, anchorRef, open: true, placement, anchorName: "--a", matchWidth });
  return (
    <>
      <div ref={anchorRef} data-testid="anchor" />
      <div ref={popoverRef} data-testid="popup" style={css} />
    </>
  );
}

/** CSS.supports with only the named features missing. */
function supportsAllBut(...missing: string[]) {
  CSS.supports = vi.fn((prop: string) => !missing.includes(prop)) as unknown as typeof CSS.supports;
}

const anchorRect = (top: number, height = 32, left = 100, width = 240) =>
  ({
    x: left, y: top, top, left, bottom: top + height, right: left + width,
    width, height, toJSON: () => ({}),
  }) as DOMRect;

describe("usePopupPlacement", () => {
  const originalSupports = CSS.supports;

  afterEach(() => {
    CSS.supports = originalSupports;
    vi.restoreAllMocks();
  });

  describe("a popup that reads the other way than the page (D218)", () => {
    const rects = () =>
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        return this.dataset.testid === "popup" ? anchorRect(0, 60, 0, 300) : anchorRect(100, 30, 400, 100);
      });
    const inPart = (dir: "ltr" | "rtl", placement: PopupPlacement | PopupSide) =>
      within(render(<div style={{ direction: dir }}><Harness placement={placement} /></div>).container).getByTestId("popup").style;

    it("is placed by the script in Firefox, which mirrors such a popup", () => {
      supportsAllBut();
      rects();
      const setProperty = vi.spyOn(CSSStyleDeclaration.prototype, "setProperty");
      const style = inPart("rtl", "bottom-start");
      expect([style.left, style.top]).toEqual(["200px", "130px"]);
      expect(setProperty).toHaveBeenCalledWith("position-area", "none");
      expect(setProperty).toHaveBeenCalledWith("position-try-fallbacks", "none");
    });

    it("so is one at a side", () => {
      supportsAllBut();
      rects();
      expect(inPart("rtl", "start").left).toBe("500px");
    });

    it("is left to CSS in Firefox when both read the same way, and in other browsers", () => {
      supportsAllBut();
      rects();
      expect(inPart("ltr", "bottom-start").left).toBe("");
      supportsAllBut("-moz-appearance");
      expect(inPart("rtl", "bottom-start").left).toBe("");
    });

    it("gives the caller's own inline styles back when it closes", () => {
      supportsAllBut();
      rects();
      const Own = ({ open }: { open: boolean }) => {
        const anchorRef = useRef<HTMLButtonElement>(null);
        const popoverRef = useRef<HTMLDivElement>(null);
        usePopupPlacement({ popoverRef, anchorRef, open, placement: "bottom-start", anchorName: "--own" });
        return (
          <div style={{ direction: "rtl" }}>
            <button ref={anchorRef} />
            <div ref={popoverRef} data-testid="popup" style={{ marginTop: 12, maxBlockSize: 300 }} />
          </div>
        );
      };
      const { getByTestId, rerender } = render(<Own open />);
      const { style } = getByTestId("popup");
      expect(style.position).toBe("fixed");
      rerender(<Own open={false} />);
      expect([style.position, style.left, style.marginTop, style.maxBlockSize]).toEqual(["", "", "12px", "300px"]);
    });
  });

  describe("matchWidth", () => {
    it("binds anchor-size(width) where anchor-size() is supported", () => {
      supportsAllBut();
      const setProperty = vi.spyOn(CSSStyleDeclaration.prototype, "setProperty");
      render(<Harness matchWidth />);
      expect(setProperty).toHaveBeenCalledWith("min-inline-size", "anchor-size(width)");
    });

    it("sets the anchor's measured width where anchor-size() is missing", () => {
      supportsAllBut("min-inline-size");
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(anchorRect(50));
      const { getByTestId } = render(<Harness matchWidth />);
      expect(getByTestId("popup").style.minInlineSize).toBe("240px");
    });

    it("leaves the width alone without matchWidth", () => {
      supportsAllBut("min-inline-size");
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(anchorRect(50));
      const { getByTestId } = render(<Harness />);
      expect(getByTestId("popup").style.minInlineSize).toBe("");
    });
  });

  describe("a corner below the anchor floor (D198, D211)", () => {
    const rects = (anchor: DOMRect, height: number) =>
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        return this.dataset.testid === "popup" ? anchorRect(0, height, 0, 300) : anchor;
      });

    it("flips and slides into the window, 1024 by 768", () => {
      supportsAllBut("anchor-name");
      rects(anchorRect(700, 32, 900, 100), 200);
      const { style } = render(<Harness />).getByTestId("popup");
      expect([style.left, style.top, style.right, style.bottom]).toEqual(["700px", "500px", "auto", "auto"]);
      expect(style.maxBlockSize).toBe("");
    });

    it("caps on the larger side", () => {
      supportsAllBut("anchor-name");
      rects(anchorRect(500), 900);
      const { style } = render(<Harness />).getByTestId("popup");
      expect([style.top, style.maxBlockSize]).toEqual(["0px", "500px"]);
    });

    it("takes its margins from the cap, and its padding only when its height leaves it out", () => {
      supportsAllBut("anchor-name");
      rects(anchorRect(500), 900);
      const css = { margin: "4px 0", padding: "8px" };
      const cap = (boxSizing: "border-box" | "content-box") => {
        const { getByTestId, unmount } = render(<Harness css={{ ...css, boxSizing }} />);
        const { maxBlockSize } = getByTestId("popup").style;
        unmount();
        return maxBlockSize;
      };
      expect(cap("border-box")).toBe("492px");
      expect(cap("content-box")).toBe("476px");
    });

    it("sets the width of its anchor before it measures itself", () => {
      supportsAllBut("anchor-name", "min-inline-size");
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        const wide = this.style.minInlineSize === "240px";
        return this.dataset.testid === "popup" ? anchorRect(0, 200, 0, wide ? 240 : 40) : anchorRect(100, 32, 900, 240);
      });
      const { style } = render(<Harness matchWidth />).getByTestId("popup");
      // 40px would fit to the right of 900; 240px does not.
      expect([style.minInlineSize, style.left]).toEqual(["240px", "784px"]);
    });

    it("is not placed again by its own scrolling, and keeps that scroll", () => {
      supportsAllBut("anchor-name");
      const spy = rects(anchorRect(100), 200);
      const popup = render(<Harness />).getByTestId("popup");
      popup.scrollTop = 40;
      const calls = spy.mock.calls.length;
      fireEvent.scroll(popup);
      expect(spy.mock.calls.length).toBe(calls);
      fireEvent.scroll(window);
      expect(spy.mock.calls.length).toBeGreaterThan(calls);
      expect(popup.scrollTop).toBe(40);
    });

    it("is inert above the floor", () => {
      supportsAllBut();
      const { style } = render(<Harness />).getByTestId("popup");
      expect(style.left).toBe("");
    });
  });

  describe("a side below the anchor floor (D186)", () => {
    /** Each element's own rect: the popup is 100 by 32, the anchor is given. */
    const rects = (anchor: DOMRect) =>
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        return this.dataset.testid === "popup" ? anchorRect(0, 32, 0, 100) : anchor;
      });
    const place = (placement: PopupSide, anchor: DOMRect, dir?: "rtl") => {
      supportsAllBut("anchor-name");
      rects(anchor);
      const { getByTestId, unmount } = render(<div style={{ direction: dir ?? "ltr" }}><Harness placement={placement} /></div>);
      const { position, left, top, right, bottom } = getByTestId("popup").style;
      unmount();
      return { position, left, top, right, bottom };
    };

    it("centres the popup over its anchor", () => {
      expect(place("top", anchorRect(200, 24, 300, 60))).toEqual({
        position: "fixed", left: "280px", top: "168px", right: "", bottom: "",
      });
    });

    it("flips when there is no room", () => {
      expect(place("top", anchorRect(8, 24, 300, 60)).top).toBe("32px");
    });

    it("start and end follow the anchor's direction; left does not", () => {
      const anchor = anchorRect(200, 24, 300, 60);
      expect(place("start", anchor).left).toBe("200px");
      expect(place("end", anchor).left).toBe("360px");
      expect(place("start", anchor, "rtl").left).toBe("360px");
      expect(place("end", anchor, "rtl").left).toBe("200px");
      expect(place("left", anchor, "rtl").left).toBe("200px");
    });

    it("caps a popup taller than the room on both sides", () => {
      supportsAllBut("anchor-name");
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        return this.dataset.testid === "popup" ? anchorRect(0, 700, 0, 100) : anchorRect(300, 24, 300, 60);
      });
      const { getByTestId } = render(<Harness placement="top" />);
      expect(getByTestId("popup").style.maxBlockSize).toBe("444px");
      expect(getByTestId("popup").style.top).toBe("324px");
    });

    it("is placed again when the page scrolls, and not when the popup itself does", () => {
      supportsAllBut("anchor-name");
      rects(anchorRect(200, 24, 300, 60));
      const { getByTestId } = render(<Harness placement="top" />);
      const popup = getByTestId("popup");
      vi.restoreAllMocks();
      supportsAllBut("anchor-name");
      rects(anchorRect(150, 24, 300, 60));
      fireEvent.scroll(popup);
      expect(popup.style.top).toBe("168px");
      fireEvent.scroll(document);
      expect(popup.style.top).toBe("118px");
    });

    it("is inert above the floor", () => {
      supportsAllBut();
      rects(anchorRect(200, 24, 300, 60));
      const { getByTestId } = render(<Harness placement="top" />);
      expect(getByTestId("popup").style.top).toBe("");
    });
  });
});
