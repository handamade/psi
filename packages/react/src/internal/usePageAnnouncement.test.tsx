import { describe, it, expect, vi } from "vitest";
import { useEffect, useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Pagination } from "../Pagination/Pagination.js";
import type { PaginationProps } from "../Pagination/Pagination.js";
import { CursorPagination } from "../CursorPagination/CursorPagination.js";
import type { CursorPaginationProps } from "../CursorPagination/CursorPagination.js";

const region = () => document.querySelector("[data-psi-pagination-status]");

function Pager({ start = 2, pageCount = 10, caption = false, ...rest }: { start?: number; pageCount?: number; caption?: boolean } & Partial<PaginationProps>) {
  const [page, setPage] = useState(start);
  const captionRef = useRef<HTMLParagraphElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (caption) captionRef.current?.focus();
  }, [page, caption]);
  return (
    <>
      <p ref={captionRef} tabIndex={-1}>Page {page}</p>
      <button onClick={() => setPage(5)}>Jump</button>
      <Pagination page={page} pageCount={pageCount} onPageChange={setPage} {...rest} />
    </>
  );
}

describe("Pagination says the new page after an arrow (D182)", () => {
  it("is a polite, visually hidden region that starts empty", () => {
    render(<Pager />);
    expect(region()).toHaveAttribute("aria-live", "polite");
    expect(region()).toHaveAttribute("aria-atomic", "true");
    expect(region()).toHaveClass("psi-sr-only");
    expect(region()).toBeEmptyDOMElement();
  });

  it("says it after Next and after Previous", async () => {
    render(<Pager />);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(region()).toHaveTextContent(/^Page 3 of 10$/);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(region()).toHaveTextContent(/^Page 4 of 10$/);
    await userEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(region()).toHaveTextContent(/^Page 3 of 10$/);
  });

  it("says it after Enter", async () => {
    render(<Pager />);
    screen.getByRole("button", { name: "Next page" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(region()).toHaveTextContent("Page 3 of 10");
  });

  it("takes a translated message", async () => {
    render(<Pager pageMessage={(p, n) => `Seite ${p} von ${n}`} />);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(region()).toHaveTextContent("Seite 3 von 10");
  });

  it("renders no region with announce={false}", async () => {
    render(<Pager announce={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(region()).toBeNull();
    expect(screen.queryByText("Page 3 of 10")).toBeNull();
  });

  it("says nothing for a page number, or a change the app makes", async () => {
    render(<Pager />);
    await userEvent.click(screen.getByRole("button", { name: "3" }));
    expect(region()).toBeEmptyDOMElement();
    await userEvent.click(screen.getByRole("button", { name: "Jump" }));
    expect(region()).toBeEmptyDOMElement();
  });

  it("says nothing when the last page disables the arrow and focus goes to its number (D127)", async () => {
    render(<Pager start={9} />);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("button", { name: "10" })).toHaveFocus();
    expect(region()).toBeEmptyDOMElement();
  });

  it("says nothing when the app sends focus to a caption", async () => {
    render(<Pager caption />);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Page 3")).toHaveFocus();
    expect(region()).toBeEmptyDOMElement();
  });

  it("clears once focus leaves the pager, so no old page is left to read", async () => {
    render(<Pager />);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(region()).not.toBeEmptyDOMElement();
    screen.getByRole("button", { name: "Jump" }).focus();
    await vi.waitFor(() => expect(region()).toBeEmptyDOMElement());
  });

  it("does not say a later change when the app ignored the press", async () => {
    render(<Pager onPageChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(region()).toBeEmptyDOMElement();
    await userEvent.click(screen.getByRole("button", { name: "Jump" }));
    expect(region()).toBeEmptyDOMElement();
  });
});

describe("Pagination while the next page loads (D182)", () => {
  function Loading() {
    const [data, setData] = useState<{ page: number; count: number }>({ page: 2, count: 10 });
    return (
      <>
        <button onClick={() => setData({ page: 3, count: 10 })}>Arrive</button>
        <Pagination page={data.page} pageCount={data.count} onPageChange={(page) => setData({ page, count: 0 })} />
      </>
    );
  }

  it("waits when the app has no page count for a moment, then says the page", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Loading />);
    const next = screen.getByRole("button", { name: "Next page" });
    fireEvent.click(next);
    expect(region()).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole("button", { name: "Arrive" }));
    expect(region()).toHaveTextContent("Page 3 of 10");
    vi.restoreAllMocks();
  });
});

function Cursor({ late = false, withPage = true, last = 9, ...rest }: { late?: boolean; withPage?: boolean; last?: number } & Partial<CursorPaginationProps>) {
  const [page, setPage] = useState(2);
  const [asked, setAsked] = useState(2);
  const go = (to: number) => (late ? setAsked(to) : setPage(to));
  return (
    <>
      <button onClick={() => setPage(asked)}>Arrive</button>
      <CursorPagination
        hasPrevious={page > 1}
        hasNext={page < last}
        onPrevious={() => go(page - 1)}
        onNext={() => go(page + 1)}
        page={withPage ? page : undefined}
        {...rest}
      />
    </>
  );
}

describe("CursorPagination says the page the app counts (D182)", () => {
  it("says it after a press", async () => {
    render(<Cursor />);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(region()).toHaveTextContent(/^Page 3$/);
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(region()).toHaveTextContent(/^Page 2$/);
  });

  it("waits for the page to arrive, not for the press", async () => {
    const { container } = render(<Cursor late />);
    const next = screen.getByRole("button", { name: "Next" });
    await userEvent.click(next);
    expect(region()).toBeEmptyDOMElement();
    // The response, without moving focus.
    const { fireEvent } = await import("@testing-library/react");
    fireEvent.click(container.querySelector("button")!);
    expect(next).toHaveFocus();
    expect(region()).toHaveTextContent("Page 3");
  });

  it("takes a translated message, and announce={false}", async () => {
    const { unmount } = render(<Cursor pageMessage={(p) => `Seite ${p}`} />);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(region()).toHaveTextContent("Seite 3");
    unmount();
    render(<Cursor announce={false} />);
    expect(region()).toBeNull();
  });

  it("renders no region without page, since it cannot know the page arrived", () => {
    render(<Cursor withPage={false} />);
    expect(region()).toBeNull();
  });

  it("says the last page too, where focus goes to the other direction (D127)", async () => {
    render(<Cursor last={3} />);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("button", { name: "Previous" })).toHaveFocus();
    expect(region()).toHaveTextContent(/^Page 3$/);
    screen.getByRole("button", { name: "Arrive" }).focus();
    await vi.waitFor(() => expect(region()).toBeEmptyDOMElement());
  });

  it("keeps its region, empty, while the app has no page for a moment", () => {
    const pager = (page?: number) => (
      <CursorPagination hasPrevious hasNext onPrevious={() => {}} onNext={() => {}} page={page} />
    );
    const { rerender } = render(pager(1));
    const live = region();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    rerender(pager(2));
    expect(live).toHaveTextContent("Page 2");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    rerender(pager(undefined));
    expect(region()).toBe(live);
    expect(live).toBeEmptyDOMElement();
    rerender(pager(3));
    expect(live).toHaveTextContent("Page 3");
  });
});
