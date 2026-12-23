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
    expect(list.parentElement!.closest("[data-orientation]")).toHaveClass("mine");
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

  describe("a second press where the arrow was", () => {
    // WebKit counts each tap as the first, so `detail` is 1 throughout.
    function press(el: Element, at: { time: number; x: number }) {
      const init = { clientX: at.x, clientY: 10, detail: 1 };
      const events = [createEvent.mouseDown(el, init), createEvent.click(el, init)];
      for (const event of events) {
        Object.defineProperty(event, "timeStamp", { value: at.time });
        fireEvent(el, event);
      }
      return events;
    }

    it("does not select or focus the tab that is there now", () => {
      const { arrow, onValueChange } = setup("end");
      const tab = screen.getByRole("tab", { name: "B" });
      press(arrow, { time: 1000, x: 300 });
      const [down] = press(tab, { time: 1090, x: 303 });
      expect(down!.defaultPrevented).toBe(true); // or the tab would take focus
      press(tab, { time: 1500, x: 303 }); // a third, soon after the second
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it("does not select when it is held: the release comes later than the press", () => {
      const { arrow, onValueChange } = setup("end");
      const tab = screen.getByRole("tab", { name: "B" });
      press(arrow, { time: 1000, x: 300 });
      const down = createEvent.mouseDown(tab, { clientX: 301, clientY: 10, detail: 1 });
      Object.defineProperty(down, "timeStamp", { value: 1300 });
      fireEvent(tab, down);
      const click = createEvent.click(tab, { clientX: 301, clientY: 10, detail: 1 });
      Object.defineProperty(click, "timeStamp", { value: 1700 });
      fireEvent(tab, click);
      expect(onValueChange).not.toHaveBeenCalled();
      // It drops that one click only.
      press(tab, { time: 3000, x: 301 });
      expect(onValueChange).toHaveBeenCalledWith("b");
    });

    it.each([
      ["later", { time: 1600, x: 300 }],
      ["elsewhere", { time: 1090, x: 200 }],
    ])("counts when it comes %s", (_when, at) => {
      const { arrow, onValueChange } = setup("end");
      press(arrow, { time: 1000, x: 300 });
      press(screen.getByRole("tab", { name: "B" }), at);
      expect(onValueChange).toHaveBeenCalledWith("b");
    });
  });
});
