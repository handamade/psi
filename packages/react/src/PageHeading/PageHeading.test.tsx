import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import type { ReactNode } from "react";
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

  it("stays a bare h1 without actions (D182)", () => {
    const { container } = render(<PageHeading actions={undefined}>Sales</PageHeading>);
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild?.tagName).toBe("H1");
  });

  it.each([null, false, ""])("keeps the h1, and its focus, when actions go from %s to a button and back (D182)", (none) => {
    const page = (actions: ReactNode) => <PageHeading tabIndex={-1} actions={actions}>Sales</PageHeading>;
    const { container, rerender } = render(page(none));
    const h1 = screen.getByRole("heading", { level: 1 });
    h1.focus();
    expect(container.querySelector("[class*=actions]")).toBeNull();
    rerender(page(<button>New</button>));
    expect(screen.getByRole("button", { name: "New" })).toBeInTheDocument();
    expect(h1).toHaveFocus();
    rerender(page(none));
    expect(h1).toHaveFocus();
  });

  it("wraps the actions under the heading and binds its gaps to tokens (D182)", () => {
    expect(rule("row")).toMatch(/flex-wrap:\s*wrap;/);
    expect(rule("row")).toMatch(/gap:\s*var\(--psi-page-heading-gap\);/);
    expect(rule("actions")).toMatch(/flex-wrap:\s*wrap;/);
    expect(rule("actions")).toMatch(/gap:\s*var\(--psi-page-heading-actions-gap\);/);
  });
});
