import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { startTransition, useEffect, useState } from "react";
import { act, render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button } from "../Button/Button.js";
import { Popover } from "../Popover/Popover.js";
import { PsiProvider } from "../PsiProvider/PsiProvider.js";
import { Pagination, paginationRange, pagerItems, typedPage } from "./Pagination.js";
import type { PagerItem, PaginationProps } from "./Pagination.js";

describe("paginationRange", () => {
  it("lists every page when they all fit", () => {
    expect(paginationRange(1, 5, 1)).toEqual([1, 2, 3, 4, 5]);
  });

  it("handles a single page", () => {
    expect(paginationRange(1, 1, 1)).toEqual([1]);
  });

  it("handles two pages", () => {
    expect(paginationRange(2, 2, 1)).toEqual([1, 2]);
  });

  it("fills the window near the start, so the slot count holds (D127)", () => {
    expect(paginationRange(2, 13, 1)).toEqual([1, 2, 3, 4, 5, "ellipsis", 13]);
  });

  it("truncates on both sides in the middle", () => {
    expect(paginationRange(7, 13, 1)).toEqual([1, "ellipsis", 6, 7, 8, "ellipsis", 13]);
  });

  it("fills the window near the end, so the slot count holds (D127)", () => {
    expect(paginationRange(13, 13, 1)).toEqual([1, "ellipsis", 9, 10, 11, 12, 13]);
  });

  it("widens with siblingCount", () => {
    expect(paginationRange(50, 100, 2)).toEqual([1, "ellipsis", 48, 49, 50, 51, 52, "ellipsis", 100]);
  });

  // Regression: the fixed-window bug in the two single-ellipsis branches
  // dropped a true sibling of the current page on ordinary inputs — one
  // click past the start was enough to trigger it.
  it("does not drop the right sibling one click past the start (regression)", () => {
    expect(paginationRange(3, 13, 1)).toEqual([1, 2, 3, 4, 5, "ellipsis", 13]);
  });

  it("does not drop the left sibling one click before the end (regression)", () => {
    expect(paginationRange(11, 13, 1)).toEqual([1, "ellipsis", 9, 10, 11, 12, 13]);
  });

  it("clamps a negative siblingCount instead of producing adjacent ellipses", () => {
    expect(paginationRange(7, 13, -1)).toEqual([1, "ellipsis", 7, "ellipsis", 13]);
  });

  describe("sibling invariant sweep", () => {
    // Sweeps pageCount 1-30 x siblingCount 1-3 x every page, and asserts the
    // contract paginationRange must hold for all valid inputs:
    //   1. every true sibling of `page` within pageCount bounds appears
    //   2. page 1 and pageCount always appear
    //   3. an ellipsis elides at least two pages (never stands in for one)
    //   4. output is strictly ascending, no duplicates, no adjacent ellipses
    //   5. the slot count is the same on every page (D127): every page when
    //      they fit, else 2 * siblingCount + 5 — so Previous and Next hold still
    // This is the test that would have caught the fixed-window bug: case 4
    // (2, 13, 1) already passed under the old code, but case 3 (3, 13, 1)
    // is what exposed the drop.
    for (let pageCount = 1; pageCount <= 30; pageCount++) {
      for (let siblingCount = 0; siblingCount <= 3; siblingCount++) {
        for (let page = 1; page <= pageCount; page++) {
          it(`holds for page=${page} pageCount=${pageCount} siblingCount=${siblingCount}`, () => {
            const out = paginationRange(page, pageCount, siblingCount);

            // Invariant 1: every true sibling is present.
            const wantLo = Math.max(page - siblingCount, 1);
            const wantHi = Math.min(page + siblingCount, pageCount);
            for (let p = wantLo; p <= wantHi; p++) {
              expect(out).toContain(p);
            }

            // Invariant 5: a constant slot count.
            expect(out).toHaveLength(Math.min(pageCount, 2 * siblingCount + 5));

            // Invariant 2: first and last page always present.
            expect(out).toContain(1);
            expect(out).toContain(pageCount);

            // Invariants 3 & 4: ellipsis elides >=2, strictly ascending,
            // no duplicates, no adjacent ellipses.
            let lastNum = -Infinity;
            for (let i = 0; i < out.length; i++) {
              const item = out[i];
              if (item === "ellipsis") {
                expect(out[i + 1]).not.toBe("ellipsis");
                const prev = out[i - 1];
                const next = out[i + 1];
                expect(typeof prev).toBe("number");
                expect(typeof next).toBe("number");
                const hidden = (next as number) - (prev as number) - 1;
                expect(hidden).toBeGreaterThanOrEqual(2);
              } else {
                expect(item).toBeGreaterThan(lastNum);
                lastNum = item;
              }
            }
          });
        }
      }
    }
  });
});

describe("Pagination", () => {
  it("marks the current page with aria-current", () => {
    render(<Pagination page={4} pageCount={13} onPageChange={() => {}} />);
    expect(screen.getByRole("button", { name: "4" }).getAttribute("aria-current")).toBe("page");
  });

  it("gives no other page aria-current", () => {
    render(<Pagination page={4} pageCount={13} onPageChange={() => {}} />);
    expect(screen.getByRole("button", { name: "3" }).hasAttribute("aria-current")).toBe(false);
  });

  it("labels its nav landmark", () => {
    render(<Pagination page={1} pageCount={3} onPageChange={() => {}} />);
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeTruthy();
  });

  it("emits the clicked page", async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={4} pageCount={13} onPageChange={onPageChange} />);
    await userEvent.click(screen.getByRole("button", { name: "5" }));
    expect(onPageChange).toHaveBeenCalledWith(5);
  });

  it("disables previous on the first page", () => {
    render(<Pagination page={1} pageCount={13} onPageChange={() => {}} />);
    expect((screen.getByRole("button", { name: "Previous page" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("disables next on the last page", () => {
    render(<Pagination page={13} pageCount={13} onPageChange={() => {}} />);
    expect((screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("renders the ellipsis as non-interactive and unannounced", () => {
    const { container } = render(<Pagination page={7} pageCount={13} onPageChange={() => {}} />);
    const ellipses = container.querySelectorAll('[aria-hidden="true"]');
    expect(ellipses.length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "…" })).toBeNull();
  });
});

describe("Pagination out-of-range page (D78)", () => {
  it("marks the last page current when page exceeds pageCount", () => {
    render(<Pagination page={5} pageCount={3} onPageChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "3" })).toHaveAttribute("aria-current", "page");
  });

  it("emits from the effective page, so Previous can recover from out of range", async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={5} pageCount={3} onPageChange={onPageChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("marks the first page current when page is below 1", () => {
    render(<Pagination page={0} pageCount={5} onPageChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "1" })).toHaveAttribute("aria-current", "page");
  });

  it("renders no page buttons and disables both arrows when there are no pages", () => {
    render(<Pagination page={3} pageCount={0} onPageChange={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "1" })).toBeNull();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("warns in dev when page is out of range", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Pagination page={5} pageCount={3} onPageChange={vi.fn()} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("out of range"));
    warn.mockRestore();
  });

  it("warns when there are no pages at all", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Pagination page={3} pageCount={0} onPageChange={vi.fn()} />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("out of range"));
    warn.mockRestore();
  });

  it("does not warn for an in-range page", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Pagination page={2} pageCount={3} onPageChange={vi.fn()} />);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("treats a non-finite page as 1, not NaN, so the clamp still lands", () => {
    render(<Pagination page={NaN} pageCount={5} onPageChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "1" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
  });
});

describe("pagerItems: the wide and compact forms in one list (D127)", () => {
  const form = (items: PagerItem[], which: "wide" | "compact") =>
    items
      .filter((it) => it.only === undefined || it.only === which)
      .map((it) => (it.kind === "page" ? it.page : "ellipsis"));

  it("marks the pages and ellipses that belong to one form", () => {
    expect(pagerItems(50, 100, 1)).toEqual([
      { kind: "page", page: 1, only: undefined },
      { kind: "ellipsis", before: 49, only: "wide" },
      { kind: "page", page: 49, only: "wide" },
      { kind: "ellipsis", before: 50, only: "compact" },
      { kind: "page", page: 50, only: undefined },
      { kind: "page", page: 51, only: "wide" },
      { kind: "ellipsis", before: 100, only: undefined },
      { kind: "page", page: 100, only: undefined },
    ]);
  });

  it("marks nothing when siblingCount is already 0", () => {
    expect(pagerItems(50, 100, 0).every((it) => it.only === undefined)).toBe(true);
  });

  describe("sweep", () => {
    for (let pageCount = 1; pageCount <= 30; pageCount++) {
      for (let siblingCount = 0; siblingCount <= 3; siblingCount++) {
        it(`reproduces both forms for pageCount=${pageCount} siblingCount=${siblingCount}`, () => {
          for (let page = 1; page <= pageCount; page++) {
            const items = pagerItems(page, pageCount, siblingCount);
            expect(form(items, "wide")).toEqual(paginationRange(page, pageCount, siblingCount));
            expect(form(items, "compact")).toEqual(paginationRange(page, pageCount, 0));
            // The compact numbers are a subset of the wide ones, so no page
            // button is compact-only and none is rendered twice.
            expect(items.some((it) => it.kind === "page" && it.only === "compact")).toBe(false);
          }
        });
      }
    }
  });
});

describe("Pagination forms, slots and names (D127)", () => {
  it("renders each page button once, marking the wide-only ones", () => {
    const { container } = render(<Pagination page={50} pageCount={100} onPageChange={() => {}} />);
    for (const n of ["1", "49", "50", "51", "100"]) {
      expect(screen.getAllByRole("button", { name: n })).toHaveLength(1);
    }
    expect(screen.getByRole("button", { name: "49" })).toHaveAttribute("data-only", "wide");
    expect(screen.getByRole("button", { name: "50" })).not.toHaveAttribute("data-only");
    expect(container.querySelectorAll('[aria-hidden="true"][data-only="compact"]')).toHaveLength(1);
  });

  it("marks nothing with siblingCount 0", () => {
    const { container } = render(
      <Pagination page={50} pageCount={100} siblingCount={0} onPageChange={() => {}} />,
    );
    expect(container.querySelector("[data-only]")).toBeNull();
  });

  it("sets the digit count of pageCount for the slot width", () => {
    render(<Pagination page={1} pageCount={100} onPageChange={() => {}} />);
    const nav = screen.getByRole("navigation");
    expect(nav.style.getPropertyValue("--psi-pagination-digits")).toBe("3");
  });

  it("names the arrows Previous page and Next page by default", () => {
    render(<Pagination page={2} pageCount={3} onPageChange={() => {}} />);
    expect(screen.getByRole("button", { name: "Previous page" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next page" })).toBeTruthy();
  });

  it("takes translated arrow names", () => {
    render(
      <Pagination page={2} pageCount={3} previousLabel="Vorherige Seite" nextLabel="Nächste Seite" onPageChange={() => {}} />,
    );
    expect(screen.getByRole("button", { name: "Vorherige Seite" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nächste Seite" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next page" })).toBeNull();
  });
});

describe("Pagination keeps focus when an arrow disables itself (D127)", () => {
  function Controlled({ start, count }: { start: number; count: number }) {
    const [page, setPage] = useState(start);
    return <Pagination page={page} pageCount={count} onPageChange={setPage} />;
  }

  it("moves focus to the last page's button when Next reaches it", async () => {
    const user = userEvent.setup();
    render(<Controlled start={12} count={13} />);
    screen.getByRole("button", { name: "Next page" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "13" })).toHaveFocus();
  });

  it("moves focus to the first page's button when Previous reaches it", async () => {
    const user = userEvent.setup();
    render(<Controlled start={2} count={13} />);
    screen.getByRole("button", { name: "Previous page" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "1" })).toHaveFocus();
  });

  it("leaves focus on Next while it stays enabled", async () => {
    const user = userEvent.setup();
    render(<Controlled start={5} count={13} />);
    const next = screen.getByRole("button", { name: "Next page" });
    next.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "6" })).toHaveAttribute("aria-current", "page");
    expect(next).toHaveFocus();
  });

  it("moves no focus for a click on an arrow that did not have it", () => {
    render(<Controlled start={12} count={13} />);
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("button", { name: "13" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "13" })).not.toHaveFocus();
  });
});

const button = (name: string) => screen.getByRole("button", { name });
const range = () => document.querySelector("[data-widest]");

describe("Pagination's range (D200)", () => {
  const at = (props: Partial<PaginationProps>) => <Pagination page={1} pageCount={25} itemCount={1234} pageSize={50} onPageChange={() => {}} {...props} />;

  it("says which items the page has", () => {
    const { rerender } = render(at({}));
    expect(range()).toHaveTextContent(/^1–50 of 1,234$/);
    rerender(at({ page: 25 }));
    expect(range()).toHaveTextContent(/^1,201–1,234 of 1,234$/);
  });

  it("keeps the room of the last page's", () => {
    render(at({}));
    expect(range()).toHaveAttribute("data-widest", "1,201–1,234 of 1,234");
  });

  it("says 0 of 0 for an empty list", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(at({ itemCount: 0, pageCount: 0 }));
    expect(range()).toHaveTextContent(/^0 of 0$/);
    vi.restoreAllMocks();
  });

  it("writes its numbers in the provider's locale, whole", () => {
    render(<PsiProvider formats={{ locale: "de-DE", count: { notation: "compact" } }}>{at({ page: 25 })}</PsiProvider>);
    expect(range()).toHaveTextContent("1.201–1.234 of 1.234");
  });

  it("can be written another way, with the count as a number too", () => {
    render(at({ page: 2, rangeLabel: ({ from, to, total, itemCount }) => `${from} to ${to}, ${total} (${typeof itemCount})` }));
    expect(range()).toHaveTextContent("51 to 100, 1,234 (number)");
  });

  it("is not there without itemCount, and warns when the numbers do not fit", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { rerender } = render(<Pagination page={1} pageCount={3} onPageChange={() => {}} />);
    expect(range()).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    rerender(at({ pageSize: undefined }));
    expect(range()).toBeNull();
    expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("needs a `pageSize`"));
    rerender(at({ pageCount: 13 }));
    expect(warn).toHaveBeenLastCalledWith(expect.stringContaining("make 25 pages"));
    warn.mockRestore();
  });
});

describe("Pagination's size and ends (D200)", () => {
  it("gives every part its size", () => {
    render(<Pagination page={2} pageCount={3} size={40} firstAndLast goToPage onPageChange={() => {}} />);
    for (const b of screen.getAllByRole("button")) expect(b.className).toContain("size40");
    expect(screen.getByRole("textbox").className).toContain("size40");
    expect(screen.getByRole("navigation")).toHaveAttribute("data-size", "40");
  });

  it("goes to the first and the last page", async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={5} pageCount={13} firstAndLast onPageChange={onPageChange} />);
    await userEvent.click(button("First page"));
    expect(onPageChange).toHaveBeenLastCalledWith(1);
    await userEvent.click(button("Last page"));
    expect(onPageChange).toHaveBeenLastCalledWith(13);
  });

  it("disables them at their end, and leaves them out of the compact form", () => {
    const { rerender } = render(<Pagination page={1} pageCount={13} firstAndLast onPageChange={() => {}} />);
    expect(button("First page")).toBeDisabled();
    expect(button("Last page")).toBeEnabled();
    expect(button("Last page")).toHaveAttribute("data-only", "wide");
    rerender(<Pagination page={13} pageCount={13} firstAndLast onPageChange={() => {}} />);
    expect(button("First page")).toBeEnabled();
    expect(button("Last page")).toBeDisabled();
  });

  it("moves focus from Last to the last page's number (D127)", async () => {
    render(<Pager start={5} firstAndLast />);
    button("Last page").focus();
    await userEvent.keyboard("{Enter}");
    expect(button("13")).toHaveFocus();
  });

  it("submits no form", async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(<form onSubmit={onSubmit}><Pager start={5} firstAndLast goToPage /></form>);
    for (const name of ["Next page", "Previous page", "4", "First page", "Last page"]) await userEvent.click(button(name));
    await userEvent.type(screen.getByRole("textbox"), "7{Enter}");
    await userEvent.type(screen.getByRole("textbox"), "x{Enter}");
    await userEvent.click(button("Go"));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

function Pager({ start = 2, pageCount = 13, onAsk, ...rest }: { start?: number; onAsk?: (page: number) => void } & Partial<PaginationProps>) {
  const [page, setPage] = useState(start);
  return <Pagination page={page} pageCount={pageCount} onPageChange={(next) => { onAsk?.(next); setPage(next); }} {...rest} />;
}

describe("typedPage (D200)", () => {
  it.each([["7", 7], [" 7 ", 7], ["0", 1], ["999", 100], ["1,234", 100], ["1.234", 100], ["007", 7], ["１２", 12], ["١٢", 12], ["१२", 12], ["۱۲", 12], ["1\u00a0234", 100]])("%j is %i of 100", (text, page) => {
    expect(typedPage(text, 100)).toBe(page);
  });
  it.each([[""], ["x"], ["1.5"], ["-3"], ["1e3"], ["12,34"]])("%j is none", (text) => {
    expect(typedPage(text, 100)).toBeUndefined();
  });
});

describe("Pagination's field (D200)", () => {
  const field = () => screen.getByRole("textbox", { name: "Go to page" });

  it("goes to a page with Enter, empties itself, keeps focus and says the page", async () => {
    const asked = vi.fn();
    render(<Pager goToPage onAsk={asked} />);
    await userEvent.type(field(), "7{Enter}");
    expect(asked.mock.calls).toEqual([[7]]);
    expect(field()).toHaveValue("");
    expect(field()).toHaveFocus();
    expect(document.querySelector("[data-psi-pagination-status]")).toHaveTextContent("Page 7 of 13");
  });

  it("goes with its button", async () => {
    const asked = vi.fn();
    render(<Pager goToPage onAsk={asked} />);
    await userEvent.type(field(), "99");
    await userEvent.click(button("Go"));
    expect(asked.mock.calls).toEqual([[13]]);
  });

  it("asks for nothing and keeps the text when it is no number, and does not ask for the page it is on", async () => {
    const asked = vi.fn();
    render(<Pager goToPage onAsk={asked} />);
    await userEvent.type(field(), "ab{Enter}");
    expect(field()).toHaveValue("ab");
    await userEvent.clear(field());
    await userEvent.type(field(), "2{Enter}");
    expect(asked).not.toHaveBeenCalled();
  });

  it("leaves the Enter that ends a composition alone, Safari's too", async () => {
    const asked = vi.fn();
    render(<Pager goToPage onAsk={asked} />);
    await userEvent.type(field(), "7");
    fireEvent.keyDown(field(), { key: "Enter", isComposing: true });
    fireEvent.keyDown(field(), { key: "Enter", keyCode: 229 });
    expect(asked).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: "Enter", keyCode: 13 });
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it("keeps the numbers together beside a range or a field, and in one place while the count is away", () => {
    const at = (itemCount?: number) => <Pagination page={2} pageCount={3} itemCount={itemCount} pageSize={itemCount && 50} onPageChange={() => {}} />;
    const { rerender } = render(at());
    const nav = screen.getByRole("navigation");
    expect(button("2").parentElement).toBe(nav);
    rerender(at(120));
    const two = button("2");
    expect(two.parentElement).not.toBe(nav);
    rerender(at());
    expect(button("2")).toBe(two);
  });

  it("is off when there are no pages", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<Pagination page={1} pageCount={0} goToPage onPageChange={() => {}} />);
    expect(field()).toBeDisabled();
    expect(button("Go")).toBeDisabled();
    warn.mockRestore();
  });
});

/** Loads each page until `finish` is pressed. `when`: the page changes at once,
 * with the data, or at once with busy set an effect later. */
function Loading({ when = "with", start = 12, onAsk, ...rest }: { when?: "at once" | "with" | "effect"; start?: number; onAsk?: (page: number) => void } & Partial<PaginationProps>) {
  const [page, setPage] = useState(start);
  const [wanted, setWanted] = useState(start);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (when === "effect" && wanted !== start) setBusy(true);
  }, [wanted, when, start]);
  return (
    <>
      <Pagination
        page={page}
        pageCount={13}
        busy={busy}
        onPageChange={(next) => {
          onAsk?.(next);
          setWanted(next);
          if (when !== "with") setPage(next);
          if (when !== "effect") setBusy(true);
        }}
        {...rest}
      />
      <i data-testid="finish" onClick={() => { setPage(wanted); setBusy(false); }} />
      <i data-testid="refresh" onClick={() => setBusy(true)} />
    </>
  );
}
const finish = () => fireEvent.click(screen.getByTestId("finish"));
const isBusy = (el: HTMLElement) => /busy/.test(el.className);

describe("Pagination while a page loads (D200)", () => {
  for (const when of ["at once", "with"] as const) {
    it(`asks once, keeps focus on the pressed button, then moves on (page changes ${when})`, async () => {
      const asked = vi.fn();
      render(<Loading when={when} onAsk={asked} />);
      const next = button("Next page");
      next.focus();
      await userEvent.keyboard("{Enter}{Enter}{Enter}");
      expect(asked.mock.calls).toEqual([[13]]);
      expect(next).toHaveFocus();
      expect(next).toBeEnabled();
      expect(isBusy(next)).toBe(true);
      expect(next).toHaveAccessibleDescription("In progress");
      await userEvent.click(button("1"));
      expect(asked).toHaveBeenCalledTimes(1);
      next.focus();
      finish();
      expect(isBusy(next)).toBe(false);
      expect(next).toBeDisabled();
      expect(button("13")).toHaveFocus();
    });
  }

  it("says the new page when it is there, not before", async () => {
    render(<Loading when="at once" start={5} />);
    const status = document.querySelector("[data-psi-pagination-status]")!;
    await userEvent.click(button("Next page"));
    expect(status).toBeEmptyDOMElement();
    finish();
    expect(status).toHaveTextContent("Page 6 of 13");
  });

  it("puts the loader on the page number, the end and Go", async () => {
    const { unmount } = render(<Loading start={5} />);
    await userEvent.click(button("6"));
    expect(isBusy(button("6"))).toBe(true);
    expect(button("5")).toHaveAttribute("aria-disabled", "true");
    expect(button("5")).toHaveAttribute("aria-current", "page");
    unmount();
    const second = render(<Loading start={5} firstAndLast />);
    await userEvent.click(button("Last page"));
    expect(isBusy(button("Last page"))).toBe(true);
    expect(isBusy(button("Next page"))).toBe(false);
    second.unmount();
    const asked = vi.fn();
    render(<Loading start={5} goToPage onAsk={asked} />);
    await userEvent.type(screen.getByRole("textbox"), "9{Enter}");
    expect(isBusy(button("Go"))).toBe(true);
    await userEvent.type(screen.getByRole("textbox"), "10{Enter}");
    expect(asked.mock.calls).toEqual([[9]]);
    expect(screen.getByRole("textbox")).toHaveValue("10");
  });

  it("finds the pressed button when busy comes an effect later", async () => {
    render(<Loading when="effect" start={5} />);
    await userEvent.click(button("Next page"));
    expect(isBusy(button("Next page"))).toBe(true);
    finish();
    expect(button("Next page")).toHaveFocus();
  });

  it("keeps focus on the arrow until busy ends when busy comes an effect later", async () => {
    render(<Loading when="effect" start={12} />);
    const next = button("Next page");
    next.focus();
    await userEvent.keyboard("{Enter}");
    expect(isBusy(next)).toBe(true);
    expect(next).toHaveFocus();
    finish();
    expect(button("13")).toHaveFocus();
  });

  it("does not leave focus on another arrow that the page has ended", async () => {
    render(<Loading start={2} firstAndLast />);
    button("First page").focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.tab();
    expect(button("Previous page")).toHaveFocus();
    finish();
    expect(button("Previous page")).toBeDisabled();
    expect(button("1")).toHaveFocus();
  });

  it("leaves focus alone when the user has gone elsewhere meanwhile", async () => {
    render(<Loading start={12} />);
    button("Next page").focus();
    await userEvent.keyboard("{Enter}");
    act(() => (document.activeElement as HTMLElement).blur());
    finish();
    expect(document.body).toHaveFocus();
  });

  it("puts no loader on a press whose page came at once", async () => {
    const at = (page: number, busy: boolean) => <Pagination page={page} pageCount={13} busy={busy} onPageChange={() => {}} />;
    const { rerender } = render(at(3, false));
    await userEvent.click(button("Next page"));
    rerender(at(4, false));
    rerender(at(4, true));
    expect(isBusy(button("Next page"))).toBe(false);
  });

  it("shows no loader for a load nobody pressed for, and none on an old press", async () => {
    render(<Loading start={5} />);
    fireEvent.click(screen.getByTestId("refresh"));
    for (const b of screen.getAllByRole("button")) {
      expect(isBusy(b)).toBe(false);
      expect(b).toHaveAttribute("aria-disabled", "true");
    }
    finish();
    await userEvent.click(button("Next page"));
    finish();
    fireEvent.click(screen.getByTestId("refresh"));
    expect(isBusy(button("Next page"))).toBe(false);
  });

  it("leaves the pager as it was when the load fails", async () => {
    function Fails() {
      const [busy, setBusy] = useState(false);
      return (
        <>
          <Pagination page={12} pageCount={13} busy={busy} onPageChange={() => setBusy(true)} />
          <i data-testid="fail" onClick={() => setBusy(false)} />
        </>
      );
    }
    render(<Fails />);
    const next = button("Next page");
    next.focus();
    await userEvent.keyboard("{Enter}");
    fireEvent.click(screen.getByTestId("fail"));
    expect(next).toHaveFocus();
    expect(next).toBeEnabled();
    expect(next).not.toHaveAttribute("aria-disabled");
    expect(document.querySelector("[data-psi-pagination-status]")).toBeEmptyDOMElement();
  });
});

describe("Pagination in a transition (D200)", () => {
  // A Dialog or a Popover around the pager rescues lost focus from the next frame
  // on, so the pager has to be done in the task that disabled the arrow. `act`
  // would hide the gap.
  const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  let was: boolean | undefined;
  beforeEach(() => { was = env.IS_REACT_ACT_ENVIRONMENT; });
  afterEach(() => { env.IS_REACT_ACT_ENVIRONMENT = was; });

  for (const late of [false, true]) {
    it(late ? "leaves focus on the arrow when busy comes from an effect" : "moves focus on in the task that ends the arrow", async () => {
      function App() {
        const [page, setPage] = useState(1);
        const [busy, setBusy] = useState(false);
        useEffect(() => {
          if (late && page === 2) setBusy(true);
        }, [page]);
        return <Pagination page={page} pageCount={2} busy={busy} onPageChange={(next) => startTransition(() => setPage(next))} />;
      }
      render(<App />);
      const next = button("Next page");
      next.focus();
      env.IS_REACT_ACT_ENVIRONMENT = false;
      const focused = await new Promise<Element | null>((resolve) => {
        new MutationObserver((_, observer) => {
          observer.disconnect();
          resolve(document.activeElement);
        }).observe(next, { attributes: true, attributeFilter: ["disabled", "aria-busy", "class"] });
        next.click();
      });
      expect(focused).toBe(late ? next : button("2"));
      if (late) expect(isBusy(next)).toBe(true);
    });
  }

  it("keeps focus from the rescue of a Popover around it (D198)", async () => {
    const onFocusReturn = vi.fn();
    function App() {
      const [page, setPage] = useState(1);
      return (
        <Popover open onClose={() => {}} trigger={<Button>Rows</Button>} aria-label="Rows" onFocusReturn={onFocusReturn}>
          <Pagination page={page} pageCount={2} onPageChange={(next) => startTransition(() => setPage(next))} />
        </Popover>
      );
    }
    render(<App />);
    const next = button("Next page");
    next.focus();
    env.IS_REACT_ACT_ENVIRONMENT = false;
    next.click();
    await vi.waitFor(() => expect(next).toBeDisabled());
    // Past the frame the Popover's rescue waits for.
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 20)));
    expect(button("2")).toHaveFocus();
    expect(onFocusReturn).not.toHaveBeenCalled();
  });
});
