import { DescriptionItem, DescriptionList, PsiProvider, useFormat } from "@handamade/psi-react";
import type { PsiFormats } from "@handamade/psi-react";

/** Set once, outside the component, for every number and date below. */
const formats: PsiFormats = { locale: "de-DE", timeZone: "Europe/Berlin", rate: { decimals: 5 } };

function Order() {
  const { format } = useFormat();
  return (
    <DescriptionList>
      <DescriptionItem term="Kurs">{format(1.0845, { kind: "rate" })}</DescriptionItem>
      <DescriptionItem term="Betrag">{format(123450, { kind: "money", currency: "EUR" })}</DescriptionItem>
      <DescriptionItem term="Ausgeführt">{format("2026-03-02T14:05:09Z", { kind: "time" })}</DescriptionItem>
    </DescriptionList>
  );
}

export default function PsiProviderFormats() {
  return (
    <PsiProvider formats={formats}>
      <Order />
    </PsiProvider>
  );
}
