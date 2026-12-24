import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Textarea } from "./Textarea.js";

const area = () => screen.getByRole<HTMLTextAreaElement>("textbox");
const height = () => area().style.getPropertyValue("--_psi-textarea-height");

describe("Textarea size (D199)", () => {
  it("has a class per size, and one of its own without", () => {
    const { rerender } = render(<Textarea aria-label="Notes" />);
    expect(area()).toHaveClass("sizeDefault");
    for (const size of [24, 32, 40, 48] as const) {
      rerender(<Textarea aria-label="Notes" size={size} />);
      expect(area()).toHaveClass(`size${size}`);
      expect(area()).not.toHaveAttribute("size");
    }
  });
});

describe("Textarea maxRows (D199)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("without it nothing is added", () => {
    render(<Textarea aria-label="Notes" />);
    expect(area()).not.toHaveClass("grow");
    expect(area()).not.toHaveAttribute("style");
  });

  it("hands its rows to the CSS, beside the caller's style", () => {
    const { rerender } = render(<Textarea aria-label="Notes" rows={2} maxRows={6} style={{ color: "red" }} />);
    expect(area()).toHaveClass("grow");
    expect(area().style.getPropertyValue("--_psi-textarea-rows")).toBe("2");
    expect(area().style.getPropertyValue("--_psi-textarea-max-rows")).toBe("6");
    expect(area().style.color).toBe("red");
    rerender(<Textarea aria-label="Notes" rows={2} maxRows={Infinity} />);
    expect(area().style.getPropertyValue("--_psi-textarea-max-rows")).toBe("");
  });

  it("where the browser grows it, sets no height", () => {
    vi.spyOn(CSS, "supports").mockReturnValue(true);
    render(<Textarea aria-label="Notes" maxRows={6} />);
    fireEvent.change(area(), { target: { value: "a\nb\nc\nd" } });
    expect(height()).toBe("");
  });

  describe("without field-sizing", () => {
    // jsdom has no layout: 20px a line.
    const measured: HTMLElement[] = [];
    const setup = () => {
      measured.length = 0;
      vi.spyOn(CSS, "supports").mockReturnValue(false);
      vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLTextAreaElement) {
        measured.push(this);
        return this.value.split("\n").length * 20;
      });
    };

    it("follows typing, a value from outside and a form reset", async () => {
      setup();
      const { rerender } = render(<form data-testid="form"><Textarea aria-label="Notes" maxRows={6} defaultValue={"a\nb"} /></form>);
      expect(height()).toBe("40px");
      fireEvent.change(area(), { target: { value: "a\nb\nc" } });
      expect(height()).toBe("60px");
      screen.getByTestId<HTMLFormElement>("form").reset();
      await act(() => new Promise((done) => setTimeout(done)));
      expect(height()).toBe("40px");
      rerender(<Textarea aria-label="Notes" maxRows={6} value={"a\nb\nc\nd"} onChange={() => {}} />);
      expect(height()).toBe("80px");
    });

    it("measures a copy that never submits, and leaves none behind", () => {
      setup();
      const { container } = render(<Textarea aria-label="Notes" name="notes" id="n" maxRows={6} defaultValue="a" />);
      expect(measured.length).toBeGreaterThan(0);
      for (const el of measured) {
        expect(el).not.toBe(area());
        expect(el).not.toHaveAttribute("name");
        expect(el).not.toHaveAttribute("id");
        expect(el.isConnected).toBe(false);
      }
      expect(container.querySelectorAll("textarea")).toHaveLength(1);
    });

    it("leaves a height the caller set, and stops when maxRows goes", () => {
      setup();
      const { rerender } = render(<Textarea aria-label="Notes" maxRows={6} defaultValue="a" style={{ height: 100 }} />);
      expect(area().style.height).toBe("100px");
      rerender(<Textarea aria-label="Notes" maxRows={6} defaultValue="a" />);
      expect(area().style.height).toBe("");
      expect(height()).toBe("20px");
      rerender(<Textarea aria-label="Notes" defaultValue="a" />);
      expect(height()).toBe("");
    });
  });
});
