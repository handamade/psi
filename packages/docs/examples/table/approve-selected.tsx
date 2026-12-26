import { useEffect, useRef, useState } from "react";
import {
  Button,
  Count,
  Stack,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  Tag,
  Toolbar,
} from "@handamade/psi-react";

const PAYOUTS = [
  { id: "p1", vendor: "Aurora", amount: "1,240.00" },
  { id: "p2", vendor: "Birch", amount: "98.50" },
  { id: "p3", vendor: "Cedar", amount: "12,004.25" },
  { id: "p4", vendor: "Dune", amount: "310.00" },
];

/** Stands in for your server. */
const send = (ids: string[]) => new Promise((done) => setTimeout(done, 1500, ids));

export default function TableApproveSelected() {
  const [payouts, setPayouts] = useState(PAYOUTS);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [approving, setApproving] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLTableCaptionElement>(null);
  const focusWasInBar = useRef(false);

  const approve = async () => {
    const ids = [...selected];
    setApproving(true);
    try {
      await send(ids);
    } catch {
      // Say what failed here. The rows stay selected, for another try.
      setApproving(false);
      return;
    }
    // Asked now and not at the press: the reader may have moved on.
    focusWasInBar.current = barRef.current?.contains(document.activeElement) ?? false;
    setApproving(false);
    setPayouts((now) => now.filter((p) => !ids.includes(p.id)));
    setSelected((now) => new Set([...now].filter((id) => !ids.includes(id))));
  };

  useEffect(() => {
    if (!focusWasInBar.current) return;
    focusWasInBar.current = false;
    // A row chosen in the meantime keeps the bar, and the focus in it.
    if (!barRef.current) captionRef.current?.focus();
  }, [selected]);

  return (
    <Stack gap={12}>
      {selected.size > 0 && (
        <Toolbar ref={barRef} gap={12} aria-label="Selected payouts">
          <Tag variant="accent" subtle>{`${selected.size} selected`}</Tag>
          <Button variant="accent" busy={approving} onClick={approve}>
            Approve selected
          </Button>
        </Toolbar>
      )}
      <Table selectable selected={selected} onSelectionChange={setSelected}>
        <TableCaption ref={captionRef} tabIndex={-1} count={<Count value={payouts.length} />}>
          Payouts to approve
        </TableCaption>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Vendor</TableHeaderCell>
            <TableHeaderCell numeric>Amount</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {payouts.map((p) => (
            <TableRow key={p.id} rowId={p.id}>
              <TableCell rowHeader>{p.vendor}</TableCell>
              <TableCell numeric>{p.amount}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Stack>
  );
}
