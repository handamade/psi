import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { usePopupPlacement } from "./usePopupPlacement.js";
import type { PopupPlacement, PopupSide } from "./usePopupPlacement.js";

function Harness({
  matchWidth,
  placement = "bottom-start",
  cap,
}: {
  matchWidth?: boolean;
  placement?: PopupPlacement | PopupSide;
  cap?: string;
}) {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  usePopupPlacement({ popoverRef, anchorRef, open: true, placement, anchorName: "--a", matchWidth });
  return (
    <>
      <div ref={anchorRef} data-testid="anchor" />
      <div ref={popoverRef} data-testid="popup" style={cap ? { maxHeight: cap } : undefined} />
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

  describe("the fallback's height cap (D131)", () => {
    it("caps the popup at the room below when that is less than its CSS cap", () => {
      supportsAllBut("anchor-name", "min-inline-size");
      // jsdom's window is 768 tall: an anchor ending at 568 leaves 200px.
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(anchorRect(536));
      const { getByTestId } = render(<Harness cap="320px" />);
      expect(getByTestId("popup").style.maxBlockSize).toBe("200px");
    });

    it("caps at the room above for a top placement", () => {
      supportsAllBut("anchor-name", "min-inline-size");
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(anchorRect(150));
      const { getByTestId } = render(<Harness cap="320px" placement="top-start" />);
      expect(getByTestId("popup").style.maxBlockSize).toBe("150px");
    });

    it("sets no cap when the room is more than the CSS cap", () => {
      supportsAllBut("anchor-name", "min-inline-size");
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(anchorRect(50));
      const { getByTestId } = render(<Harness cap="320px" />);
      expect(getByTestId("popup").style.maxBlockSize).toBe("");
    });

    it("sets no cap above the anchor floor", () => {
      supportsAllBut();
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(anchorRect(536));
      const { getByTestId } = render(<Harness cap="320px" />);
      expect(getByTestId("popup").style.maxBlockSize).toBe("");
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
