import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import type { ReactNode } from "react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { Grid } from "./Grid.js";
import { useGridKeys } from "./useGridKeys.js";
import type { UseGridKeysOptions } from "./useGridKeys.js";

/** Three tiles to a row, 100 by 50 each: jsdom lays nothing out. */
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const n = Number(this.dataset.n ?? 0);
    const [left, top] = [(n % 3) * 100, Math.floor(n / 3) * 50];
    return { left, top, right: left + 100, bottom: top + 50, width: 100, height: 50 } as DOMRect;
  });
});
afterEach(() => vi.restoreAllMocks());

function Wall({ ids, draw, ...options }: { ids: number[]; draw?: (n: number) => ReactNode } & UseGridKeysOptions) {
  return (
    <Grid {...useGridKeys(options)} role="group" aria-label="Prices">
      {ids.map((n, i) => <div key={n}>{draw ? draw(n) : <button data-n={i}>{n}</button>}</div>)}
    </Grid>
  );
}
const seven = [0, 1, 2, 3, 4, 5, 6];
const press = (key: string, init = {}) => fireEvent.keyDown(document.activeElement!, { key, ...init });
const now = () => document.activeElement!.textContent;
const stops = () => [...document.querySelectorAll<HTMLElement>("button, input")].filter((el) => el.tabIndex >= 0 && !el.matches(":disabled")).map((el) => el.textContent);
const start = (n: string) => act(() => screen.getByText(n).focus());

describe("useGridKeys", () => {
  it("leaves one Tab stop, at the item used last", () => {
    render(<Wall ids={seven} />);
    expect(stops()).toEqual(["0"]);
    start("0");
    press("ArrowRight");
    press("ArrowDown");
    expect(now()).toBe("4");
    expect(stops()).toEqual(["4"]);
  });

  it("goes by where the items are, and stops at the edges", () => {
    render(<Wall ids={seven} />);
    start("2");
    press("ArrowRight");
    expect(now()).toBe("2");
    press("ArrowDown");
    expect(now()).toBe("5");
    // The last row has one item; up goes back to the column it came from.
    press("ArrowDown");
    expect(now()).toBe("6");
    press("ArrowUp");
    expect(now()).toBe("5");
    press("Home");
    expect(now()).toBe("3");
    press("End");
    expect(now()).toBe("5");
    press("End", { ctrlKey: true });
    expect(now()).toBe("6");
    press("Home", { ctrlKey: true });
    expect(now()).toBe("0");
    press("ArrowUp");
    expect(now()).toBe("0");
  });

  it("takes a tile that comes, and one that is enabled, without a stop of its own", async () => {
    const { rerender } = render(<Wall ids={[0, 1]} />);
    await act(async () => rerender(<Wall ids={[0, 1, 2]} />));
    expect(stops()).toEqual(["0"]);
    await act(async () => rerender(<Wall ids={[0, 1, 2]} draw={(n) => <button data-n={n} disabled={n === 0}>{n}</button>} />));
    expect(stops()).toEqual(["1"]);
    await act(async () => rerender(<Wall ids={[0, 1, 2]} draw={(n) => <button data-n={n}>{n}</button>} />));
    expect(stops()).toEqual(["1"]);
  });

  it("gives the focus to the element around when the focused tile goes, and goes on from there", async () => {
    const { rerender } = render(<Wall ids={[0, 1, 2]} />);
    start("1");
    await act(async () => rerender(<Wall ids={[0, 2]} />));
    expect(document.activeElement).toBe(screen.getByRole("group"));
    press("ArrowRight");
    expect(now()).toBe("2");
  });

  it("does the same when the button is turned off, or a dialog it opened removed the tile", async () => {
    const page = (ids: number[], off = false) => (
      <><Wall ids={ids} draw={(n) => <button data-n={n} disabled={off && n === 1}>{n}</button>} /><dialog open><button>Yes</button></dialog></>
    );
    const { rerender } = render(page([0, 1, 2]));
    start("1");
    await act(async () => rerender(page([0, 1, 2], true)));
    expect(document.activeElement).toBe(screen.getByRole("group"));
    await act(async () => rerender(page([0, 1, 2])));
    start("1");
    act(() => screen.getByText("Yes").focus());
    await act(async () => rerender(page([0, 2])));
    expect(now()).toBe("Yes");
    act(() => (document.activeElement as HTMLElement).blur());
    document.querySelector("dialog")!.dispatchEvent(new Event("close"));
    await act(() => new Promise((r) => setTimeout(r, 5)));
    expect(document.activeElement).toBe(screen.getByRole("group"));
  });

  it("does not take the focus back once the person has pressed elsewhere", async () => {
    const { rerender } = render(<Wall ids={[0, 1, 2]} />);
    start("1");
    act(() => (document.activeElement as HTMLElement).blur());
    await new Promise((r) => setTimeout(r, 5));
    await act(async () => rerender(<Wall ids={[0, 2]} />));
    expect(document.activeElement).toBe(document.body);
  });

  // D239. Each tile: a field, two buttons.
  describe("with `tile`, the Tab stop is in the tile whose field has the focus", () => {
    const fielded = (n: number) => (
      <section data-tile="">
        <button data-n={n * 3}>help {n}</button>
        <input aria-label={`Amount ${n}`} />
        <button data-n={n * 3 + 1}>sell {n}</button>
        <button data-n={n * 3 + 2}>buy {n}</button>
      </section>
    );
    const field = (n: number) => screen.getByLabelText(`Amount ${n}`);
    const buttons = () => stops().filter(Boolean);
    const focus = (el: HTMLElement) => act(() => el.focus());

    it("not without it: the stop stays at the button used last", () => {
      render(<Wall ids={[0, 1, 2]} draw={fielded} />);
      focus(field(1));
      expect(buttons()).toEqual(["help 0"]);
    });

    it("keeps the one used last in that tile, and goes on with the arrows from there", () => {
      render(<Tiled ids={[0, 1, 2]} />);
      expect(buttons()).toEqual(["help 0"]);
      focus(field(1));
      expect(buttons()).toEqual(["sell 1"]);
      start("buy 1");
      focus(field(1));
      expect(buttons()).toEqual(["buy 1"]);
      focus(field(2));
      expect(buttons()).toEqual(["sell 2"]);
      start("sell 2");
      press("ArrowUp");
      expect(now()).toBe("sell 1");
    });

    it("goes past a button before the field, which Tab would not reach", () => {
      render(<Tiled ids={[0, 1]} />);
      start("help 0");
      focus(field(0));
      expect(buttons()).toEqual(["sell 0"]);
    });

    it("takes the first of the tile when no button comes after the field", () => {
      render(<Tiled ids={[0, 1]} last />);
      focus(field(1));
      expect(buttons()).toEqual(["sell 1"]);
    });

    it("leaves the stop where it is for a field in no tile, or in one without a button that works", () => {
      render(<Tiled ids={[0, 1]} off={1} outside />);
      focus(field(0));
      focus(field(1));
      expect(buttons()).toEqual(["sell 0"]);
      focus(screen.getByLabelText("Filter"));
      expect(buttons()).toEqual(["sell 0"]);
    });

    function Tiled({ ids, last = false, off, outside = false }: { ids: number[]; last?: boolean; off?: number; outside?: boolean }) {
      return (
        <Grid {...useGridKeys({ tile: "[data-tile]" })} role="group" aria-label="Prices">
          {outside && <input aria-label="Filter" />}
          {ids.map((n) => (
            <section key={n} data-tile="">
              {!last && <button data-n={n * 3} disabled={n === off}>help {n}</button>}
              {!last && <input aria-label={`Amount ${n}`} />}
              <button data-n={n * 3 + 1} disabled={n === off}>sell {n}</button>
              <button data-n={n * 3 + 2} disabled={n === off}>buy {n}</button>
              {last && <input aria-label={`Amount ${n}`} />}
            </section>
          ))}
        </Grid>
      );
    }
  });

  it("leaves a field its own Tab stop and its own keys", () => {
    render(<Wall ids={[0, 1]} draw={(n) => <><input aria-label={`Amount ${n}`} /><button data-n={n}>{n}</button></>} />);
    expect(stops()).toEqual(["", "0", ""]);
    act(() => screen.getByLabelText("Amount 0").focus());
    expect(press("ArrowRight")).toBe(true);
    expect(document.activeElement).toBe(screen.getByLabelText("Amount 0"));
  });

  it("goes only to what `items` names", () => {
    render(<Wall ids={[0, 1]} items="[data-n]" draw={(n) => <><button>i{n}</button><button data-n={n}>{n}</button></>} />);
    expect(stops()).toEqual(["i0", "0", "i1"]);
    start("0");
    press("ArrowRight");
    expect(now()).toBe("1");
  });

  it("passes a menu's button before it opens", () => {
    const open = vi.fn();
    render(<Wall ids={seven} draw={(n) => <button data-n={n} aria-haspopup="menu" onKeyDown={open}>{n}</button>} />);
    start("0");
    press("ArrowDown");
    expect(now()).toBe("3");
    expect(open).not.toHaveBeenCalled();
  });

  it("works under StrictMode, and gives every tabindex back", () => {
    const wall = (on: boolean) => <StrictMode>{on ? <Wall ids={[0, 1]} /> : <p>gone</p>}</StrictMode>;
    const { rerender } = render(wall(true));
    const buttons = [...document.querySelectorAll("button")];
    expect(stops()).toEqual(["0"]);
    rerender(wall(false));
    expect(buttons.some((b) => b.hasAttribute("tabindex"))).toBe(false);
  });
});
