import { useState } from "react";
import { Button, PsiProvider, RollingFigure, Stack, Text, useAnnouncer, useFormat } from "@handamade/psi-react";

const eur = { kind: "money", currency: "EUR" } as const;

function Basket() {
  const { announce } = useAnnouncer();
  const { format } = useFormat();
  const [total, setTotal] = useState(98000);
  const apply = () => {
    const next = total === 98000 ? 88200 : 98000;
    setTotal(next);
    // The figure says nothing by itself. Say it where the change is made, in a sentence.
    announce(`Total is now ${format(next, eur)}`);
  };
  return (
    <Stack gap={12} align="start">
      <Text size={24} weight="medium">
        <RollingFigure value={total} format={eur} />
      </Text>
      <Button onClick={apply}>{total === 98000 ? "Apply the voucher" : "Remove the voucher"}</Button>
    </Stack>
  );
}

/** A change that a screen reader hears, because the reader asked for it. */
export default function RollingFigureAnnounce() {
  return (
    <PsiProvider formats={{ locale: "en-GB" }}>
      <Basket />
    </PsiProvider>
  );
}
