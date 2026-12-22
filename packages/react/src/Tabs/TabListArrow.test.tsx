// D182: the arrow on a tab list that scrolls. Where it shows is the
// stylesheet's work and is tested in a browser
// (apps/storybook/vr/tabs-arrow.interaction.spec.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRef } from "react";
import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Tabs } from "./Tabs.js";
import { TabList } from "./TabList.js";
import { Tab } from "./Tab.js";

const scrollBy = vi.fn();
beforeEach(() => {
  scrollBy.mockClear();
  Element.prototype.scrollBy = scrollBy;
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(400);
  vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(2000);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (Element.prototype as Partial<Element>).scrollBy;
});

function setup(overflow: "start" | "end" | "both", onValueChange = vi.fn()) {
  const ref = createRef<HTMLDivElement>();
  render(
    <Tabs value="a" onValueChange={onValueChange}>
      <TabList aria-label="T" className="mine" ref={ref}>
        <Tab value="a">A</Tab>
        <Tab value="b">B</Tab>
      </TabList>
    </Tabs>,
  );
  const list = screen.getByRole("tablist");
  list.dataset.overflow = overflow;
  const arrow = list.nextElementSibling as HTMLElement;
  return { list, arrow, ref, onValueChange };
}

describe("TabList arrow", () => {
  it("sits beside the tablist, unseen by assistive technology and out of the tab order", () => {
    const { list, arrow, ref } = setup("end");
    expect(arrow).toHaveAttribute("aria-hidden", "true");
    expect(arrow).not.toHaveAttribute("tabindex");
    expect([...list.children].every((c) => c.getAttribute("role") === "tab")).toBe(true);
    expect(ref.current).toBe(list);
  });

  it("puts className on the box that holds the list and the arrow", () => {
    const { list } = setup("end");
    expect(list.parentElement).toHaveClass("mine");
    expect(list).not.toHaveClass("mine");
  });

  it.each([
    ["end", 1],
    ["both", 1],
    ["start", -1],
  ] as const)("with tabs hidden at %s, scrolls that way and selects nothing", async (overflow, sign) => {
    const { arrow, onValueChange } = setup(overflow);
    await userEvent.click(arrow);
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(Math.sign(scrollBy.mock.calls[0]![0].left)).toBe(sign);
    expect(scrollBy.mock.calls[0]![0].behavior).toBe("smooth");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("pages forward, and goes back to the very start", async () => {
    const { list, arrow } = setup("both");
    await userEvent.click(arrow);
    expect(Math.abs(scrollBy.mock.calls[0]![0].left)).toBeLessThanOrEqual(400);
    list.dataset.overflow = "start";
    await userEvent.click(arrow);
    expect(scrollBy.mock.calls[1]![0].left).toBe(-2000);
  });

  it("scrolls the other way in right-to-left text", async () => {
    const { list, arrow } = setup("end");
    list.style.direction = "rtl";
    await userEvent.click(arrow);
    expect(scrollBy.mock.calls[0]![0].left).toBeLessThan(0);
  });

  it("is instant under reduced motion", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce") }));
    const { arrow } = setup("end");
    await userEvent.click(arrow);
    expect(scrollBy.mock.calls[0]![0].behavior).toBe("instant");
  });

  it("does not take focus from a tab", async () => {
    const { arrow } = setup("end");
    screen.getByRole("tab", { name: "A" }).focus();
    await userEvent.click(arrow);
    expect(screen.getByRole("tab", { name: "A" })).toHaveFocus();
  });

  it("ignores the rest of a double click that lands on the tab under the arrow", () => {
    const { arrow, onValueChange } = setup("end");
    const tab = screen.getByRole("tab", { name: "B" });
    fireEvent.mouseDown(arrow, { detail: 1 });
    fireEvent.click(arrow, { detail: 1 });
    const down = createEvent.mouseDown(tab, { detail: 2 });
    fireEvent(tab, down);
    expect(down.defaultPrevented).toBe(true); // or the tab would take focus
    fireEvent.click(tab, { detail: 2 });
    expect(onValueChange).not.toHaveBeenCalled();

    fireEvent.mouseDown(tab, { detail: 1 });
    fireEvent.click(tab, { detail: 1 });
    expect(onValueChange).toHaveBeenCalledWith("b");
  });

  it("lets a double click on a tab through", () => {
    const { onValueChange } = setup("end");
    const tab = screen.getByRole("tab", { name: "B" });
    fireEvent.mouseDown(tab, { detail: 2 });
    fireEvent.click(tab, { detail: 2 });
    expect(onValueChange).toHaveBeenCalledWith("b");
  });
});
