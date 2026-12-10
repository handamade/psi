import { useEffect, useState } from "react";
import { Split, SplitPane, Text } from "@handamade/psi-react";

const KEY = "invoices.split";

/** Psi stores nothing: keep the size yourself. */
export default function SplitKeptSize() {
  const [size, setSize] = useState(55);
  // Read after mount, so the server render and the first client render agree.
  useEffect(() => {
    const kept = Number(localStorage.getItem(KEY));
    if (kept) setSize(kept);
  }, []);
  return (
    <div style={{ blockSize: 240 }}>
      <Split
        orientation="horizontal"
        label="Resize invoices and notes"
        size={size}
        onSizeChange={(next) => {
          setSize(next);
          localStorage.setItem(KEY, String(next));
        }}
      >
        <SplitPane label="Invoices"><Text>Invoices</Text></SplitPane>
        <SplitPane label="Notes"><Text>Notes</Text></SplitPane>
      </Split>
    </div>
  );
}
