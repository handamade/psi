import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NumberInput } from "../NumberInput/NumberInput.js";
import { PsiProvider } from "./PsiProvider.js";
import { useFormat } from "./useFormat.js";
import type { Formatter } from "./useFormat.js";
import type { ValueFormat } from "../format/formatValue.js";
import { usePsiWords } from "./words.js";
import type { PsiWords } from "./words.js";

const seen: Formatter[] = [];
function Cell({ value, as }: { value: string | number; as: ValueFormat }) {
  const formatter = useFormat();
  seen.push(formatter);
  return <p data-testid="cell">{formatter.format(value, as)}</p>;
}
const text = () => screen.getByTestId("cell").textContent;

describe("PsiProvider formats (D187)", () => {
  it("useFormat takes them, and works without a provider", () => {
    const { rerender } = render(<Cell value={1.5} as={{ kind: "rate" }} />);
    expect(text()).toMatch(/1.5000/);
    rerender(<PsiProvider formats={{ locale: "de", rate: { decimals: 5 } }}><Cell value={1.5} as={{ kind: "rate" }} /></PsiProvider>);
    expect(text()).toBe("1,50000");
  });

  it("an inner provider adds to the outer one, kind by kind", () => {
    render(
      <PsiProvider formats={{ locale: "de", timeZone: "Asia/Tokyo", count: { notation: "short" }, shortUnits: { thousand: " Tsd.", million: " Mio." } }}>
        <PsiProvider formats={{ count: { decimals: 1 }, timeZone: undefined, shortUnits: { million: " Mill." } }}>
          <Cell value={2_500_000} as={{ kind: "count" }} />
        </PsiProvider>
      </PsiProvider>,
    );
    expect(text()).toBe("2,5 Mill.");
    expect(seen.at(-1)!.formats).toMatchObject({ locale: "de", timeZone: "Asia/Tokyo" });
  });

  it("an inner notation leaves the outer's decimals behind: they were not set for it", () => {
    render(
      <PsiProvider formats={{ locale: "en-GB", money: { decimals: 0 }, count: { decimals: 1 } }}>
        <PsiProvider formats={{ money: { notation: "short" } }}>
          <Cell value={120_000_000_000} as={{ kind: "money", currency: "EUR" }} />
        </PsiProvider>
      </PsiProvider>,
    );
    expect(text()).toBe("€1.20bn");
    expect(seen.at(-1)!.formats.count).toEqual({ decimals: 1 });
  });

  it("the function stays the same while the settings do", () => {
    const formats = { locale: "de" };
    const app = (value: number) => <PsiProvider formats={formats}><Cell value={value} as={{ kind: "count" }} /></PsiProvider>;
    const { rerender } = render(app(1));
    const first = seen.at(-1)!;
    rerender(app(2));
    expect(seen.at(-1)).toBe(first);
  });

  it("NumberInput reads the locale, and its own prop wins", () => {
    render(
      <PsiProvider formats={{ locale: "de" }}>
        <NumberInput aria-label="Theirs" defaultValue="1234.5" />
        <NumberInput aria-label="Own" locale="en" defaultValue="1234.5" />
      </PsiProvider>,
    );
    expect(screen.getByLabelText("Theirs")).toHaveValue("1.234,5");
    expect(screen.getByLabelText("Own")).toHaveValue("1,234.5");
  });
});

it("usePsiWords gives a package outside psi-react the merged words", () => {
  let words!: PsiWords;
  const Read = () => {
    words = usePsiWords();
    return null;
  };
  render(
    <PsiProvider words={{ charts: { emptyLabel: "Keine Daten", tableTabLabel: "Tabelle" } }}>
      <PsiProvider words={{ charts: { emptyLabel: "Leer" } }}><Read /></PsiProvider>
    </PsiProvider>,
  );
  expect(words.charts).toEqual({ emptyLabel: "Leer", tableTabLabel: "Tabelle" });
});
