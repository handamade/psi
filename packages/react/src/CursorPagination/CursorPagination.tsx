import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { useWords } from "../PsiProvider/words.js";
import styles from "./cursor-pagination.module.css";
import { Button } from "../Button/Button.js";
import { isFocusLost } from "../internal/focus/focusReturn.js";
import { useVoice } from "../internal/announcer/AnnouncerContext.js";
import { usePageAnnouncement } from "../internal/usePageAnnouncement.js";
import { IconChevronLeft, IconChevronRight } from "../icons/index.js";

export interface CursorPaginationProps {
  /** Whether a previous page exists — the consumer knows, from its tokens. */
  hasPrevious: boolean;
  /** Whether a next page exists. */
  hasNext: boolean;
  /** Called when the user asks for the previous page. */
  onPrevious: () => void;
  /** Called when the user asks for the next page. */
  onNext: () => void;
  /** Visible text of the previous button. @default "Previous" */
  previousLabel?: string;
  /** Visible text of the next button. @default "Next" */
  nextLabel?: string;
  /** Which page is showing, counted by the app from 1 (D182). With it, a
   * polite live region says `pageMessage` once the page has changed after a
   * press, while focus stays in the pager. Without it nothing is said: the
   * pager cannot know that the page arrived. Leave it out when the app moves
   * focus to the table's caption instead, as the `cursor-pagination` pattern
   * does. */
  page?: number;
  /** What the live region says. Translate it here.
   * @default (page) => `Page ${page}` */
  pageMessage?: (page: number) => string;
  /** False leaves out the live region, for an app that routes every
   * announcement through one announcer, as with Pagination's `announce`.
   * It wins over a `PsiProvider`, which otherwise speaks the line (D180).
   * @default true, or what the PsiProvider says */
  announce?: boolean;
  /** Button height in px. Left out, 32, or 24 in compact density. Changed in
   * 0.47.0: it was 32 there too; pass `size={32}` to keep it (D196). @default 32 */
  size?: 32 | 40;
  /** Accessible name for the nav landmark. @default "Pagination" */
  "aria-label"?: string;
  className?: string;
}

const defaultPageMessage = (page: number) => `Page ${page}`;

/** A pager for a list that pages by cursor (D85): a backend that returns a
 * `nextPageToken` and no page count. Two `ghost` Buttons with visible words in
 * a `<nav>`; the chevrons only reinforce them. A direction that is not
 * available is disabled; if it had focus, focus moves to the other direction
 * (D127). It holds no state and knows nothing about pages —
 * the consumer holds the tokens and answers `hasPrevious` / `hasNext`, and
 * `page` when the new page should be announced (D182).
 *
 * A sibling of `Pagination`, not a mode of it: `Pagination`'s contract is a
 * page count and numbers, and this one has neither. */
export function CursorPagination({
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  previousLabel,
  nextLabel,
  page,
  pageMessage,
  announce,
  size,
  "aria-label": ariaLabel,
  className,
}: CursorPaginationProps) {
  const words = useWords("CursorPagination");
  const voice = useVoice(announce);
  // D127: a button that disables itself (Next on the last page) would take
  // keyboard focus with it. When the button that had focus is disabled by the
  // change, focus moves to the other direction, if that one is enabled; with
  // both disabled it is left alone. As in Pagination, only from the button
  // that had focus, and only while focus is still on it or on the body — a
  // consumer that sends focus to the caption (the cursor-pagination preset)
  // runs its effect after this one and wins.
  const previousRef = useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const nextRef = useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const speaks = voice.speaks && page !== undefined;
  // Once there, the region stays: a new one may not be heard, and an app may
  // have no page for a moment while the next one loads.
  const [counts, setCounts] = useState(speaks);
  if (speaks && !counts) setCounts(true);
  const { status, press: pressForStatus, onBlur } = usePageAnnouncement(
    voice,
    page,
    speaks ? (pageMessage ?? words.pageMessage ?? defaultPageMessage)(page) : "",
    navRef,
  );
  const pressed = useRef<"previous" | "next" | null>(null);
  const press = (event: MouseEvent<HTMLElement>, which: "previous" | "next", handler: () => void) => {
    pressed.current = event.currentTarget === document.activeElement ? which : null;
    pressForStatus(event.currentTarget);
    handler();
  };
  useEffect(() => {
    const which = pressed.current;
    pressed.current = null;
    if (!which) return;
    const [from, to] = which === "previous" ? [previousRef.current, nextRef.current] : [nextRef.current, previousRef.current];
    if (!(from instanceof HTMLButtonElement) || !from.disabled) return;
    if (!(to instanceof HTMLButtonElement) || to.disabled) return;
    // D147: the one rule — focus still on the disabled arrow, or fallen to nowhere.
    if (!isFocusLost(from)) return;
    to.focus();
  }, [hasPrevious, hasNext]);

  return (
    <nav ref={navRef} aria-label={ariaLabel ?? words["aria-label"] ?? "Pagination"} className={[styles.nav, className].filter(Boolean).join(" ")} onBlur={onBlur}>
      <Button
        ref={previousRef}
        variant="ghost"
        size={size}
        disabled={!hasPrevious}
        onClick={(event) => press(event, "previous", onPrevious)}
      >
        <IconChevronLeft size={16} aria-hidden="true" />
        <span>{previousLabel ?? words.previousLabel ?? "Previous"}</span>
      </Button>
      {/* The label is an element, not a text node, so Button's trailing-icon
          inset (`svg:last-child:not(:first-child)`) can tell this chevron from
          a leading one. */}
      <Button
        ref={nextRef}
        variant="ghost"
        size={size}
        disabled={!hasNext}
        onClick={(event) => press(event, "next", onNext)}
      >
        <span>{nextLabel ?? words.nextLabel ?? "Next"}</span>
        <IconChevronRight size={16} aria-hidden="true" />
      </Button>
      {voice.ownRegion && counts && (
        <span className="psi-sr-only" aria-live="polite" aria-atomic="true" data-psi-pagination-status>
          {status}
        </span>
      )}
    </nav>
  );
}
