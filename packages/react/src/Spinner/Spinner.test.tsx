import { act, render, screen } from "@testing-library/react";
import { createRef, StrictMode, useState } from "react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Spinner } from "./Spinner.js";

const root = () => document.querySelector("[data-psi-spinner]")!;
const live = () => Array.from(document.querySelectorAll("[aria-live='polite']"), (el) => el.textContent).join("");
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("Spinner (D184)", () => {
  it("shows its text beside a hidden loader", () => {
    render(<Spinner>Reading the card…</Spinner>);
    expect(screen.getByText("Reading the card…")).toBeInTheDocument();
    const loader = root().querySelector("svg")!;
    expect(loader).toHaveAttribute("aria-hidden", "true");
    expect(loader).toHaveAttribute("width", "16");
  });

  it.each([undefined, null, false, ""])("has a hidden text when its children are %o", (children) => {
    const { rerender } = render(<Spinner>{children}</Spinner>);
    expect(screen.getByText("In progress")).toHaveClass("psi-sr-only");
    rerender(<Spinner label="Reading the card…">{children}</Spinner>);
    expect(screen.getByText("Reading the card…")).toHaveClass("psi-sr-only");
  });

  it("has a hidden text when each of several children is empty", () => {
    render(<Spinner>{undefined}{false}{""}</Spinner>);
    expect(screen.getByText("In progress")).toHaveClass("psi-sr-only");
  });

  it("says a text that changes inside its children", async () => {
    let next = () => {};
    function Step() {
      const [step, setStep] = useState("Reading");
      next = () => setStep("Checking");
      return <>{step}</>;
    }
    render(<Spinner><Step /></Spinner>);
    wait(200);
    expect(live()).toBe("Reading");
    wait(2000);
    await act(async () => next());
    wait(200);
    expect(live()).toBe("Checking");
  });

  it("takes a size, a class, native attributes and a ref", () => {
    const ref = createRef<HTMLSpanElement>();
    render(<Spinner size={24} className="mine" id="s" ref={ref} />);
    expect(root().querySelector("svg")).toHaveAttribute("width", "24");
    expect(ref.current).toBe(root());
    expect(root()).toHaveClass("mine");
    expect(root()).toHaveAttribute("id", "s");
  });

  it("says its text once, a moment after it appears, and each new one", () => {
    const { rerender } = render(<Spinner>Reading the card…</Spinner>);
    expect(live()).toBe("");
    wait(100);
    expect(live()).toBe("Reading the card…");
    wait(1000);
    expect(live()).toBe("");
    rerender(<Spinner>Reading the card…</Spinner>);
    wait(100);
    expect(live()).toBe("");
    rerender(<Spinner>Checking <b>the card</b>…</Spinner>);
    wait(100);
    expect(live()).toBe("Checking the card…");
  });

  it("speaks once in StrictMode", () => {
    render(<StrictMode><Spinner label="Reading" /></StrictMode>);
    wait(100);
    expect(live()).toBe("Reading");
  });

  it("says nothing, and has no region, with announce={false}", () => {
    render(<Spinner announce={false}>Reading</Spinner>);
    wait(200);
    expect(document.querySelector("[aria-live]")).toBeNull();
  });

  describe("under a PsiProvider", () => {
    const at = (onAnnounce: () => void, children: ReactNode, speaks = true) => (
      <PsiProvider announce={speaks} onAnnounce={onAnnounce}>{children}</PsiProvider>
    );

    it("has no region of its own; the provider says the line", () => {
      const onAnnounce = vi.fn();
      render(at(onAnnounce, <Spinner>Reading</Spinner>));
      expect(root().querySelector("[aria-live]")).toBeNull();
      wait(200);
      expect(live()).toBe("Reading");
      expect(onAnnounce).toHaveBeenCalledExactlyOnceWith("Reading", { politeness: "polite" });
    });

    it("a task that ends at once is not said", () => {
      const { rerender } = render(at(() => {}, <Spinner>Reading</Spinner>));
      wait(50);
      rerender(at(() => {}, null));
      wait(200);
      expect(live()).toBe("");
    });

    it("only reports the line when the app does the speaking", () => {
      const onAnnounce = vi.fn();
      render(at(onAnnounce, <Spinner>Reading</Spinner>, false));
      wait(200);
      expect(document.querySelector("[aria-live]")).toBeNull();
      expect(onAnnounce).toHaveBeenCalledOnce();
    });
  });
});
