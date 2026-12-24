import { describe, it, expect, vi } from "vitest";
import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toast } from "./Toast.js";

describe("Toast", () => {
  it("renders its children as the message", () => {
    render(<Toast>Transaction voided</Toast>);
    expect(screen.getByText("Transaction voided")).toBeInTheDocument();
  });

  it("defaults to the neutral variant", () => {
    const { container } = render(<Toast>msg</Toast>);
    expect(container.firstChild).toHaveAttribute("data-variant", "neutral");
  });

  it.each(["neutral", "success", "warning", "danger"] as const)(
    "carries variant %s as a data attribute",
    (variant) => {
      const { container } = render(<Toast variant={variant}>msg</Toast>);
      expect(container.firstChild).toHaveAttribute("data-variant", variant);
    },
  );

  it("renders a dismiss button only when onDismiss is provided", () => {
    const { rerender } = render(<Toast>msg</Toast>);
    expect(screen.queryByRole("button", { name: "Dismiss notification" })).toBeNull();

    rerender(<Toast onDismiss={() => {}}>msg</Toast>);
    expect(screen.getByRole("button", { name: "Dismiss notification" })).toBeInTheDocument();
  });

  it("calls onDismiss exactly once per click", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<Toast onDismiss={onDismiss}>msg</Toast>);

    await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("does not remove itself when onDismiss fires — the owner disposes (D50/D53)", async () => {
    const user = userEvent.setup();
    render(<Toast onDismiss={() => {}}>still here</Toast>);

    await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.getByText("still here")).toBeInTheDocument();
  });

  it("has a hook on the message and on the action, and none without an action (D202)", () => {
    const { container, rerender } = render(<Toast action={<button type="button">Undo</button>}>Voided</Toast>);
    expect(container.querySelector("[data-psi-toast-body]")).toHaveTextContent(/^Voided$/);
    expect(container.querySelector("[data-psi-toast-action]")).toHaveTextContent(/^Undo$/);
    rerender(<Toast action={false}>Voided</Toast>);
    expect(container.querySelector("[data-psi-toast-action]")).toBeNull();
  });

  it("renders the action slot", () => {
    render(<Toast action={<button type="button">Undo</button>}>msg</Toast>);
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
  });

  it("hides the status icon from assistive tech", () => {
    const { container } = render(<Toast variant="danger">msg</Toast>);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
  });

  it.each([
    ["success", "Success:"],
    ["warning", "Warning:"],
    ["danger", "Error:"],
  ] as const)("carries the %s meaning in text, not colour alone", (variant, prefix) => {
    render(<Toast variant={variant}>msg</Toast>);
    expect(screen.getByText(prefix)).toBeInTheDocument();
  });

  it("gives neutral no textual prefix — there is no status to announce", () => {
    render(<Toast variant="neutral">msg</Toast>);
    expect(screen.queryByText(/^(Success|Warning|Error):$/)).toBeNull();
  });

  it("merges className rather than replacing it", () => {
    const { container } = render(<Toast className="custom">msg</Toast>);
    const el = container.firstChild as HTMLElement;
    expect(el.className).toContain("custom");
    expect(el.className.split(" ").length).toBeGreaterThan(1);
  });

  it("forwards ref to the underlying div", () => {
    const ref = createRef<HTMLDivElement>();
    render(<Toast ref={ref}>msg</Toast>);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });

  it("hides the status prefix via the shared psi-sr-only utility, not a private class (D80)", () => {
    render(<Toast variant="success">Saved</Toast>);
    const prefix = screen.getByText("Success:");
    expect(prefix.className).toContain("psi-sr-only");
  });

  describe("dismissLabel (D117)", () => {
    it("names the dismiss button with the given string", async () => {
      const user = userEvent.setup();
      const onDismiss = vi.fn();
      render(<Toast onDismiss={onDismiss} dismissLabel="Benachrichtigung schließen">msg</Toast>);

      expect(screen.queryByRole("button", { name: "Dismiss notification" })).toBeNull();
      await user.click(screen.getByRole("button", { name: "Benachrichtigung schließen" }));
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it("keeps the default name when it is not given", () => {
      render(<Toast onDismiss={() => {}}>msg</Toast>);
      expect(screen.getByRole("button", { name: "Dismiss notification" })).toBeInTheDocument();
    });

    it("renders no button without onDismiss, whatever the label", () => {
      render(<Toast dismissLabel="Schließen">msg</Toast>);
      expect(screen.queryByRole("button")).toBeNull();
    });
  });

  describe("statusLabel (D83)", () => {
    it("replaces the status word", () => {
      render(<Toast variant="danger" statusLabel="Fehler:">Nicht gespeichert</Toast>);
      expect(screen.getByText("Fehler:").className).toContain("psi-sr-only");
      expect(screen.queryByText("Error:")).toBeNull();
    });

    it("null drops the status word", () => {
      const { container } = render(<Toast variant="danger" statusLabel={null}>Not saved</Toast>);
      expect(screen.queryByText("Error:")).toBeNull();
      expect(container.querySelector(".psi-sr-only")).toBeNull();
    });

    it("gives a neutral toast a word when one is passed", () => {
      render(<Toast statusLabel="Note:">Export queued</Toast>);
      expect(screen.getByText("Note:")).toBeInTheDocument();
    });
  });

  describe("politeness (D83)", () => {
    it("is read by ToastRegion and renders nothing on the toast itself", () => {
      const { container } = render(<Toast variant="success" politeness="assertive">Accepted</Toast>);
      const el = container.firstChild as HTMLElement;
      expect(el).not.toHaveAttribute("politeness");
      expect(el).not.toHaveAttribute("role");
      expect(el).not.toHaveAttribute("aria-live");
    });
  });
});
