// D170: overflow="select". jsdom lays nothing out, so each test stubs the
// geometry: a segment is 100px and the outer box `boxWidth`. A fake
// ResizeObserver lets a test resize the box.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SegmentedControl } from "./SegmentedControl.js";
import { Segment } from "./Segment.js";
import { Field } from "../Field/Field.js";
import type { FieldProps } from "../Field/Field.js";
import { Tabs } from "../Tabs/Tabs.js";
import { TabPanel } from "../Tabs/TabPanel.js";

let boxWidth = 1000;
let segmentWidth = 100;
const observers: Array<() => void> = [];

function rect(width: number) {
  return { width, height: 32, top: 0, left: 0, right: width, bottom: 32, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
}

beforeEach(() => {
  boxWidth = 1000;
  segmentWidth = 100;
  observers.length = 0;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private cb: () => void) {}
      observe() {
        observers.push(() => this.cb());
      }
      disconnect() {}
      unobserve() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.hasAttribute("data-psi-segmented-overflow")) return rect(boxWidth);
    if (this.hasAttribute("data-psi-segment")) return rect(segmentWidth);
    return rect(0);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function resize(width: number) {
  boxWidth = width;
  act(() => observers.forEach((o) => o()));
}

function Range({ initial = "7d", onChange, hidden }: { initial?: string; onChange?: (v: string) => void; hidden?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <SegmentedControl
      aria-label="Range"
      overflow="select"
      hidden={hidden}
      value={value}
      onValueChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
    >
      <Segment value="7d">Last 7 days</Segment>
      <Segment value="30d">Last 30 days</Segment>
      <Segment value="q" disabled>
        This quarter
      </Segment>
      <Segment value="all">All time</Segment>
    </SegmentedControl>
  );
}

describe("SegmentedControl overflow='select' (D170)", () => {
  it("is the radio group while the labels fit", () => {
    render(<Range />);
    expect(screen.getByRole("radiogroup", { name: "Range" })).toBeVisible();
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("becomes a Select of the same options, value and name when they do not fit", () => {
    render(<Range initial="30d" />);
    resize(399);
    expect(screen.queryByRole("radiogroup")).toBeNull();
    const select = screen.getByRole("combobox", { name: "Range" }) as HTMLSelectElement;
    expect(select.value).toBe("30d");
    const options = Array.from(select.options);
    expect(options.map((o) => o.textContent)).toEqual(["Last 7 days", "Last 30 days", "This quarter", "All time"]);
    expect(options.map((o) => o.disabled)).toEqual([false, false, true, false]);
  });

  it("selects through the Select", async () => {
    const onChange = vi.fn();
    render(<Range onChange={onChange} />);
    resize(300);
    await userEvent.selectOptions(screen.getByRole("combobox"), "all");
    expect(onChange).toHaveBeenCalledWith("all");
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("all");
  });

  it("comes back as the radio group, with the selection, once there is room past the margin", () => {
    render(<Range initial="all" />);
    resize(300);
    resize(402); // fits, but not by the 4px margin
    expect(screen.getByRole("combobox")).toBeInTheDocument();
    resize(404);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByRole("radio", { name: "All time" })).toHaveAttribute("aria-checked", "true");
  });

  it("keeps focus inside the control across a switch", async () => {
    render(<Range />);
    await userEvent.tab();
    expect(document.activeElement).toHaveTextContent("Last 7 days");
    resize(300);
    expect(document.activeElement).toBe(screen.getByRole("combobox"));
    resize(1000);
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Last 7 days" }));
  });

  it("truncates inside Tabs, and warns in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    function Views() {
      const [value, setValue] = useState("map");
      return (
        <Tabs value={value} onValueChange={setValue}>
          <SegmentedControl aria-label="Diagram" overflow="select">
            <Segment value="map">Map</Segment>
            <Segment value="trace">Trace</Segment>
          </SegmentedControl>
          <TabPanel value="map">map</TabPanel>
          <TabPanel value="trace">trace</TabPanel>
        </Tabs>
      );
    }
    render(<Views />);
    resize(50);
    expect(screen.getByRole("tablist")).toBeVisible();
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('overflow="select" applies to the radio group only'));
  });

  it("leaves overflow='truncate' (the default) as it was: no outer box", () => {
    const { container } = render(
      <SegmentedControl aria-label="Theme" value="a" onValueChange={() => {}}>
        <Segment value="a">A</Segment>
        <Segment value="b">B</Segment>
      </SegmentedControl>,
    );
    expect(container.firstElementChild).toHaveAttribute("role", "radiogroup");
    expect(container.querySelector("[data-psi-segmented-overflow]")).toBeNull();
  });
});

// A hidden control has no layout, so in it the box and every segment measure 0.
describe("SegmentedControl overflow='select' and hidden (D182)", () => {
  const box = (c: HTMLElement) => c.querySelector("[data-psi-segmented-overflow]")!;
  const show = (width: number) => {
    segmentWidth = 100;
    resize(width);
  };

  it("hides the whole control, whichever form it has", () => {
    const { container, rerender } = render(<Range hidden />);
    expect(box(container)).toHaveAttribute("hidden");
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    rerender(<Range />);
    expect(box(container)).not.toHaveAttribute("hidden");
    resize(200);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
    rerender(<Range hidden />);
    expect(box(container)).toHaveAttribute("hidden");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("measures its labels when it is first shown, not while it has no width", () => {
    boxWidth = 0;
    segmentWidth = 0;
    const { rerender } = render(<Range hidden />);
    rerender(<Range />);
    show(200);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("keeps its form while it is hidden", () => {
    render(<Range />);
    resize(0);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});

// A change of labels, size, fill or fonts measures again. The Select used to
// be unmounted for that render, which dropped focus to <body>.
describe("SegmentedControl overflow='select' keeps focus while it measures again", () => {
  function Count({ count = 1, ...props }: { count?: number; size?: 24 | 40; fill?: boolean }) {
    return (
      <SegmentedControl aria-label="Status" overflow="select" value="open" onValueChange={() => {}} {...props}>
        <Segment value="open">{`Open ${count}`}</Segment>
        <Segment value="closed">Closed</Segment>
      </SegmentedControl>
    );
  }
  const focusSelect = () => {
    const select = screen.getByRole("combobox", { name: "Status" });
    act(() => select.focus());
    return select;
  };

  it.each([
    ["labels", { count: 2 }],
    ["size", { size: 40 as const }],
    ["fill", { fill: true }],
  ])("on the same Select when the %s change and it still does not fit", (_, props) => {
    boxWidth = 150;
    const { rerender } = render(<Count />);
    const select = focusSelect();
    rerender(<Count {...props} />);
    expect(screen.getByRole("combobox")).toBe(select);
    expect(select).toHaveFocus();
  });

  it("on the same Select when a web font arrives late", async () => {
    let loaded = () => {};
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { ready: new Promise<void>((resolve) => (loaded = resolve)) },
    });
    try {
      boxWidth = 150;
      render(<Count />);
      const select = focusSelect();
      const measured = vi.mocked(HTMLElement.prototype.getBoundingClientRect).mock.calls.length;
      await act(async () => loaded());
      expect(vi.mocked(HTMLElement.prototype.getBoundingClientRect).mock.calls.length).toBeGreaterThan(measured);
      expect(select).toHaveFocus();
    } finally {
      Reflect.deleteProperty(document, "fonts");
    }
  });

  it("on the segment with the tab stop when the new labels fit", () => {
    boxWidth = 150;
    const { rerender } = render(<Count />);
    focusSelect();
    segmentWidth = 50;
    rerender(<Count count={2} />);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByRole("radio", { name: "Open 2" })).toHaveFocus();
  });

  it("and takes none when focus is elsewhere", () => {
    boxWidth = 150;
    const { rerender } = render(<Count />);
    rerender(<Count count={2} />);
    expect(document.body).toHaveFocus();
  });
});

describe("SegmentedControl in a Field (D191)", () => {
  function InField({ own, ...field }: Omit<FieldProps, "children" | "ref"> & { own?: Record<string, string> }) {
    return (
      <Field {...field}>
        <SegmentedControl overflow="select" value="a" onValueChange={() => {}} {...own}>
          <Segment value="a">Day</Segment>
          <Segment value="b">Week</Segment>
        </SegmentedControl>
      </Field>
    );
  }

  it("takes the Field's name, message and state as a radio group, and not its id", () => {
    render(<InField label="Range" htmlFor="range" error="Pick one." required requiredText="(Required)" own={{ "aria-label": "Mine" }} />);
    const group = screen.getByRole("radiogroup", { name: "Range" });
    expect(group).not.toHaveAttribute("id");
    expect(group).not.toHaveAttribute("aria-label");
    expect(group).toHaveAccessibleDescription("Pick one.");
    expect(group).toHaveAttribute("aria-invalid", "true");
    expect(group).toHaveAttribute("aria-required", "true");
  });

  it("hands them to its Select once it collapses: one id, named once, and back again", () => {
    render(<InField label="Range" htmlFor="range" description="How far back." own={{ "aria-label": "Mine", "aria-describedby": "more" }} />);
    resize(120);
    const select = screen.getByRole("combobox", { name: "Range" });
    expect(select).toHaveAttribute("id", "range");
    expect(select).not.toHaveAttribute("aria-label");
    expect(select).not.toHaveAttribute("aria-labelledby");
    expect(select.getAttribute("aria-describedby")).toBe("range-message more");
    expect(document.querySelectorAll('[id="range"]')).toHaveLength(1);
    resize(1000);
    expect(screen.getByRole("radiogroup", { name: "Range" })).not.toHaveAttribute("id");
  });

  it("collapsed in a group Field, its Select takes the error and nothing else of the fieldset's", () => {
    render(<InField group label="Report" htmlFor="report" error="Pick one." required requiredText="(Required)" own={{ "aria-label": "Range" }} />);
    resize(120);
    const select = screen.getByRole("combobox", { name: "Range" });
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).not.toHaveAttribute("id");
    expect(select).not.toHaveAttribute("aria-describedby");
    expect(select).not.toBeRequired();
  });

  it("passes the caller's own state to its Select, outside a Field too", () => {
    render(
      <SegmentedControl overflow="select" value="a" onValueChange={() => {}} aria-label="Range" aria-invalid="true" aria-required="true">
        <Segment value="a">Day</Segment>
        <Segment value="b">Week</Segment>
      </SegmentedControl>,
    );
    resize(120);
    const select = screen.getByRole("combobox", { name: "Range" });
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(select).toHaveAttribute("aria-required", "true");
  });

  it("keeps its own name in a group Field, in either form", () => {
    render(<InField group label="Report" own={{ "aria-label": "Range", id: "mine" }} />);
    expect(screen.getByRole("radiogroup", { name: "Range" })).toHaveAttribute("id", "mine");
    resize(120);
    expect(screen.getByRole("combobox", { name: "Range" })).toBeInTheDocument();
  });

  it("takes nothing as a tab list, and does not warn about its id", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(
      <Tabs value="a" onValueChange={() => {}}>
        <Field label="Range" error="No.">
          <SegmentedControl aria-label="Views" id="views">
            <Segment value="a">Day</Segment>
            <Segment value="b">Week</Segment>
          </SegmentedControl>
        </Field>
        <TabPanel value="a">A</TabPanel>
        <TabPanel value="b">B</TabPanel>
      </Tabs>,
    );
    const list = screen.getByRole("tablist", { name: "Views" });
    expect(list).toHaveAttribute("id", "views");
    expect(list).not.toHaveAttribute("aria-invalid");
    expect(list).not.toHaveAttribute("aria-describedby");
    expect(warn).not.toHaveBeenCalled();
  });
});

// D230: the mark follows the track, which is another element with a box around it.
it("watches the choice in the track it has now, not in the one before", () => {
  const observe = vi.spyOn(MutationObserver.prototype, "observe");
  const own = Object.getOwnPropertyDescriptor(Element.prototype, "animate");
  Object.defineProperty(Element.prototype, "animate", { configurable: true, value: () => null });
  try {
    const control = (overflow: "truncate" | "select") => (
      <SegmentedControl aria-label="Range" value="a" onValueChange={() => {}} overflow={overflow}>
        <Segment value="a">A</Segment>
        <Segment value="b">B</Segment>
      </SegmentedControl>
    );
    const watched = () =>
      observe.mock.calls.filter(([, options]) => options?.attributeFilter?.includes("aria-checked")).at(-1)?.[0];
    const { rerender } = render(control("truncate"));
    expect(watched()).toBe(screen.getByRole("radiogroup"));
    rerender(control("select"));
    expect(watched()).toBe(screen.getByRole("radiogroup"));
    rerender(control("truncate"));
    expect(watched()).toBe(screen.getByRole("radiogroup"));
  } finally {
    if (own) Object.defineProperty(Element.prototype, "animate", own);
    else delete (Element.prototype as { animate?: unknown }).animate;
  }
});
