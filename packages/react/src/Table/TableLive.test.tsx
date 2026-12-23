import { act, render } from "@testing-library/react";
import { StrictMode, memo } from "react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Table, TableBody, TableCell, TableContainer, TableRow } from "../index.js";
import type { TableCellProps } from "../index.js";

const cellOf = (root: HTMLElement) => root.querySelector<HTMLTableCellElement>("[data-psi-table-cell]")!;
const inTable = (children: ReactNode) => <Table><TableBody><TableRow>{children}</TableRow></TableBody></Table>;
const one = (props: TableCellProps) => inTable(<TableCell {...props} />);

describe("a market cell (D194)", () => {
  it("tone, bar and wrap are attributes on the cell, and the text is the whole of its content", () => {
    const { container } = render(one({ tone: "up", bar: 0.25, barTone: "buy", barFrom: "end", wrap: "anywhere", children: "+1.2%" }));
    const cell = cellOf(container);
    expect(cell.dataset).toMatchObject({ tone: "up", bar: "end", barTone: "buy", wrap: "anywhere" });
    expect(cell.style.getPropertyValue("--_psi-table-bar")).toBe("0.25");
    expect(cell.innerHTML).toBe("+1.2%");
  });

  it("a plain cell gains nothing", () => {
    const { container } = render(one({ children: "x" }));
    expect(cellOf(container).getAttributeNames().sort()).toEqual(["class", "data-psi-table-cell"]);
  });

  it.each([[2, "1"], [-1, "0"], [0, "0"], [Infinity, "1"]])("a share of %s is drawn as %s", (bar, drawn) => {
    const { container } = render(one({ bar, children: "x" }));
    expect(cellOf(container).style.getPropertyValue("--_psi-table-bar")).toBe(drawn);
  });

  it.each([null, undefined, NaN])("a share of %s draws no bar and no tone for one", (bar) => {
    const { container } = render(one({ bar, barTone: "up", children: "x" }));
    expect(cellOf(container).getAttributeNames().sort()).toEqual(["class", "data-psi-table-cell"]);
  });

  it("keeps the app's style and its ref beside the bar", () => {
    const ref = { current: null as HTMLTableCellElement | null };
    const { container } = render(one({ bar: 0.5, style: { fontWeight: 600 }, ref, children: "x" }));
    expect(cellOf(container).style.fontWeight).toBe("600");
    expect(ref.current).toBe(cellOf(container));
  });

  it("a server render has the bar and no flash", () => {
    const html = renderToString(one({ bar: 0.5, flash: 3, children: "3" }));
    expect(html).toContain('data-bar="start"');
    expect(html).not.toContain("data-flash");
  });
});

describe("a flash (D194)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  });
  afterEach(() => {
    vi.advanceTimersByTime(10_000);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  const settle = () => act(async () => {});
  const after = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });
  const state = (root: HTMLElement) => {
    const cell = cellOf(root);
    const direction = cell.getAttribute("data-flash");
    return direction && cell.hasAttribute("data-flash-fade") ? `${direction}, fading` : direction;
  };
  const show = async (first: number | null | undefined, wrapper?: typeof StrictMode) => {
    const at = (flash: number | null | undefined) => one({ flash, children: String(flash) });
    const view = render(at(first), { wrapper });
    await settle();
    return { ...view, to: async (next: number | null | undefined) => { view.rerender(at(next)); await settle(); } };
  };

  it("holds for 500ms, fades, and takes its attributes off", async () => {
    const { container, to } = await show(1);
    await to(2);
    expect(state(container)).toBe("up");
    await after(400);
    expect(state(container)).toBe("up");
    await after(200);
    expect(state(container)).toBe("up, fading");
    await after(2200);
    expect(state(container)).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a new change holds it again, in the new direction, also while it fades", async () => {
    const { container, to } = await show(1);
    await to(2);
    await after(400);
    await to(1.5);
    expect(state(container)).toBe("down");
    await after(400);
    expect(state(container)).toBe("down");
    await after(200);
    expect(state(container)).toBe("down, fading");
    await to(3);
    expect(state(container)).toBe("up");
  });

  it("is still on the first number, the same number, and to or from nothing", async () => {
    const { container, to } = await show(undefined);
    for (const next of [5, 5, null, 6, NaN, 7, undefined, 8]) {
      await to(next);
      expect(state(container), String(next)).toBeNull();
    }
  });

  it("does not flash on mount in StrictMode, and flashes on a change there", async () => {
    const { container, to } = await show(1, StrictMode);
    expect(state(container)).toBeNull();
    await to(0);
    expect(state(container)).toBe("down");
  });

  it("does not flash rows that change places", async () => {
    const rows = (ids: number[]) => (
      <Table><TableBody>{ids.map((n) => <TableRow key={n}><TableCell flash={n}>{n}</TableCell></TableRow>)}</TableBody></Table>
    );
    const { container, rerender } = render(rows([1, 2, 3]));
    rerender(rows([3, 1, 2]));
    await settle();
    expect(container.querySelector("[data-flash]")).toBeNull();
  });

  it("leaves a cell out of the window alone", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, right: 10, top: 5000, bottom: 5020 } as DOMRect);
    const { container, to } = await show(1);
    await to(2);
    expect(state(container)).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("leaves a cell scrolled out of its TableContainer alone", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const at = this.tagName === "DIV" ? { top: 0, bottom: 200 } : { top: 300, bottom: 320 };
      return { left: 0, right: 100, ...at } as DOMRect;
    });
    const at = (flash: number) => <TableContainer aria-label="Prices">{one({ flash, children: flash })}</TableContainer>;
    const { container, rerender } = render(at(1));
    rerender(at(2));
    await settle();
    expect(state(container)).toBeNull();
  });

  it("does not render the cell again to end, and forgets one that unmounts", async () => {
    const seen = vi.fn();
    const Inner = memo(function Inner({ n }: { n: number }) { seen(); return <>{n}</>; });
    const at = (n: number) => one({ flash: n, children: <Inner n={n} /> });
    const { rerender, unmount } = render(at(1));
    rerender(at(2));
    await settle();
    await after(800);
    expect(seen).toHaveBeenCalledTimes(2);
    unmount();
    await after(100);
    expect(vi.getTimerCount()).toBe(0);
  });
});
