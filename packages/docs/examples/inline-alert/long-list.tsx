import { InlineAlert, LongList } from "@handamade/psi-react";

const refused = Array.from({ length: 40 }, (_, i) => ({ row: 3 * i + 2, id: `INV-${20410 + 7 * i}` }));

/** The count is in the title. The list starts as its first item. */
export default function InlineAlertLongList() {
  return (
    <InlineAlert variant="danger" title={`${refused.length} of 300 invoices were not imported`}>
      <p>Each number below is already in use. Correct the file and upload it again.</p>
      <LongList aria-label="Invoices not imported">
        {refused.map(({ row, id }) => (
          <li key={id}>
            Row {row}: {id}
          </li>
        ))}
      </LongList>
    </InlineAlert>
  );
}
