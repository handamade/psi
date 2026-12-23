import { useId, useLayoutEffect, useState } from "react";
import { Split, SplitPane, Text } from "@handamade/psi-react";

const KEY = "invoices.split";

/** Psi stores nothing: keep the size yourself. */
export default function SplitKeptSize() {
  const invoices = useId();
  const notes = useId();
  // null until the stored size is read, which is before the browser paints. The
  // split is invisible until then: a page rendered on a server would show the
  // default first, then jump. An app that renders only in the browser can read
  // the size in useState instead.
  const [size, setSize] = useState<number | null>(null);
  useLayoutEffect(() => {
    const kept = localStorage.getItem(KEY);
    setSize(kept === null ? 55 : Number(kept));
  }, []);
  return (
    <div style={{ blockSize: 240, visibility: size === null ? "hidden" : undefined }}>
      <Split
        orientation="horizontal"
        label="Resize invoices and notes"
        size={size ?? 55}
        onSizeChange={(next) => {
          setSize(next);
          localStorage.setItem(KEY, String(next));
        }}
      >
        <SplitPane aria-labelledby={invoices}>
          <Text as="h3" id={invoices} weight="medium">Invoices</Text>
        </SplitPane>
        <SplitPane aria-labelledby={notes}>
          <Text as="h3" id={notes} weight="medium">Notes</Text>
        </SplitPane>
      </Split>
    </div>
  );
}
