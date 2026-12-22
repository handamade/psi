import { createRef, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Field } from "../Field/Field.js";
import { FileInput } from "./FileInput.js";

const csv = () => new File(["a"], "cards.csv", { type: "text/csv" });
const native = () => document.querySelector<HTMLInputElement>("input[type=file]")!;
const task = () => act(() => new Promise<void>((done) => setTimeout(done, 5)));

describe("FileInput", () => {
  it("takes its name from the Field and the segment, which follows the file", async () => {
    render(<Field label="Card file"><FileInput /></Field>);
    expect(screen.getByLabelText("Card file")).toBe(native());
    expect(screen.getByLabelText("Choose a file")).toBe(native());
    await userEvent.upload(native(), csv());
    expect(screen.getByLabelText("Change")).toBe(native());
  });

  it("takes the Field's message, error and requirement", () => {
    render(<Field label="Card file" required error="Add a file."><FileInput /></Field>);
    expect(native()).toHaveAttribute("aria-invalid", "true");
    expect(native()).toBeRequired();
    expect(native()).toHaveAccessibleDescription("Add a file.");
    expect(native().parentElement!.className).toContain("error");
  });

  it("names itself through a generated id outside a Field", () => {
    render(<FileInput chooseText="Datei wählen" />);
    expect(screen.getByLabelText("Datei wählen")).toBe(native());
  });

  it("uncontrolled: shows the file's name and reports the File", async () => {
    const onFileChange = vi.fn();
    render(<FileInput aria-label="Card file" onFileChange={onFileChange} />);
    expect(screen.getByText("No file chosen")).toHaveAttribute("aria-hidden", "true");
    const file = csv();
    await userEvent.upload(native(), file);
    expect(onFileChange).toHaveBeenCalledExactlyOnceWith(file);
    expect(screen.getByText("cards.csv")).toBeInTheDocument();
  });

  it("controlled: shows `file`, and null clears the native input", async () => {
    const { rerender } = render(<FileInput file={{ name: "saved.csv" }} />);
    await userEvent.upload(native(), csv());
    expect(screen.getByText("saved.csv")).toBeInTheDocument();
    expect(native().files).toHaveLength(1);
    rerender(<FileInput file={null} />);
    expect(screen.getByText("No file chosen")).toBeInTheDocument();
    expect(native().files).toHaveLength(0);
  });

  it("controlled: a refused file leaves the native input empty", async () => {
    const onFileChange = vi.fn();
    render(<FileInput file={null} onFileChange={onFileChange} />);
    await userEvent.upload(native(), csv());
    expect(onFileChange).toHaveBeenCalledOnce();
    expect(native().files).toHaveLength(0);
  });

  it("controlled: an accepted file stays in the native input", async () => {
    function App() {
      const [file, setFile] = useState<File | null>(null);
      return <FileInput file={file} onFileChange={setFile} />;
    }
    render(<App />);
    await userEvent.upload(native(), csv());
    expect(screen.getByText("cards.csv")).toBeInTheDocument();
    expect(native().files).toHaveLength(1);
  });

  it("a form reset clears the box and reports null once", async () => {
    const onFileChange = vi.fn();
    render(<form data-testid="form"><FileInput onFileChange={onFileChange} /></form>);
    const form = screen.getByTestId<HTMLFormElement>("form");
    form.reset();
    await task();
    expect(onFileChange).not.toHaveBeenCalled();
    await userEvent.upload(native(), csv());
    onFileChange.mockClear();
    form.reset();
    await task();
    expect(onFileChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(screen.getByText("No file chosen")).toBeInTheDocument();
  });

  it("a prevented reset and another form's reset change nothing", async () => {
    const onFileChange = vi.fn();
    render(
      <>
        <form data-testid="form" onReset={(e) => e.preventDefault()}><FileInput onFileChange={onFileChange} /></form>
        <form data-testid="other" />
      </>,
    );
    await userEvent.upload(native(), csv());
    onFileChange.mockClear();
    fireEvent.reset(screen.getByTestId("form"));
    fireEvent.reset(screen.getByTestId("other"));
    await task();
    expect(onFileChange).not.toHaveBeenCalled();
    expect(screen.getByText("cards.csv")).toBeInTheDocument();
  });

  it("puts className and style on the box, the rest and the ref on the native input", () => {
    const ref = createRef<HTMLInputElement>();
    render(<FileInput ref={ref} size={48} className="mine" style={{ maxWidth: 200 }} name="cards" accept=".csv" disabled />);
    expect(ref.current).toBe(native());
    expect(native()).toHaveAttribute("name", "cards");
    expect(native()).toHaveAttribute("accept", ".csv");
    expect(native()).toHaveAttribute("title", "");
    expect(native()).toBeDisabled();
    const box = native().parentElement!;
    expect(box).toHaveClass("mine");
    expect(box.className).toContain("size48");
    expect(box).toHaveStyle({ maxWidth: "200px" });
  });

  it("controlled: a render between the browser's input and change events keeps the file", async () => {
    function App() {
      const [file, setFile] = useState<File | null>(null);
      const [, setDirty] = useState(0);
      return <form onInput={() => setDirty((n) => n + 1)}><FileInput file={file} onFileChange={setFile} /></form>;
    }
    render(<App />);
    await userEvent.upload(native(), csv());
    expect(screen.getByText("cards.csv")).toBeInTheDocument();
    expect(native().files).toHaveLength(1);
  });

  it("controlled: the caller's onChange runs, and rendering in it keeps the file", async () => {
    const onFileChange = vi.fn();
    const onChange = vi.fn();
    function App() {
      const [, setCount] = useState(0);
      return (
        <FileInput
          file={null}
          onFileChange={onFileChange}
          onChange={(e) => {
            onChange(e.currentTarget.files?.length);
            flushSync(() => setCount((n) => n + 1));
          }}
        />
      );
    }
    render(<App />);
    const file = csv();
    await userEvent.upload(native(), file);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(1);
    expect(onFileChange).toHaveBeenCalledExactlyOnceWith(file);
  });

  it("controlled: a form reset reports null, so the app's state follows", async () => {
    function App() {
      const [file, setFile] = useState<{ name: string } | null>({ name: "saved.csv" });
      return <form data-testid="form"><FileInput file={file} onFileChange={setFile} /></form>;
    }
    render(<App />);
    screen.getByTestId<HTMLFormElement>("form").reset();
    await task();
    expect(screen.getByText("No file chosen")).toBeInTheDocument();
  });

  it("hears a form reset inside a shadow root", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const container = host.attachShadow({ mode: "open" }).appendChild(document.createElement("div"));
    const onFileChange = vi.fn();
    const { unmount } = render(<form><FileInput file={{ name: "saved.csv" }} onFileChange={onFileChange} /></form>, { container });
    container.querySelector("form")!.reset();
    await task();
    expect(onFileChange).toHaveBeenCalledExactlyOnceWith(null);
    unmount();
    host.remove();
  });

  it("the browser emptying the input reports null", async () => {
    const onFileChange = vi.fn();
    render(<FileInput onFileChange={onFileChange} />);
    await userEvent.upload(native(), csv());
    onFileChange.mockClear();
    native().value = "";
    fireEvent.change(native());
    expect(onFileChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(screen.getByText("No file chosen")).toBeInTheDocument();
  });

  it("shows a file the browser restored before React was there", async () => {
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = renderToString(<FileInput />);
    await userEvent.upload(native(), csv());
    const root = await act(async () => hydrateRoot(container, <FileInput />));
    expect(screen.getByText("cards.csv")).toBeInTheDocument();
    act(() => root.unmount());
    container.remove();
  });

  it("describes the input by a shown name the native input does not hold", async () => {
    const saved = { name: "saved.csv" };
    const { rerender } = render(<Field label="Card file" description="CSV."><FileInput file={saved} /></Field>);
    expect(native()).toHaveAccessibleDescription("CSV. saved.csv");
    const file = csv();
    await userEvent.upload(native(), file);
    rerender(<Field label="Card file" description="CSV."><FileInput file={file} /></Field>);
    expect(native()).toHaveAccessibleDescription("CSV.");
    rerender(<Field label="Card file" description="CSV."><FileInput file={null} /></Field>);
    expect(native()).toHaveAccessibleDescription("CSV.");
    // The native input was emptied, so the same name is again not its own.
    rerender(<Field label="Card file" description="CSV."><FileInput file={file} /></Field>);
    expect(native()).toHaveAccessibleDescription("CSV. cards.csv");
  });

  it("isolates the file's name from the page's direction, and takes the caller's title", () => {
    render(<FileInput title="Cards" file={{ name: "2026-12 cards (final)" }} />);
    expect(screen.getByText("2026-12 cards (final)").tagName).toBe("BDI");
    expect(native()).toHaveAttribute("title", "Cards");
  });

  it("renders the density's default size without a size prop, and an explicit size wins (D174)", () => {
    const { container, rerender } = render(<FileInput aria-label="Card file" />);
    expect(container.querySelector("[class*='sizeDefault']")).not.toBeNull();
    rerender(<FileInput aria-label="Card file" size={32} />);
    expect(container.querySelector("[class*='sizeDefault']")).toBeNull();
    expect(container.querySelector("[class*='size32']")).not.toBeNull();
  });
});
