import { useEffect, useRef, useState } from "react";
import { Button, IconChevronDown, IconDownload, InlineAlert, Menu, MenuItem, Stack, Toolbar } from "@handamade/psi-react";

/** One export at a time. `onExport` makes and saves the file; when it cannot,
 * it rejects with the words to show. */
export function useExport(onExport: (format: string) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // The trigger is disabled while the file is made, so it cannot keep focus.
  // Give it back, unless the person has moved on. After a quick export focus
  // is still on the closed menu's item, about to be lost.
  useEffect(() => {
    if (!busy) return;
    return () => {
      const { activeElement, body } = document;
      if (activeElement === null || activeElement === body || menuRef.current?.contains(activeElement)) {
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
  }, [busy]);

  const start = async (format: string) => {
    setRefusal(null);
    setBusy(true);
    try {
      await onExport(format);
    } catch (reason) {
      setRefusal(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };
  const dismiss = () => {
    setRefusal(null);
    triggerRef.current?.focus();
  };
  return { busy, refusal, triggerRef, menuRef, start, dismiss };
}

export function ExportMenu({ formats, exporting }: {
  formats: string[];
  exporting: ReturnType<typeof useExport>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Menu
      ref={exporting.menuRef}
      open={open}
      onClose={() => setOpen(false)}
      aria-label="Export"
      trigger={
        <Button
          ref={exporting.triggerRef}
          variant="neutral"
          disabled={exporting.busy}
          aria-busy={exporting.busy}
          onClick={() => setOpen(!open)}
        >
          <IconDownload />
          Export
          <IconChevronDown />
        </Button>
      }
    >
      {formats.map((format) => (
        <MenuItem key={format} onSelect={() => void exporting.start(format)}>
          {format}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** Goes under the row that holds the menu, not inside it. */
export function ExportRefusal({ exporting }: { exporting: ReturnType<typeof useExport> }) {
  if (exporting.refusal === null) return null;
  return (
    <InlineAlert
      variant="danger"
      role="alert"
      action={
        <Button variant="ghost" onClick={exporting.dismiss}>
          Dismiss
        </Button>
      }
    >
      {exporting.refusal}
    </InlineAlert>
  );
}

export function ExportMenuPattern({ formats, onExport }: {
  formats: string[];
  onExport: (format: string) => Promise<void>;
}) {
  const exporting = useExport(onExport);
  return (
    <Stack gap={8}>
      <Toolbar>
        <ExportMenu formats={formats} exporting={exporting} />
      </Toolbar>
      <ExportRefusal exporting={exporting} />
    </Stack>
  );
}
