import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { useEffect, useRef, useState } from "react";
import { Button } from "../Button/Button.js";
import { Menu } from "../Menu/Menu.js";
import { MenuItem } from "../Menu/MenuItem.js";
import { Table, TableBody, TableCaption, TableCell, TableRow } from "../index.js";
import { ToastProvider } from "./ToastProvider.js";
import { useToast } from "./useToast.js";

/** D208: the code of the Focus guide's "When your action removes what held
 * focus", so the guide says only what happens. */

const guide = readFileSync(join(__dirname, "../../../docs/guides/focus.mdx"), "utf8");

const all = ["Fern", "Hill", "Lake"];

function RowMenu({ name, onArchive }: { name: string; onArchive: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Menu
      open={open}
      onClose={() => setOpen(false)}
      aria-label={name}
      trigger={<Button id={`actions-${name}`} onClick={() => setOpen((o) => !o)}>{`Actions for ${name}`}</Button>}
    >
      <MenuItem onSelect={onArchive}>Archive</MenuItem>
    </Menu>
  );
}

function List({ restored }: { restored: { current: string | null } }) {
  const toast = useToast();
  const [rows, setRows] = useState(all);
  const captionRef = useRef<HTMLTableCaptionElement>(null);
  const focusNext = useRef<string | null>(null);

  const archive = (name: string) => {
    const at = rows.indexOf(name);
    focusNext.current = rows[at + 1] ?? rows[at - 1] ?? "";
    setRows(rows.filter((r) => r !== name));
    const id = toast.show({
      message: `${name} archived.`,
      action: (
        <Button
          onClick={(event) => {
            if (event.currentTarget === document.activeElement) restored.current = name;
            setRows((now) => all.filter((r) => r === name || now.includes(r)));
            toast.dismiss(id);
          }}
        >
          Undo
        </Button>
      ),
    });
  };

  useEffect(() => {
    const next = focusNext.current;
    if (next === null) return;
    focusNext.current = null;
    (document.getElementById(`actions-${next}`) ?? captionRef.current)?.focus();
  }, [rows]);

  return (
    <Table>
      <TableCaption ref={captionRef} tabIndex={-1}>Customers</TableCaption>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r}><TableCell><RowMenu name={r} onArchive={() => archive(r)} /></TableCell></TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function App({ seen = () => {} }: { seen?: (row: Element | null) => void }) {
  const restored = useRef<string | null>(null);
  return (
    <ToastProvider
      onFocusReturn={() => {
        const row = document.getElementById(`actions-${restored.current}`);
        restored.current = null;
        seen(row);
        row?.focus();
      }}
    >
      <List restored={restored} />
    </ToastProvider>
  );
}

const archive = async (name: string) => {
  screen.getByRole("button", { name: `Actions for ${name}` }).focus();
  await userEvent.keyboard("{Enter}");
  const item = screen.getAllByRole("menuitem", { hidden: true }).find((m) => m.closest("[data-open]"))!;
  item.focus();
  await userEvent.keyboard("{Enter}");
};

describe("focus after an action removes its row (D208)", () => {
  it("is the guide's code", () => {
    const source = readFileSync(__filename, "utf8").replace(/\s+/g, " ");
    const block = [...guide.matchAll(/```tsx\n([\s\S]*?)```/g)].map((m) => m[1]!).find((code) => code.includes("focusNext"))!;
    for (const line of block.split("\n").map((l) => l.trim()).filter((l) => l.length > 3)) expect(source, line).toContain(line.replace(/\s+/g, " "));
  });

  it("goes to the next row, then the previous one, then the caption", async () => {
    render(<App />);
    await archive("Hill");
    expect(screen.getByRole("button", { name: "Actions for Lake" })).toHaveFocus();
    await archive("Lake");
    expect(screen.getByRole("button", { name: "Actions for Fern" })).toHaveFocus();
    await archive("Fern");
    expect(screen.getByText("Customers")).toHaveFocus();
  });

  it("an Undo: the row is back when onFocusReturn runs, and focus stays where it puts it", async () => {
    const seen = vi.fn();
    render(<App seen={seen} />);
    await archive("Hill");
    screen.getByRole("button", { name: "Undo", hidden: true }).focus();
    await userEvent.keyboard("{Enter}");
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen.mock.calls[0]![0]).toBe(screen.getByRole("button", { name: "Actions for Hill" }));
    expect(screen.getByRole("button", { name: "Actions for Hill" })).toHaveFocus();
  });

  it("an Undo pressed without focus leaves no row for a later toast", async () => {
    const seen = vi.fn();
    render(<App seen={seen} />);
    await archive("Hill");
    fireEvent.click(screen.getByRole("button", { name: "Undo" })); // as Safari's: no focus
    expect(screen.getByRole("button", { name: "Actions for Hill" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Actions for Lake" })).toHaveFocus();
    await archive("Fern");
    screen.getByRole("button", { name: "Undo" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(seen).toHaveBeenLastCalledWith(screen.getByRole("button", { name: "Actions for Fern" }));
    expect(seen).toHaveBeenCalledTimes(1);
  });
});
