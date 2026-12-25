import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { createRef } from "react";
import type { ReactElement, Ref } from "react";
import {
  CardAction,
  CursorPagination,
  MenuCheckboxItem,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuText,
  NavGroup,
  NavTree,
  Pagination,
  PointTooltip,
} from "./index.js";

/** D208: every component that draws an element of its own hands it to a `ref`.
 * docs/naming-rules.md has the rule, and packages/docs/__tests__/naming-rules.test.ts
 * holds the manifests to it; this file checks which element arrives. */

const noop = () => {};
const cases: Array<[name: string, element: string, draw: (ref: Ref<never>) => ReactElement]> = [
  ["CardAction, a button", "button", (ref) => <CardAction ref={ref} onClick={noop}>Pro</CardAction>],
  ["CardAction, a link", "a[href='/a']", (ref) => <CardAction ref={ref} href="/a">Pro</CardAction>],
  ["CardAction, the router's link", "a[href='/a']", (ref) => <CardAction ref={ref}><a href="/a">Pro</a></CardAction>],
  ["CursorPagination", "nav", (ref) => <CursorPagination ref={ref} hasPrevious hasNext onPrevious={noop} onNext={noop} />],
  ["Pagination", "nav", (ref) => <Pagination ref={ref} page={1} pageCount={3} onPageChange={noop} />],
  ["PointTooltip", "div[aria-hidden]", (ref) => <PointTooltip ref={ref} open x={0} y={0}>1.08</PointTooltip>],
  ["NavGroup", "li[data-psi-nav-group]", (ref) => <NavTree aria-label="Main"><NavGroup ref={ref} label="Reports" open onOpenChange={noop}>{null}</NavGroup></NavTree>],
  ["MenuItem, an action", "button[role=menuitem]", (ref) => <MenuItem ref={ref} onSelect={noop}>Copy</MenuItem>],
  ["MenuItem, a link", "a[href='/a']", (ref) => <MenuItem ref={ref} href="/a">Open</MenuItem>],
  ["MenuItem, a disabled link", "a[aria-disabled]", (ref) => <MenuItem ref={ref} disabled><a href="/a">Open</a></MenuItem>],
  ["MenuItem, the router's link", "a[href='/a']", (ref) => <MenuItem ref={ref}><a href="/a">Open</a></MenuItem>],
  ["MenuRadioGroup", "div[role=group]", (ref) => <MenuRadioGroup ref={ref} value="a" onValueChange={noop}>{null}</MenuRadioGroup>],
  ["MenuRadioItem", "button[role=menuitemradio]", (ref) => <MenuRadioGroup value="a" onValueChange={noop}><MenuRadioItem ref={ref} value="a">A</MenuRadioItem></MenuRadioGroup>],
  ["MenuCheckboxItem", "button[role=menuitemcheckbox]", (ref) => <MenuCheckboxItem ref={ref} checked onCheckedChange={noop}>Grid</MenuCheckboxItem>],
  ["MenuSeparator", "div[role=separator]", (ref) => <MenuSeparator ref={ref} />],
  ["MenuText", "div[data-psi-menu-text]", (ref) => <MenuText ref={ref}>Build 12</MenuText>],
];

describe("ref (D208)", () => {
  it.each(cases)("%s gives its root element", (_name, selector, draw) => {
    const ref = createRef<never>();
    const { container, unmount } = render(draw(ref));
    const element = container.querySelector(selector);
    expect(element).not.toBeNull();
    expect(ref.current).toBe(element);
    unmount();
    expect(ref.current).toBeNull();
  });

  it("MenuItem keeps the ref of the router's link it takes over", () => {
    const own = createRef<HTMLAnchorElement>();
    const ref = createRef<HTMLButtonElement | HTMLAnchorElement>();
    render(<MenuItem ref={ref}><a ref={own} href="/a">Open</a></MenuItem>);
    expect(own.current).not.toBeNull();
    expect(ref.current).toBe(own.current);
  });

  it("PointTooltip's ref is empty while it is closed", () => {
    const ref = createRef<HTMLDivElement>();
    const { rerender } = render(<PointTooltip ref={ref} open={false} x={0} y={0}>1</PointTooltip>);
    expect(ref.current).toBeNull();
    rerender(<PointTooltip ref={ref} open x={0} y={0}>1</PointTooltip>);
    expect(ref.current).not.toBeNull();
  });
});
