import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { createRef, useRef } from "react";
import type { ReactElement, Ref, RefObject } from "react";
import { useMergedRef } from "./useMergedRef.js";
import { Banner } from "../Banner/Banner.js";
import { InlineAlert } from "../InlineAlert/InlineAlert.js";
import { Checkbox } from "../Checkbox/Checkbox.js";
import { Combobox } from "../Combobox/Combobox.js";
import { Dialog } from "../Dialog/Dialog.js";
import { Menu } from "../Menu/Menu.js";
import { Segment } from "../SegmentedControl/Segment.js";
import { SegmentedControl } from "../SegmentedControl/SegmentedControl.js";
import { Select } from "../Select/Select.js";
import { Split } from "../Split/Split.js";
import { SplitPane } from "../Split/SplitPane.js";
import { Table } from "../Table/Table.js";
import { TableContainer } from "../Table/TableContainer.js";
import { TableHead } from "../Table/TableHead.js";
import { Tab } from "../Tabs/Tab.js";
import { TabList } from "../Tabs/TabList.js";
import { Tabs } from "../Tabs/Tabs.js";
import { Tag } from "../Tag/Tag.js";
import { Textarea } from "../Textarea/Textarea.js";
import { ToastRegion } from "../Toast/ToastRegion.js";

let own: RefObject<HTMLDivElement | null>;
function Box({ outer, n = 0 }: { outer?: Ref<HTMLDivElement>; n?: number }) {
  own = useRef<HTMLDivElement | null>(null);
  return <div ref={useMergedRef(own, outer)} data-n={n} />;
}

describe("useMergedRef (D182)", () => {
  it("fills both refs, and clears both on unmount", () => {
    const outer = createRef<HTMLDivElement>();
    const { container, unmount } = render(<Box outer={outer} />);
    expect(outer.current).toBe(container.firstChild);
    expect(own.current).toBe(container.firstChild);
    unmount();
    expect(outer.current).toBeNull();
    expect(own.current).toBeNull();
  });

  it("calls a callback ref with null when it returned no cleanup", () => {
    const outer = vi.fn();
    const { container, unmount } = render(<Box outer={outer} />);
    const node = container.firstChild;
    unmount();
    expect(outer.mock.calls).toEqual([[node], [null]]);
  });

  it("runs the cleanup a callback ref returned instead of calling it with null", () => {
    const cleanup = vi.fn();
    const outer = vi.fn(() => cleanup);
    const { unmount } = render(<Box outer={outer} />);
    expect(cleanup).not.toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(outer).toHaveBeenCalledTimes(1);
    expect(own.current).toBeNull();
  });

  it("does not detach on a re-render while the caller's ref is the same", () => {
    const outer = vi.fn();
    const { rerender } = render(<Box outer={outer} n={1} />);
    rerender(<Box outer={outer} n={2} />);
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it("moves to a new ref, and out of the old one", () => {
    const a = createRef<HTMLDivElement>();
    const b = createRef<HTMLDivElement>();
    const { container, rerender } = render(<Box outer={a} />);
    rerender(<Box outer={b} />);
    expect(a.current).toBeNull();
    expect(b.current).toBe(container.firstChild);
    expect(own.current).toBe(container.firstChild);
  });

  it("works without a caller's ref", () => {
    const { container } = render(<Box />);
    expect(own.current).toBe(container.firstChild);
  });
});

// Every component that keeps a ref of its own beside the caller's.
type AnyRef = Ref<never>;
const noop = () => {};
const CASES: Record<string, (ref: AnyRef) => ReactElement> = {
  Banner: (ref) => <Banner ref={ref}>A</Banner>,
  InlineAlert: (ref) => <InlineAlert ref={ref}>A</InlineAlert>,
  Checkbox: (ref) => <Checkbox ref={ref}>A</Checkbox>,
  Combobox: (ref) => <Combobox ref={ref} aria-label="C" options={[]} value={null} onValueChange={noop} />,
  Dialog: (ref) => <Dialog ref={ref} open={false} onClose={noop} title="T">B</Dialog>,
  Menu: (ref) => <Menu ref={ref} open={false} onClose={noop} trigger={<button>M</button>}>x</Menu>,
  Segment: (ref) => (
    <SegmentedControl aria-label="S" value="a" onValueChange={noop}><Segment ref={ref} value="a">A</Segment></SegmentedControl>
  ),
  SegmentedControl: (ref) => (
    <SegmentedControl ref={ref} aria-label="S" value="a" onValueChange={noop}><Segment value="a">A</Segment></SegmentedControl>
  ),
  Select: (ref) => <Select ref={ref} aria-label="S" />,
  Split: (ref) => (
    <Split orientation="horizontal" ref={ref} aria-label="Size"><SplitPane label="A">a</SplitPane><SplitPane label="B">b</SplitPane></Split>
  ),
  SplitPane: (ref) => (
    <Split orientation="horizontal" aria-label="Size"><SplitPane ref={ref} label="A">a</SplitPane><SplitPane label="B">b</SplitPane></Split>
  ),
  TableContainer: (ref) => <TableContainer ref={ref} aria-label="T"><Table>{null}</Table></TableContainer>,
  Table: (ref) => <Table ref={ref}>{null}</Table>,
  TableHead: (ref) => <Table><TableHead ref={ref}>{null}</TableHead></Table>,
  Tabs: (ref) => <Tabs ref={ref} value="a" onValueChange={noop}>{null}</Tabs>,
  Tab: (ref) => <Tabs value="a" onValueChange={noop}><TabList aria-label="T"><Tab ref={ref} value="a">A</Tab></TabList></Tabs>,
  TabList: (ref) => <Tabs value="a" onValueChange={noop}><TabList ref={ref} aria-label="T"><Tab value="a">A</Tab></TabList></Tabs>,
  Tag: (ref) => <Tag ref={ref}>T</Tag>,
  Textarea: (ref) => <Textarea ref={ref} aria-label="T" />,
  ToastRegion: (ref) => <ToastRegion ref={ref}>{null}</ToastRegion>,
};

describe("a caller's callback ref keeps its cleanup (D182)", () => {
  it.each(Object.keys(CASES))("%s", (name) => {
    const cleanup = vi.fn();
    const ref = vi.fn<(node: unknown) => () => void>(() => cleanup);
    const build = () => CASES[name](ref as unknown as AnyRef);
    const { rerender, unmount } = render(build());
    expect(ref).toHaveBeenCalledTimes(1);
    expect(ref.mock.calls[0][0]).toBeInstanceOf(HTMLElement);
    rerender(build());
    expect(ref).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();
    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(ref).toHaveBeenCalledTimes(1);
  });
});
