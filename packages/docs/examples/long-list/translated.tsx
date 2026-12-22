import { LongList } from "@handamade/psi-react";

const number = new Intl.NumberFormat("pl");
const plural = new Intl.PluralRules("pl");
const more: Partial<Record<Intl.LDMLPluralRule, string>> = {
  one: "kolejny wiersz",
  few: "kolejne wiersze",
};

const rows = Array.from({ length: 1240 }, (_, i) => i + 2);

/** Your words, your plural, your digits: the list says only how many are hidden. */
export default function LongListTranslated() {
  return (
    <LongList
      aria-label="Odrzucone wiersze"
      moreLabel={(hidden) => `Pokaż ${number.format(hidden)} ${more[plural.select(hidden)] ?? "kolejnych wierszy"}`}
      lessLabel="Pokaż mniej"
    >
      {rows.map((row) => (
        <li key={row}>Wiersz {number.format(row)}: brak daty</li>
      ))}
    </LongList>
  );
}
