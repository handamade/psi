import { InlineAlert, ScrollRegion } from "@handamade/psi-react";

const refused = Array.from({ length: 40 }, (_, i) => ({ row: 3 * i + 2, id: `INV-${20410 + 7 * i}` }));

/** The count stays in view; only the list scrolls. */
export default function InlineAlertLongList() {
  return (
    <InlineAlert variant="danger" title={`${refused.length} of 300 invoices were not imported`}>
      <p>Each number below is already in use. Correct the file and upload it again.</p>
      <ScrollRegion aria-label="Invoices not imported">
        <ul className="psi-m-0">
          {refused.map(({ row, id }) => (
            <li key={id}>
              Row {row}: {id}
            </li>
          ))}
        </ul>
      </ScrollRegion>
    </InlineAlert>
  );
}
