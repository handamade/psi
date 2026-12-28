import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Button } from "../../Button/Button.js";
import { IconButton } from "../../IconButton/IconButton.js";
import { Chip } from "../../Chip/Chip.js";
import { Card } from "../../Card/Card.js";
import { CardAction } from "../../Card/CardAction.js";

const PROP = "--_psi-press-scale";
const given = (el: Element) => (el as HTMLElement).style.getPropertyValue(PROP);

/** jsdom lays nothing out: every element is `size`, at the window's corner. */
let size = { width: 100, height: 32 };
let pressed: Element;
document.addEventListener("pointerdown", (event) => { pressed = event.target as Element; }, true);
beforeEach(() => {
  size = { width: 100, height: 32 };
  document.documentElement.style.setProperty("--psi-press-give", "2px");
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => size.width);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(() => size.height);
  // jsdom has no elementFromPoint: what is at a point is the button there.
  document.elementFromPoint = (x, y) =>
    x >= 0 && y >= 0 && x <= size.width && y <= size.height ? pressed : document.body;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, size.width, size.height));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.removeAttribute("style");
});

const middle = () => ({ clientX: size.width / 2, clientY: size.height / 2 });

describe("the give under a press (D229)", () => {
  it.each([[100, 32, 0.96], [400, 40, 0.99], [32, 32, 0.9], [60, 200, 0.98]])("takes 2px off each side of %i by %i, a tenth at most", (width, height, scale) => {
    size = { width, height };
    render(<Button>Save</Button>);
    const button = screen.getByRole("button");
    fireEvent.pointerDown(button, middle());
    expect(Number(given(button))).toBeCloseTo(scale, 4);
  });

  it("gives on Space, not on Enter, which has no held state", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button");
    fireEvent.keyDown(button, { key: "Enter" });
    expect(given(button)).toBe("");
    fireEvent.keyDown(button, { key: " " });
    expect(given(button)).toBe("0.96");
  });

  it("does not give at the edge, which would move from under the pointer", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button");
    fireEvent.pointerDown(button, { clientX: 1, clientY: 16 });
    expect(given(button)).toBe("none");
    fireEvent.pointerDown(button, { clientX: 50, clientY: 31.8 });
    expect(given(button)).toBe("none");
    fireEvent.pointerDown(button, { clientX: 4, clientY: 16 });
    expect(given(button)).toBe("0.96");
  });

  it("lets go when the pointer slides off, so a release near the edge still counts", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button");
    fireEvent.pointerDown(button, middle());
    button.dispatchEvent(new PointerEvent("pointerleave", { buttons: 1 }));
    expect(given(button)).toBe("none");
  });

  it("does not take a finger that is lifted for one that slides off", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button");
    fireEvent.pointerDown(button, middle());
    button.dispatchEvent(new PointerEvent("pointerleave", { buttons: 0 }));
    expect(given(button)).toBe("0.96");
  });

  it("is off where the token is 0px", () => {
    render(<div style={{ ["--psi-press-give" as string]: "0px" }}><Button>Save</Button></div>);
    const button = screen.getByRole("button");
    fireEvent.pointerDown(button, middle());
    expect(given(button)).toBe("none");
  });

  it("keeps the app's own handlers, on a button, a link, an icon button and a chip", () => {
    const down = vi.fn();
    const key = vi.fn();
    render(
      <>
        <Button onPointerDown={down} onKeyDown={key}>One</Button>
        <Button href="#two" onPointerDown={down} onKeyDown={key}>Two</Button>
        <IconButton aria-label="Three" onPointerDown={down} onKeyDown={key} />
        <IconButton aria-label="Four" href="#four" onPointerDown={down} onKeyDown={key} />
        <Chip onPointerDown={down} onKeyDown={key}>Five</Chip>
      </>,
    );
    for (const el of [...screen.getAllByRole("button"), ...screen.getAllByRole("link")]) {
      fireEvent.pointerDown(el, middle());
      fireEvent.keyDown(el, { key: " " });
      expect(given(el), el.textContent ?? "").not.toBe("");
    }
    expect(down).toHaveBeenCalledTimes(5);
    expect(key).toHaveBeenCalledTimes(5);
  });

  it("writes nothing on a buy, sell, busy or aria-disabled button", () => {
    render(
      <>
        <Button variant="buy">Buy</Button>
        <Button variant="sell">Sell</Button>
        <Button busy>Busy</Button>
        <Button aria-disabled>Off</Button>
      </>,
    );
    for (const el of screen.getAllByRole("button")) {
      fireEvent.pointerDown(el, middle());
      expect(given(el), el.textContent ?? "").toBe("");
    }
  });

  it("presses the card from its CardAction, a router's link too, and not from another button in it", () => {
    const Link = (props: { to: string; className?: string; children: string }) => <a href={props.to} className={props.className}>{props.children}</a>;
    const down = vi.fn();
    render(
      <>
        <Card data-testid="card" onPointerDown={down}>
          <CardAction onClick={() => {}}>Open</CardAction>
          <Button>Delete</Button>
        </Card>
        <Card data-testid="routed"><CardAction><Link to="#x">Go</Link></CardAction></Card>
        <Card data-testid="off"><CardAction disabled>Closed</CardAction></Card>
        <Card data-testid="plain">Text</Card>
      </>,
    );
    size = { width: 400, height: 200 };
    fireEvent.pointerDown(screen.getByRole("button", { name: "Delete" }), middle());
    expect(given(screen.getByTestId("card"))).toBe("");
    fireEvent.pointerDown(screen.getByRole("button", { name: "Open" }), middle());
    expect(given(screen.getByTestId("card"))).toBe("0.99");
    expect(down).toHaveBeenCalledTimes(2);
    fireEvent.pointerDown(screen.getByRole("link", { name: "Go" }), middle());
    expect(given(screen.getByTestId("routed"))).toBe("0.99");
    fireEvent.pointerDown(screen.getByText("Text"), middle());
    expect(given(screen.getByTestId("plain"))).toBe("");
  });
});
