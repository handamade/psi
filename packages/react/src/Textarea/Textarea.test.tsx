import { useState } from "react";
import type React from "react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Textarea } from "./Textarea.js";
import { Field } from "../Field/Field.js";

const box = () => screen.getByRole("textbox", { name: "Description" });

describe("Textarea (D104)", () => {
  it("renders a native textarea with 3 rows by default", () => {
    render(<Textarea aria-label="Description" />);
    expect(box().tagName).toBe("TEXTAREA");
    expect(box()).toHaveAttribute("rows", "3");
  });

  it("takes its wiring from a Field: id, describedby, invalid, required", () => {
    render(
      <Field label="Description" error="Say what happened." required>
        <Textarea aria-describedby="extra" />
      </Field>,
    );
    const label = screen.getByText("Description").closest("label")!;
    expect(box().id).toBe(label.htmlFor);
    expect(box()).toHaveAttribute("aria-invalid", "true");
    expect(box()).toBeRequired();
    const describedBy = box().getAttribute("aria-describedby")!.split(" ");
    expect(describedBy).toContain("extra");
    expect(describedBy.some((id) => document.getElementById(id)?.textContent === "Say what happened.")).toBe(true);
  });

  it("shows a counter with maxLength that follows typing, uncontrolled", async () => {
    render(<Textarea aria-label="Description" maxLength={10} />);
    expect(screen.getByText("0 / 10")).toBeInTheDocument();
    await userEvent.type(box(), "abc");
    expect(screen.getByText("3 / 10")).toBeInTheDocument();
  });

  it("follows the value when controlled", async () => {
    function Controlled() {
      const [v, setV] = useState("hi");
      return <Textarea aria-label="Description" maxLength={10} value={v} onChange={(e) => setV(e.target.value)} />;
    }
    render(<Controlled />);
    expect(screen.getByText("2 / 10")).toBeInTheDocument();
    await userEvent.type(box(), "!");
    expect(screen.getByText("3 / 10")).toBeInTheDocument();
  });

  it("the counter is not a live region and describes the textarea", () => {
    render(<Textarea aria-label="Description" maxLength={10} />);
    const counter = screen.getByText("0 / 10").closest("[data-psi-textarea-counter]") as HTMLElement;
    expect(counter).not.toBeNull();
    expect(counter).not.toHaveAttribute("aria-live");
    expect(counter.closest("[aria-live]")).toBeNull();
    expect(box().getAttribute("aria-describedby")!.split(" ")).toContain(counter.id);
    expect(box()).toHaveAccessibleDescription("0 / 10 characters");
  });

  it("has no counter without maxLength, or with showCounter={false}", () => {
    const { rerender } = render(<Textarea aria-label="Description" />);
    expect(document.querySelector("[data-psi-textarea-counter]")).toBeNull();
    rerender(<Textarea aria-label="Description" maxLength={10} showCounter={false} />);
    expect(document.querySelector("[data-psi-textarea-counter]")).toBeNull();
  });

  it("passes minLength and maxLength through as native attributes", () => {
    render(<Textarea aria-label="Description" minLength={5} maxLength={280} />);
    expect(box()).toHaveAttribute("minlength", "5");
    expect(box()).toHaveAttribute("maxlength", "280");
  });
});

describe("counterLabel (D175)", () => {
  const de = (length: number, max: number) => `${length} von ${max} Zeichen`;

  it("is what a screen reader reads for the counter, in the caller's language", () => {
    render(<Textarea aria-label="Description" maxLength={10} defaultValue="abc" counterLabel={de} />);
    expect(box()).toHaveAccessibleDescription("3 von 10 Zeichen");
    expect(screen.getByText("3 / 10")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("the counter and a form reset (D175)", () => {
  const form = (children: React.ReactNode) => (
    <form data-testid="form">
      {children}
      <button type="reset">Reset</button>
    </form>
  );

  it("counts the text the form went back to", async () => {
    render(form(<Textarea aria-label="Description" maxLength={10} defaultValue="hi" />));
    await userEvent.type(box(), "abc");
    expect(screen.getByText("5 / 10")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(box()).toHaveValue("hi");
    expect(await screen.findByText("2 / 10")).toBeInTheDocument();
  });

  it("keeps the count when the reset is prevented", async () => {
    render(form(<Textarea aria-label="Description" maxLength={10} />));
    screen.getByTestId("form").addEventListener("reset", (e) => e.preventDefault());
    await userEvent.type(box(), "abc");
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    await act(() => new Promise((r) => setTimeout(r, 10)));
    expect(screen.getByText("3 / 10")).toBeInTheDocument();
  });
});

describe("softLimit (D175)", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const region = () => document.querySelector("[data-psi-textarea-status]") as HTMLElement;
  const counter = () => document.querySelector("[data-psi-textarea-counter]") as HTMLElement;
  const write = (length: number) => fireEvent.change(box(), { target: { value: "x".repeat(length) } });
  const pause = () => act(() => void vi.advanceTimersByTime(1000));

  it("lets the text run over: no native maxlength, and the counter says by how much", () => {
    render(<Textarea aria-label="Description" maxLength={10} softLimit />);
    expect(box()).not.toHaveAttribute("maxlength");
    write(13);
    expect(screen.getByText("13 / 10")).toBeInTheDocument();
    expect(box()).toHaveAccessibleDescription("3 characters over the limit of 10");
    expect(counter()).toHaveAttribute("data-over");
    write(10);
    expect(counter()).not.toHaveAttribute("data-over");
  });

  it("says one character in the singular", () => {
    render(<Textarea aria-label="Description" maxLength={10} softLimit defaultValue={"x".repeat(11)} />);
    expect(box()).toHaveAccessibleDescription("1 character over the limit of 10");
  });

  it("has a polite region from the start, silent until the text nears the limit", () => {
    render(<Textarea aria-label="Description" maxLength={10} softLimit />);
    expect(region()).toHaveAttribute("aria-live", "polite");
    expect(region()).toBeEmptyDOMElement();
    write(8);
    pause();
    expect(region()).toBeEmptyDOMElement();
    write(9);
    expect(region()).toBeEmptyDOMElement(); // not on the keystroke
    pause();
    expect(region()).toHaveTextContent("9 / 10 characters");
    write(12);
    pause();
    expect(region()).toHaveTextContent("2 characters over the limit of 10");
    write(3);
    pause();
    expect(region()).toBeEmptyDOMElement();
  });

  it("waits for a pause, so fast typing is spoken once", () => {
    render(<Textarea aria-label="Description" maxLength={10} softLimit />);
    write(9);
    act(() => void vi.advanceTimersByTime(600));
    write(10);
    act(() => void vi.advanceTimersByTime(600));
    expect(region()).toBeEmptyDOMElement();
    act(() => void vi.advanceTimersByTime(400));
    expect(region()).toHaveTextContent("10 / 10 characters");
  });

  it("says nothing about text that was there on load", () => {
    render(<Textarea aria-label="Description" maxLength={10} softLimit defaultValue={"x".repeat(12)} />);
    pause();
    expect(region()).toBeEmptyDOMElement();
  });

  it("is not an error by itself: the application decides", () => {
    render(<Textarea aria-label="Description" maxLength={10} softLimit defaultValue={"x".repeat(12)} />);
    expect(box()).not.toHaveAttribute("aria-invalid");
    expect((box() as HTMLTextAreaElement).checkValidity()).toBe(true);
  });

  it("announce={false} leaves no live region, and the counter still describes the field", () => {
    render(<Textarea aria-label="Description" maxLength={10} softLimit announce={false} />);
    write(12);
    pause();
    expect(document.querySelector("[aria-live]")).toBeNull();
    expect(box()).toHaveAccessibleDescription("2 characters over the limit of 10");
  });

  it("without softLimit, the native limit holds and nothing is announced", () => {
    render(<Textarea aria-label="Description" maxLength={10} />);
    expect(box()).toHaveAttribute("maxlength", "10");
    expect(document.querySelector("[aria-live]")).toBeNull();
  });
});
