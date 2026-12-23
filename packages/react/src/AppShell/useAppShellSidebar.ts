import { useCallback, useState } from "react";
import { useNarrow } from "./useNarrow.js";

export interface UseAppShellSidebarOptions {
  /** Whether the sidebar starts open in a window of `md` (960px) or wider. In a
   * narrower one it always starts closed. @default true */
  defaultOpen?: boolean;
}

export interface AppShellSidebarState {
  /** For `AppShell`'s `sidebarOpen`. `undefined` while the sidebar is open in a
   * wide window, which lets the CSS keep it off a phone's first paint. */
  sidebarOpen: boolean | undefined;
  /** For `AppShell`'s `onSidebarOpenChange`. Call it to open or close the
   * sidebar from anywhere else. */
  onSidebarOpenChange: (open: boolean) => void;
  /** Whether the sidebar is open: the toggle's `aria-expanded`. */
  expanded: boolean;
  /** Open a closed sidebar, close an open one: the toggle's `onClick`. */
  toggle: () => void;
}

/** The state behind an `AppShell`'s sidebar and its toggle (D188). In a wide
 * window the sidebar starts open and the user's choice is kept. In one narrower
 * than `md` (960px) it starts closed, and it closes again whenever the window
 * becomes narrow, so a resize never puts it over the page. Nothing is stored
 * between visits.
 *
 * Call it in the component that renders the shell, and give both the shell and
 * the toggle what it returns. */
export function useAppShellSidebar({ defaultOpen = true }: UseAppShellSidebarOptions = {}): AppShellSidebarState {
  const narrow = useNarrow();
  // Two answers: what a user picks on a phone says nothing about a desktop.
  const [wideOpen, setWideOpen] = useState(defaultOpen);
  const [narrowOpen, setNarrowOpen] = useState(false);
  const [wasNarrow, setWasNarrow] = useState(narrow);
  // During render, not in an effect: an effect would show the old answer first.
  if (wasNarrow !== narrow) {
    setWasNarrow(narrow);
    setNarrowOpen(false);
  }
  const expanded = narrow ? narrowOpen : wideOpen;
  const onSidebarOpenChange = useCallback(
    (open: boolean) => (narrow ? setNarrowOpen(open) : setWideOpen(open)),
    [narrow],
  );
  const toggle = useCallback(() => onSidebarOpenChange(!expanded), [onSidebarOpenChange, expanded]);
  return { sidebarOpen: expanded && !narrow ? undefined : expanded, onSidebarOpenChange, expanded, toggle };
}
