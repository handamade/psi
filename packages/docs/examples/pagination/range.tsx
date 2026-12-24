import { useState } from "react";
import { Pagination } from "@handamade/psi-react";

export default function PaginationRange() {
  const [page, setPage] = useState(3);
  const [busy, setBusy] = useState(false);

  const load = (next: number) => {
    setBusy(true);
    // Your request goes here.
    setTimeout(() => {
      setPage(next);
      setBusy(false);
    }, 600);
  };

  return (
    <Pagination
      aria-label="Invoice pages"
      page={page}
      pageCount={25}
      itemCount={1234}
      pageSize={50}
      firstAndLast
      goToPage
      busy={busy}
      onPageChange={load}
    />
  );
}
