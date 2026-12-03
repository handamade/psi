import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FileTrigger } from "./FileTrigger.js";

const native = () => document.querySelector<HTMLInputElement>("input[type=file]")!;

describe("FileTrigger", () => {
  it("opens the picker on a press", async () => {
    render(<FileTrigger accept=".sqlite" onFileSelect={() => {}}>Restore a backup</FileTrigger>);
    const click = vi.spyOn(native(), "click");
    await userEvent.click(screen.getByRole("button", { name: "Restore a backup" }));
    expect(click).toHaveBeenCalledOnce();
    expect(native()).toHaveAttribute("accept", ".sqlite");
  });

  it("hands over the file and forgets it", async () => {
    const onFileSelect = vi.fn();
    render(<FileTrigger onFileSelect={onFileSelect}>Restore</FileTrigger>);
    const file = new File(["a"], "b.sqlite");
    await userEvent.upload(native(), file);
    expect(onFileSelect).toHaveBeenCalledExactlyOnceWith(file);
    expect(native().files).toHaveLength(0);
  });

  it("a prevented onClick keeps the picker closed, and so does disabled", async () => {
    const { rerender } = render(<FileTrigger onFileSelect={() => {}} onClick={(e) => e.preventDefault()}>Restore</FileTrigger>);
    const click = vi.spyOn(native(), "click");
    await userEvent.click(screen.getByRole("button"));
    rerender(<FileTrigger onFileSelect={() => {}} disabled>Restore</FileTrigger>);
    await userEvent.click(screen.getByRole("button"));
    expect(click).not.toHaveBeenCalled();
  });

  it("does not submit a form or join its data, and forwards the ref to the button", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const ref = createRef<HTMLButtonElement>();
    render(<form data-testid="form" onSubmit={onSubmit}><FileTrigger ref={ref} onFileSelect={() => {}}>Restore</FileTrigger></form>);
    await userEvent.click(screen.getByRole("button"));
    expect(onSubmit).not.toHaveBeenCalled();
    expect([...new FormData(screen.getByTestId<HTMLFormElement>("form"))]).toEqual([]);
    expect(ref.current).toBe(screen.getByRole("button"));
  });
});
