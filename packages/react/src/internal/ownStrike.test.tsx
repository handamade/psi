import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { Count } from "../Count/Count.js";
import { DescriptionItem } from "../DescriptionList/DescriptionItem.js";
import { StatusTag } from "../StatusTag/StatusTag.js";
import { Table } from "../Table/Table.js";
import { TableBody } from "../Table/TableBody.js";
import { TableCell } from "../Table/TableCell.js";
import { TableRow } from "../Table/TableRow.js";
import { Tag } from "../Tag/Tag.js";
import * as strike from "./ownStrike.js";

const Wrapped = () => <Tag>Manual</Tag>;
const status = <StatusTag status="success">Passed</StatusTag>;

const cell = (children: ReactNode, props = {}) =>
  render(<Table><TableBody><TableRow><TableCell struck {...props}>{children}</TableCell></TableRow></TableBody></Table>).container.querySelector("td")!;
const value = (children: ReactNode) =>
  render(<dl><DescriptionItem struck term="State">{children}</DescriptionItem></dl>).container.querySelector("dd")!;

/** Each part has a line of its own, so the box's own would only cross the spaces. */
const PARTS: [string, ReactNode][] = [
  ["one tag", status],
  ["several, with spaces", <>{status} <Tag>Manual</Tag> <Count value={2} /></>],
  ["a list", ["a", "b"].map((name) => <Tag key={name}>{name}</Tag>)],
  ["one that is not there", [status, null, false, " "]],
];
/** Psi cannot be sure of these, so they keep the line of the box. */
const REST: [string, ReactNode][] = [
  ["text", "Read the card"],
  ["a number", 0],
  ["a span", <span>Read</span>],
  ["a span beside a tag", <>{status} <span>by hand</span></>],
  ["a wrapped Tag", <Wrapped />],
  ["a wrapped Tag beside a tag", <>{status} <Wrapped /></>],
  ["text and tags", <>{status} by hand <Tag>Manual</Tag></>],
  ["a comma between tags", <>{status}, <Tag>Manual</Tag></>],
  ["nothing", null],
  ["a blank", " "],
];

describe.each([["TableCell", cell], ["DescriptionItem", value]] as const)("the line of a struck %s (D227)", (_, draw) => {
  it.each(PARTS)("leaves the spaces out: %s", (_name, children) => {
    const box = draw(children);
    expect(box.style.textDecorationLine).toBe("none");
    // The class stays: the tags in it are struck by it.
    expect(box).toHaveClass("psi-struck");
  });

  it.each(REST)("stays: %s", (_name, children) => {
    const box = draw(children);
    expect(box).toHaveClass("psi-struck");
    expect(box).not.toHaveAttribute("style");
  });
});

it("a cell's own style stays and wins (D227)", () => {
  expect(cell(status, { style: { color: "red" } }).style).toMatchObject({ color: "red", textDecorationLine: "none" });
  expect(cell(status, { style: { textDecorationLine: "underline" } }).style.textDecorationLine).toBe("underline");
  expect(cell(status, { style: { textDecoration: "underline" } }).style.textDecorationLine).not.toBe("none");
  expect(cell(status, { bar: 0.5 }).style.getPropertyValue("--_psi-table-bar")).toBe("0.5");
});

it("a cell's own text-decoration stays while it is struck and after, and React has nothing to say (D227)", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const draw = (struck: boolean) => (
    <Table><TableBody><TableRow><TableCell struck={struck} style={{ textDecoration: "underline" }}>{status}</TableCell></TableRow></TableBody></Table>
  );
  const { container, rerender } = render(draw(false));
  const before = container.querySelector("td")!.getAttribute("style");
  for (const struck of [true, false]) {
    rerender(draw(struck));
    expect(container.querySelector("td")).toHaveAttribute("style", before);
  }
  expect(error).not.toHaveBeenCalled();
  error.mockRestore();
});

it("a cell that is not struck does not look at its content (D227)", () => {
  const look = vi.spyOn(strike, "struckStyle");
  expect(cell(status, { struck: false })).not.toHaveAttribute("style");
  expect(look).not.toHaveBeenCalled();
  look.mockRestore();
});
