import { useId, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, Ref } from "react";
import { useWords } from "../PsiProvider/words.js";
import styles from "./pagination.module.css";
import { Button } from "../Button/Button.js";
import { IconButton } from "../IconButton/IconButton.js";
import { Input } from "../Input/Input.js";
import { useFormat } from "../PsiProvider/useFormat.js";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { useEndFocus } from "../internal/useEndFocus.js";
import { useMergedRef } from "../internal/useMergedRef.js";
import { usePageAnnouncement } from "../internal/usePageAnnouncement.js";
import { usePressedPager } from "../internal/usePressedPager.js";

function range(start: number, end: number): number[] {
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

/** Pages to render, with "ellipsis" marking an elided run. Pure and exported
 * so the truncation math is testable without rendering.
 *
 * D127: the count of items is the same on every page, so Previous and Next
 * hold still under the pointer. When every page fits in
 * `2 * siblingCount + 5` slots, every page is shown. Otherwise the list is
 * always that many items — first, an ellipsis, the current page with
 * `siblingCount` pages either side, an ellipsis, last — and near an end the
 * window is filled out on the side away from that end, as it is in the
 * middle (`1 2 3 4 5 … 100` on pages 1–4, not `1 2 3 … 100`). Before D127
 * the window was padded only to `2 * siblingCount + 1`, so a 100-page pager
 * showed 5, 6 or 7 slots and Next moved by up to 37px between pages.
 *
 * An ellipsis always elides at least two pages — a single hidden page is
 * rendered directly instead, since an ellipsis standing in for one number is
 * worse than the number. Every true sibling of the current page is present
 * (an earlier fixed-window version dropped one; the sweep test guards it). */
export function paginationRange(
  page: number,
  pageCount: number,
  siblingCount: number,
): Array<number | "ellipsis"> {
  const siblings = Math.max(0, siblingCount);
  const windowSize = siblings * 2 + 1;
  // first + last + current window + 2 ellipses
  const slots = windowSize + 4;
  if (pageCount <= slots) {
    return range(1, pageCount);
  }

  // Near an end the run that touches it replaces the window and the ellipsis
  // on that side: the window plus the two slots they took.
  const edgeRun = windowSize + 2;
  // A left ellipsis would hide 2…page-siblings-1, fewer than two pages.
  if (page - siblings <= 3) {
    return [...range(1, edgeRun), "ellipsis", pageCount];
  }
  if (page + siblings >= pageCount - 2) {
    return [1, "ellipsis", ...range(pageCount - edgeRun + 1, pageCount)];
  }
  return [1, "ellipsis", ...range(page - siblings, page + siblings), "ellipsis", pageCount];
}

type Form = "wide" | "compact";

/** One item of the rendered pager. `only` names the single form an item
 * belongs to; `undefined` means both. */
export type PagerItem =
  | { kind: "page"; page: number; only: Form | undefined }
  | { kind: "ellipsis"; before: number; only: Form | undefined };

/** The wide form (`siblingCount`) and the compact form (`siblingCount` 0)
 * as one list, so `Pagination` renders every button once and a media query
 * hides the other form's items (D127). Pure and exported for tests; not
 * part of the package's public API.
 *
 * The compact pages are a subset of the wide ones for every `siblingCount`
 * (the sweep test checks it), so the union adds only ellipses. Every ellipsis
 * in either form sits directly before a page, so each is emitted before the
 * page it precedes in its own form: one that both forms have before the same
 * page is shared. */
export function pagerItems(page: number, pageCount: number, siblingCount: number): PagerItem[] {
  const wide = paginationRange(page, pageCount, siblingCount);
  const compact = paginationRange(page, pageCount, 0);

  const pagesOf = (list: Array<number | "ellipsis">) =>
    new Set(list.filter((x): x is number => x !== "ellipsis"));
  const ellipsesBefore = (list: Array<number | "ellipsis">) =>
    new Set(list.flatMap((x, i) => (x === "ellipsis" ? [list[i + 1] as number] : [])));

  const widePages = pagesOf(wide);
  const compactPages = pagesOf(compact);
  const wideEllipses = ellipsesBefore(wide);
  const compactEllipses = ellipsesBefore(compact);
  const only = (inWide: boolean, inCompact: boolean): Form | undefined =>
    inWide && inCompact ? undefined : inWide ? "wide" : "compact";

  const items: PagerItem[] = [];
  const pages = [...new Set([...widePages, ...compactPages])].sort((a, b) => a - b);
  for (const n of pages) {
    const w = wideEllipses.has(n);
    const c = compactEllipses.has(n);
    if (w || c) items.push({ kind: "ellipsis", before: n, only: only(w, c) });
    items.push({ kind: "page", page: n, only: only(widePages.has(n), compactPages.has(n)) });
  }
  return items;
}

/** What a pager's range is written from (D200). The first three are counts as
 * text, in the `PsiProvider`'s locale. */
export interface PaginationRange {
  /** The first item of the page; "0" when there are none. */
  from: string;
  /** The last item of the page; "0" when there are none. */
  to: string;
  /** Every item. */
  total: string;
  /** `total` as the number it is, for a plural. */
  itemCount: number;
}

/** The zeros of the digits a locale may write a number in instead of 0 to 9:
 * Arabic, Persian, Devanagari, Bengali, Tibetan, Burmese. */
const ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xf20, 0x1040];

/** The page a reader typed, held to the pages there are; undefined when it is no
 * number. "1,234", "1.234" and "1 234" are one number; "1.5" is none. Digits the
 * range beside the field may be written in count, and an input method's
 * full-width ones. Exported for tests; not part of the package's public API. */
export function typedPage(text: string, pageCount: number): number | undefined {
  const typed = text.normalize("NFKC").trim().replace(/\p{Nd}/gu, (digit) => {
    const code = digit.codePointAt(0)!;
    const zero = ZEROS.find((z) => code >= z && code < z + 10);
    return zero === undefined ? digit : String(code - zero);
  });
  if (!/^\d+$|^\d{1,3}(?:[.,'’٬\s]\d{3})+$/.test(typed)) return undefined;
  return Math.min(Math.max(Number(typed.replace(/\D/g, "")), 1), pageCount);
}

export interface PaginationProps {
  /**
   * Current page, 1-based. A value outside `[1, pageCount]` (including
   * non-finite values like `NaN`) is clamped for rendering and logs a
   * `console.warn` in development. `pageCount < 1` renders no page buttons.
   */
  page: number;
  /** Total number of pages. */
  pageCount: number;
  /**
   * Called with the requested page. Required — unlike Table's `onSortChange`/
   * `onSelectionChange`, which are optional because `sortable`/`selectable`
   * gate whether they're meaningful, `Pagination` has no such gating boolean:
   * the prop is unconditionally meaningful, so a `Pagination` without it is a
   * dead control (D62).
   */
  onPageChange: (page: number) => void;
  /**
   * Pages shown either side of the current one before truncating. Once the
   * pages don't all fit, the pager shows `2 * siblingCount + 5` slots on every
   * page, so Previous and Next hold still (D127). At or below 560px of
   * viewport the pager uses 0, its compact form: `1 … 50 … 100`, five slots,
   * which fits a 320px screen up to 999 pages and a 375px one up to 9,999.
   * Pass 0 for the compact form at any width.
   * @default 1
   */
  siblingCount?: number;
  /** Height of every part in px. Left out, 32, or 24 in compact density.
   * @default 32 */
  size?: 32 | 40;
  /** How many items the pages hold in all (D200). With `pageSize` it shows which
   * of them the page has, before the arrows: "1–50 of 1,234". */
  itemCount?: number;
  /** How many items a full page has. Only read with `itemCount`. */
  pageSize?: number;
  /** Writes that line. Its numbers come as text, already in the locale of the
   * `PsiProvider`'s `formats`. Translate it here.
   * @default ({ from, to, total, itemCount }) => itemCount === 0 ? `0 of 0` : `${from}–${to} of ${total}` */
  rangeLabel?: (range: PaginationRange) => string;
  /** Adds buttons for the first and the last page (D200). At or below 560px of
   * viewport they are not drawn: the compact form has both pages as numbers.
   * @default false */
  firstAndLast?: boolean;
  /** Accessible name of the first-page button. @default "First page" */
  firstLabel?: string;
  /** Accessible name of the last-page button. @default "Last page" */
  lastLabel?: string;
  /** Adds a field for a page number, with a button (D200). Enter in the field
   * does what the button does, and does not submit a form around the pager. A
   * number past either end goes to that end; what is no number changes nothing.
   * @default false */
  goToPage?: boolean;
  /** Visible label of that field. @default "Go to page" */
  goToLabel?: string;
  /** Text of its button. @default "Go" */
  goToSubmitLabel?: string;
  /** A page is loading (D200): no press asks for another one. The button that
   * was pressed shows the loader and keeps focus, as a busy `Button` does; the
   * others do nothing and do not fade. Set it in `onPageChange`, or from the
   * state of your request, and clear it when the page is there. Whether `page`
   * changes at once or with the data is yours: the new page is said, and focus
   * leaves an arrow that has reached an end, when `busy` ends.
   * @default false */
  busy?: boolean;
  /**
   * Accessible name of the previous-page button, which shows only a chevron.
   * Translate it here; `CursorPagination`'s prop of the same name is its
   * visible text instead.
   * @default "Previous page"
   */
  previousLabel?: string;
  /** Accessible name of the next-page button, which shows only a chevron.
   * @default "Next page" */
  nextLabel?: string;
  /** What a screen reader hears after Previous or Next has changed the page,
   * while focus stays on the arrow (D182). Translate it here.
   * @default (page, pageCount) => `Page ${page} of ${pageCount}` */
  pageMessage?: (page: number, pageCount: number) => string;
  /** False leaves out the live region that says `pageMessage`, for an app that
   * routes every announcement through one announcer, as with Select's
   * `announce`. The region stays silent when the app moves focus after a page
   * change, for example to a caption. Changed in 0.46.0: the region is new, so
   * an app that announces the page itself passes false. It wins over a
   * `PsiProvider`, which otherwise speaks the line (D180).
   * @default true, or what the PsiProvider says */
  announce?: boolean;
  /** Accessible name for the nav landmark. @default "Pagination" */
  "aria-label"?: string;
  className?: string;
  /** Forwarded ref to the `<nav>` element (D208). */
  ref?: Ref<HTMLElement>;
}

const defaultPageMessage = (page: number, pageCount: number) => `Page ${page} of ${pageCount}`;

const defaultRangeLabel = ({ from, to, total, itemCount }: PaginationRange) =>
  itemCount === 0 ? `${total} of ${total}` : `${from}–${to} of ${total}`;

/** Private chevrons (D63), 16px, or 20 in a 40px pager as an icon in a Button is. */
const PATHS = {
  first: "M8 3 3 8l5 5M13 3 8 8l5 5",
  previous: "M10 3 5 8l5 5",
  next: "m6 3 5 5-5 5",
  last: "m3 3 5 5-5 5M8 3l5 5-5 5",
};

/** Numbered pager with ellipsis truncation (D63). Its arrows hold still: a
 * fixed slot count of one width (D127). Below 560px of viewport it shows its
 * compact form. Standalone rather than a
 * Table family member: `table-pagination` composes it as a Toolbar sibling of
 * the page-size Select. In compact density its buttons are 24px. Changed in
 * 0.47.0: they were 32px there too (D196).
 *
 * `itemCount` with `pageSize`, `firstAndLast` and `goToPage` each add a part; at
 * or below 560px the range and the field take a line of their own, and above it
 * when they do not fit beside the numbers (D200).
 *
 * Changed in 0.48.0: a page number is as tall as the arrows beside it, 32px, or 24
 * in compact density; it was 2px taller. The buttons are `type="button"`, so in a
 * `<form>` they no longer submit it (D200). */
export function Pagination({
  page,
  pageCount,
  onPageChange,
  siblingCount = 1,
  size,
  itemCount,
  pageSize,
  rangeLabel,
  firstAndLast = false,
  firstLabel,
  lastLabel,
  goToPage = false,
  goToLabel,
  goToSubmitLabel,
  busy = false,
  previousLabel,
  nextLabel,
  pageMessage,
  announce,
  "aria-label": ariaLabel,
  className,
  ref,
}: PaginationProps) {
  const words = useWords("Pagination");
  const voice = useVoice(announce);
  const { format } = useFormat();
  // D78: a controlled component that renders a page its `page` prop does not
  // name — a bounded exception to controlled-only, on the D65 precedent. An
  // out-of-range `page` otherwise matches no button, so `aria-current="page"`
  // lands nowhere and assistive tech reports a pager with no current page.
  const hasPages = pageCount >= 1;
  const safePage = Number.isFinite(page) ? page : 1;
  const effectivePage = hasPages ? Math.min(Math.max(safePage, 1), pageCount) : 0;

  if (process.env.NODE_ENV !== "production" && (!hasPages || page !== effectivePage)) {
    console.warn(
      `Psi Pagination: \`page\` ${page} is out of range for \`pageCount\` ${pageCount}; rendering page ${hasPages ? effectivePage : "none"}. Clamp \`page\` when \`pageCount\` shrinks — e.g. after filtering.`,
    );
  }

  // D127: focus leaves an arrow that has reached an end for the current page's
  // button, whose aria-current tells a screen reader where the user landed.
  const navRef = useRef<HTMLElement>(null);
  const setRef = useMergedRef(navRef, ref);
  const ends = useEndFocus(busy, `${effectivePage}/${pageCount}`, () => navRef.current?.querySelector<HTMLElement>('[aria-current="page"]'));
  const { status, press, release, onBlur } = usePageAnnouncement(
    voice,
    hasPages && !busy ? effectivePage : undefined,
    voice.speaks && hasPages ? (pageMessage ?? words.pageMessage ?? defaultPageMessage)(effectivePage, pageCount) : "",
  );
  const loading = usePressedPager<string>(busy, effectivePage);
  const goTo = (key: string, target: number, from: HTMLElement) => {
    ends.press(from);
    press(from);
    loading.press(key);
    onPageChange(target);
  };

  /** What a button is while a page loads: the pressed one has the loader. */
  const during = (key: string) =>
    busy ? (loading.pressed === key ? { busy: true } : { "aria-disabled": true as const }) : undefined;

  const arrow = (key: keyof typeof PATHS, label: string, target: number, only?: Form) => {
    const back = key === "first" || key === "previous";
    const atEnd = !hasPages || (back ? effectivePage <= 1 : effectivePage >= pageCount);
    const state = during(key);
    // The pressed one is busy, not disabled, also when it has reached an end.
    const disabled = atEnd && loading.pressed !== key;
    const px = size === 40 ? 20 : 16;
    return (
      <IconButton
        type="button"
        aria-label={label}
        variant="ghost"
        size={size}
        data-only={only}
        disabled={disabled}
        {...(disabled ? undefined : state)}
        onClick={(event) => goTo(key, target, event.currentTarget)}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" width={px} height={px}>
          <path d={PATHS[key]} fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </IconButton>
    );
  };

  // The range, and the last page's, which is the widest there is: its room is
  // kept, so the arrows after it hold still too (D127).
  const count = (n: number) => format(n, { kind: "count", notation: "standard" });
  const ranged = itemCount !== undefined && itemCount >= 0 && pageSize !== undefined && pageSize > 0;
  const rangeOf = (n: number): string => {
    if (!ranged) return "";
    const to = Math.min(n * pageSize, itemCount);
    const from = Math.min((n - 1) * pageSize + 1, to);
    return (rangeLabel ?? words.rangeLabel ?? defaultRangeLabel)({
      from: count(from),
      to: count(to),
      total: count(itemCount),
      itemCount,
    });
  };
  if (process.env.NODE_ENV !== "production") {
    if (itemCount !== undefined && !ranged) {
      console.warn("Psi Pagination: `itemCount` needs a `pageSize` above 0 to show which items the page has; no range is shown.");
    } else if (ranged && hasPages && itemCount > 0 && Math.ceil(itemCount / pageSize) !== pageCount) {
      console.warn(
        `Psi Pagination: ${itemCount} items on pages of ${pageSize} make ${Math.ceil(itemCount / pageSize)} pages, but \`pageCount\` is ${pageCount}; the range will not match the page.`,
      );
    }
  }

  const [typed, setTyped] = useState("");
  const fieldId = useId();
  const goToTyped = (from: HTMLElement) => {
    if (busy || !hasPages) return;
    const target = typedPage(typed, pageCount);
    if (target === undefined) return;
    setTyped("");
    if (target !== effectivePage) goTo("typed", target, from);
  };
  const onFieldKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Not while an input method is composing: that Enter is its own. Safari sends
    // it after the composition has ended, with 229 for a key code.
    if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
    // Enter in a field submits the form around it.
    event.preventDefault();
    goToTyped(event.currentTarget);
  };

  // The arrows and numbers stay on one line when the range or the field does not
  // fit beside them, so they are one element then. It stays once it is there: an
  // app may have no itemCount for a moment, and focus is on a button inside.
  const parts = ranged || goToPage;
  const [grouped, setGrouped] = useState(parts);
  if (parts && !grouped) setGrouped(true);

  const items = hasPages ? pagerItems(effectivePage, pageCount, siblingCount) : [];
  // Every slot is as wide as the widest number (D127): with tabular numerals,
  // every number of this many digits has one width.
  const digits = hasPages ? String(Math.trunc(pageCount)).length : 1;
  const navStyle = { "--psi-pagination-digits": digits } as CSSProperties;
  const buttons = (
    <>
      {firstAndLast && arrow("first", firstLabel ?? words.firstLabel ?? "First page", 1, "wide")}
      {arrow("previous", previousLabel ?? words.previousLabel ?? "Previous page", effectivePage - 1)}
      {items.map((item) =>
        item.kind === "ellipsis" ? (
          <span
            key={`e${item.before}${item.only ?? ""}`}
            className={[styles.slot, styles.ellipsis].join(" ")}
            data-only={item.only}
            aria-hidden="true"
          >
            {"…"}
          </span>
        ) : (
          <Button
            key={item.page}
            type="button"
            size={size}
            {...during(String(item.page))}
            variant={item.page === effectivePage ? "accent-subtle" : "ghost"}
            className={styles.slot}
            data-only={item.only}
            aria-current={item.page === effectivePage ? "page" : undefined}
            onClick={() => {
              release();
              loading.press(String(item.page));
              onPageChange(item.page);
            }}
          >
            {String(item.page)}
          </Button>
        ),
      )}
      {arrow("next", nextLabel ?? words.nextLabel ?? "Next page", effectivePage + 1)}
      {firstAndLast && arrow("last", lastLabel ?? words.lastLabel ?? "Last page", pageCount, "wide")}
    </>
  );
  return (
    <nav
      ref={setRef}
      aria-label={ariaLabel ?? words["aria-label"] ?? "Pagination"}
      className={[styles.nav, parts && styles.lines, className].filter(Boolean).join(" ")}
      style={navStyle}
      data-size={size}
      data-busy={busy || undefined}
      onFocus={ends.onFocus}
      onBlur={(event) => {
        ends.onBlur(event);
        onBlur(event);
        loading.onBlur(event);
      }}
    >
      {ranged && (
        <span className={styles.range} data-widest={rangeOf(Math.max(1, Math.ceil(itemCount / pageSize)))}>
          {rangeOf(Math.max(1, effectivePage))}
        </span>
      )}
      {grouped ? <span className={styles.pages}>{buttons}</span> : buttons}
      {goToPage && (
        <span className={styles.goTo}>
          <label htmlFor={fieldId}>{goToLabel ?? words.goToLabel ?? "Go to page"}</label>
          <Input
            id={fieldId}
            size={size}
            className={styles.goToField}
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="go"
            disabled={!hasPages}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={onFieldKeyDown}
          />
          <Button
            type="button"
            variant="ghost"
            size={size}
            disabled={!hasPages}
            {...(hasPages ? during("typed") : undefined)}
            onClick={(event) => goToTyped(event.currentTarget)}
          >
            {goToSubmitLabel ?? words.goToSubmitLabel ?? "Go"}
          </Button>
        </span>
      )}

      {voice.ownRegion && (
        <span className="psi-sr-only" aria-live="polite" aria-atomic="true" data-psi-pagination-status>
          {status}
        </span>
      )}
    </nav>
  );
}
