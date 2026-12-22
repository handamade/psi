import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PageHeading } from "./PageHeading.js";

const css = () => readFileSync(join(import.meta.dirname, "page-heading.module.css"), "utf8");
const rule = (sel: string) => new RegExp(`\\.${sel}\\s*\\{([^}]*)\\}`).exec(css())?.[1] ?? "";

describe("PageHeading (D118)", () => {
  it("renders the page's h1 with its text", () => {
    render(<PageHeading>Sales</PageHeading>);
    expect(screen.getByRole("heading", { level: 1, name: "Sales" })).toBeInTheDocument();
  });

  it("binds its two tokens and has no margin", () => {
    const { container } = render(<PageHeading>Sales</PageHeading>);
    expect((container.firstElementChild as HTMLElement).className).toMatch(/pageHeading/);
    const r = rule("pageHeading");
    expect(r).toMatch(/margin:\s*0;/);
    expect(r).toMatch(/font:\s*var\(--psi-page-heading-font\);/);
    expect(r).toMatch(/color:\s*var\(--psi-page-heading-fg\);/);
  });

  it("passes host props, className and ref through", () => {
    const ref = createRef<HTMLHeadingElement>();
    const { container } = render(
      <PageHeading ref={ref} id="title" className="mine">
        Sales
      </PageHeading>,
    );
    const el = container.firstElementChild as HTMLElement;
    expect(ref.current).toBe(el);
    expect(el).toHaveAttribute("id", "title");
    expect(el.className).toMatch(/mine/);
  });

  it("puts actions in a row with the h1, after it (D182)", () => {
    const { container } = render(
      <PageHeading actions={<><button>Export</button><button>New invoice</button></>}>Invoices</PageHeading>,
    );
    const row = container.firstElementChild as HTMLElement;
    const h1 = screen.getByRole("heading", { level: 1, name: "Invoices" });
    expect(row.className).toMatch(/row/);
    expect(row.firstElementChild).toBe(h1);
    expect(h1.className).toMatch(/pageHeading/);
    expect(row.lastElementChild?.className).toMatch(/actions/);
    expect(row.lastElementChild?.querySelectorAll("button")).toHaveLength(2);
    expect(h1.querySelector("button")).toBeNull();
  });

  it("keeps className, ref and host props on the h1 with actions (D182)", () => {
    const ref = createRef<HTMLHeadingElement>();
    render(<PageHeading ref={ref} id="title" className="mine" actions={<button>New</button>}>Sales</PageHeading>);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(ref.current).toBe(h1);
    expect(h1).toHaveAttribute("id", "title");
    expect(h1).toHaveClass("mine");
  });

  it.each([undefined, null, false, ""])("stays a bare h1 when actions is %s (D182)", (actions) => {
    const { container } = render(<PageHeading actions={actions}>Sales</PageHeading>);
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild?.outerHTML).toBe(
      render(<PageHeading>Sales</PageHeading>).container.firstElementChild?.outerHTML,
    );
  });

  it("wraps the actions under the heading and binds its gaps to tokens (D182)", () => {
    expect(rule("row")).toMatch(/flex-wrap:\s*wrap;/);
    expect(rule("row")).toMatch(/gap:\s*var\(--psi-page-heading-gap\);/);
    expect(rule("actions")).toMatch(/flex-wrap:\s*wrap;/);
    expect(rule("actions")).toMatch(/gap:\s*var\(--psi-page-heading-actions-gap\);/);
  });
});
