import { useState } from "react";
import type { ReactElement } from "react";
import { fireEvent, act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Banner } from "../Banner/Banner.js";
import { Button } from "../Button/Button.js";
import { IconButton } from "../IconButton/IconButton.js";
import { Spinner } from "../Spinner/Spinner.js";
import { Calendar } from "../Calendar/Calendar.js";
import { Combobox } from "../Combobox/Combobox.js";
import { CopyButton } from "../CopyButton/CopyButton.js";
import { CursorPagination } from "../CursorPagination/CursorPagination.js";
import { DatePicker } from "../DatePicker/DatePicker.js";
import { DateRangePicker } from "../DatePicker/DateRangePicker.js";
import { DescriptionItem } from "../DescriptionList/DescriptionItem.js";
import { Dialog } from "../Dialog/Dialog.js";
import { FileInput } from "../FileInput/FileInput.js";
import { InlineAlert } from "../InlineAlert/InlineAlert.js";
import { LongList } from "../LongList/LongList.js";
import { Meter } from "../Meter/Meter.js";
import { Pagination } from "../Pagination/Pagination.js";
import { Select } from "../Select/Select.js";
import { Split } from "../Split/Split.js";
import { SplitPane } from "../Split/SplitPane.js";
import { StatusTag } from "../StatusTag/StatusTag.js";
import { Table } from "../Table/Table.js";
import { TableBody } from "../Table/TableBody.js";
import { TableCell } from "../Table/TableCell.js";
import { TableHead } from "../Table/TableHead.js";
import { TableHeaderCell } from "../Table/TableHeaderCell.js";
import { TableRow } from "../Table/TableRow.js";
import { Tag } from "../Tag/Tag.js";
import { Text } from "../Text/Text.js";
import { Textarea } from "../Textarea/Textarea.js";
import { Toast } from "../Toast/Toast.js";
import { ToastProvider } from "../Toast/ToastProvider.js";
import { ToastRegion } from "../Toast/ToastRegion.js";
import { useToast } from "../Toast/useToast.js";
import type { ToastHandle } from "../Toast/useToast.js";
import { PsiProvider } from "./PsiProvider.js";
import type { PsiWords } from "./words.js";

const words: PsiWords = {
  struck: "Nicht mehr aktuell:",
  status: { success: "Erfolg:", warning: "Warnung:", danger: "Fehler:" },
  Banner: { dismissLabel: "Banner schließen" },
  Combobox: {
    clearLabel: "Leeren",
    toggleLabel: "Optionen zeigen",
    removeLabel: (label) => `${label} entfernen`,
    emptyMessage: "Keine Treffer",
    noOptionsMessage: "Keine Optionen",
    loadingMessage: "Lädt…",
    resultsLabel: (count) => `${count} Ergebnisse`,
  },
  CopyButton: { label: "Kopieren" },
  CursorPagination: { previousLabel: "Zurück", nextLabel: "Weiter", pageMessage: (page) => `Seite ${page}`, "aria-label": "Seiten" },
  Calendar: { previousLabel: "Voriger Monat", nextLabel: "Nächster Monat" },
  DatePicker: { openLabel: "Datum wählen", clearLabel: "Datum leeren" },
  DateRangePicker: { openLabel: "Zeitraum wählen", clearLabel: "Zeitraum leeren", startLabel: "Von", endLabel: "Bis" },
  Dialog: { dismissLabel: "Dialog schließen" },
  FileInput: { chooseText: "Datei wählen", changeText: "Ändern", emptyText: "Keine Datei" },
  LongList: { moreLabel: (hidden) => `${hidden} weitere zeigen`, lessLabel: "Weniger zeigen" },
  Meter: { valueText: (value, max) => `${value} von ${max}` },
  Pagination: { previousLabel: "Vorige Seite", nextLabel: "Nächste Seite", pageMessage: (page, count) => `Seite ${page} von ${count}`, rangeLabel: ({ from, to, total }) => `${from} bis ${to} von ${total}`, firstLabel: "Erste Seite", lastLabel: "Letzte Seite", goToLabel: "Gehe zu", goToSubmitLabel: "Los", "aria-label": "Seiten" },
  Select: { loadingMessage: "Lädt…", loadedMessage: "Geladen" },
  Split: { collapsedText: "Eingeklappt", valueText: (size) => `${size} Prozent` },
  Table: { selectAllLabel: "Alle Zeilen wählen", selectRowLabel: "Zeile wählen" },
  Tag: { removeLabel: "Entfernen:" },
  Textarea: { counterLabel: (length, max) => `${length} von ${max} Zeichen` },
  Toast: { dismissLabel: "Meldung schließen" },
  ToastRegion: { "aria-label": "Meldungen" },
};

const noop = () => {};
const html = () => document.body.innerHTML;
const two = [{ value: "p", label: "Paris" }, { value: "r", label: "Rom" }];
const list = (props = {}) => <LongList aria-label="Rows" {...props}><li>1</li><li>2</li><li>3</li></LongList>;
const table = (props = {}) => (
  <Table aria-label="Rows" selectable onSelectionChange={noop} {...props}>
    <TableHead><TableRow><TableHeaderCell>Name</TableHeaderCell></TableRow></TableHead>
    <TableBody><TableRow rowId="1"><TableCell>One</TableCell></TableRow></TableBody>
  </Table>
);

/** The component, what the provider makes it say, and the same with its own prop. */
const cases: [string, ReactElement, string[], ReactElement, string[]][] = [
  ["Tag, struck", <Tag struck>A</Tag>, ["Nicht mehr aktuell:"], <Tag struck struckLabel="Own">A</Tag>, ["Own"]],
  ["StatusTag, struck", <StatusTag status="success" struck>A</StatusTag>, ["Nicht mehr aktuell:"], <StatusTag status="success" struck struckLabel="Own">A</StatusTag>, ["Own"]],
  ["Text, struck", <Text struck>A</Text>, ["Nicht mehr aktuell:"], <Text struck struckLabel="Own">A</Text>, ["Own"]],
  ["DescriptionItem, struck", <DescriptionItem term="T" struck>A</DescriptionItem>, ["Nicht mehr aktuell:"], <DescriptionItem term="T" struck struckLabel="Own">A</DescriptionItem>, ["Own"]],
  ["TableCell, struck", <Table aria-label="T"><TableBody><TableRow><TableCell struck>A</TableCell></TableRow></TableBody></Table>, ["Nicht mehr aktuell:"], <Table aria-label="T"><TableBody><TableRow><TableCell struck struckLabel="Own">A</TableCell></TableRow></TableBody></Table>, ["Own"]],
  ["Tag, dismiss", <Tag onDismiss={noop}>A</Tag>, ['aria-label="Entfernen:"'], <Tag onDismiss={noop} dismissLabel="Own">A</Tag>, ['aria-label="Own"']],
  ["Banner", <Banner variant="success" onDismiss={noop}>A</Banner>, ["Erfolg:", "Banner schließen"], <Banner variant="success" onDismiss={noop} statusLabel="Own" dismissLabel="Own X">A</Banner>, ["Own", "Own X"]],
  ["InlineAlert", <InlineAlert variant="warning">A</InlineAlert>, ["Warnung:"], <InlineAlert variant="warning" statusLabel="Own">A</InlineAlert>, ["Own"]],
  ["Toast", <Toast variant="danger" onDismiss={noop}>A</Toast>, ["Fehler:", "Meldung schließen"], <Toast variant="danger" onDismiss={noop} statusLabel="Own" dismissLabel="Own X">A</Toast>, ["Own", "Own X"]],
  ["ToastRegion", <ToastRegion>{null}</ToastRegion>, ['aria-label="Meldungen"'], <ToastRegion aria-label="Own">{null}</ToastRegion>, ['aria-label="Own"']],
  ["Dialog", <Dialog open onClose={noop} title="T">A</Dialog>, ["Dialog schließen"], <Dialog open onClose={noop} title="T" dismissLabel="Own">A</Dialog>, ["Own"]],
  ["CopyButton", <CopyButton value="1" />, ["Kopieren"], <CopyButton value="1" label="Own" />, ["Own"]],
  ["LongList", list(), ["2 weitere zeigen"], list({ moreLabel: () => "Own" }), ["Own"]],
  ["Meter", <Meter label="Budget" value={3} max={5} />, ["3 von 5"], <Meter label="Budget" value={3} max={5} valueText="Own" />, ["Own"]],
  ["Textarea", <Textarea aria-label="Note" maxLength={9} />, ["0 von 9 Zeichen"], <Textarea aria-label="Note" maxLength={9} counterLabel={() => "Own"} />, ["Own"]],
  ["Select", <Select aria-label="Plan" loading />, ["Lädt…"], <Select aria-label="Plan" loading loadingMessage="Own" />, ["Own"]],
  ["FileInput", <FileInput aria-label="File" />, ["Datei wählen", "Keine Datei"], <FileInput aria-label="File" chooseText="Own" emptyText="Own too" />, ["Own", "Own too"]],
  ["FileInput, chosen", <FileInput aria-label="File" file={new File([], "a.csv")} onFileChange={noop} />, ["Ändern"], <FileInput aria-label="File" file={new File([], "a.csv")} onFileChange={noop} changeText="Own" />, ["Own"]],
  [
    "Pagination",
    <Pagination page={2} pageCount={3} onPageChange={noop} />,
    ['aria-label="Seiten"', "Vorige Seite", "Nächste Seite"],
    <Pagination page={2} pageCount={3} onPageChange={noop} aria-label="Own" previousLabel="Own P" nextLabel="Own N" />,
    ['aria-label="Own"', "Own P", "Own N"],
  ],
  [
    "CursorPagination",
    <CursorPagination hasPrevious hasNext onPrevious={noop} onNext={noop} />,
    ['aria-label="Seiten"', "Zurück", "Weiter"],
    <CursorPagination hasPrevious hasNext onPrevious={noop} onNext={noop} aria-label="Own" previousLabel="Own P" nextLabel="Own N" />,
    ['aria-label="Own"', "Own P", "Own N"],
  ],
  ["Calendar", <Calendar />, ["Voriger Monat", "Nächster Monat"], <Calendar previousLabel="Own P" nextLabel="Own N" />, ["Own P", "Own N"]],
  ["DatePicker", <DatePicker clearable />, ["Datum wählen", "Datum leeren"], <DatePicker clearable openLabel="Own" clearLabel="Own C" />, ["Own", "Own C"]],
  [
    "DateRangePicker",
    <DateRangePicker clearable />,
    ["Zeitraum wählen", "Zeitraum leeren", "Von", "Bis"],
    <DateRangePicker clearable openLabel="Own" clearLabel="Own C" startLabel="Own S" endLabel="Own E" />,
    ["Own", "Own C", "Own S", "Own E"],
  ],
  ["Table", table(), ["Alle Zeilen wählen", "Zeile wählen 1"], table({ selectAllLabel: "Own", selectRowLabel: "Own row" }), ["Own", "Own row 1"]],
  [
    "Combobox",
    <Combobox aria-label="City" multiple clearable options={two} defaultValue={["p"]} />,
    ["Leeren", "Optionen zeigen", "Paris entfernen"],
    <Combobox aria-label="City" multiple clearable options={two} defaultValue={["p"]} clearLabel="Own" toggleLabel="Own T" removeLabel={() => "Own R"} />,
    ["Own", "Own T", "Own R"],
  ],
];

describe("the pager's parts (D200)", () => {
  const parts = { itemCount: 120, pageSize: 50, firstAndLast: true, goToPage: true };
  const said = ["51 bis 100 von 120", "Erste Seite", "Letzte Seite", "Gehe zu", "Los"];

  it("take the provider's words, and their own props before them", () => {
    const { unmount } = render(<PsiProvider words={words}><Pagination page={2} pageCount={3} onPageChange={noop} {...parts} /></PsiProvider>);
    for (const word of said) expect(html()).toContain(word);
    unmount();
    render(
      <PsiProvider words={words}>
        <Pagination page={2} pageCount={3} onPageChange={noop} {...parts} rangeLabel={() => "Own range"} firstLabel="Own F" lastLabel="Own L" goToLabel="Own G" goToSubmitLabel="Own S" />
      </PsiProvider>,
    );
    for (const word of said) expect(html()).not.toContain(word);
    for (const word of ["Own range", "Own F", "Own L", "Own G", "Own S"]) expect(html()).toContain(word);
  });
});

describe("words on PsiProvider (D180)", () => {
  it.each(cases)("%s: the provider's word, and its own prop before it", (_name, plain, expected, own, ownWords) => {
    const { unmount } = render(<PsiProvider words={words}>{plain}</PsiProvider>);
    for (const word of expected) expect(html()).toContain(word);
    unmount();
    render(<PsiProvider words={words}>{own}</PsiProvider>);
    for (const word of ownWords) expect(html()).toContain(word);
    for (const word of expected) expect(html()).not.toContain(word);
  });

  it("null drops a word, and undefined keeps the default", () => {
    render(
      <PsiProvider words={{ struck: null, status: { danger: null, warning: undefined } }}>
        <Tag struck>A</Tag>
        <Banner variant="danger">B</Banner>
        <Banner variant="warning">C</Banner>
      </PsiProvider>,
    );
    expect(document.querySelectorAll("[data-psi-tag] .psi-sr-only")).toHaveLength(0);
    expect(html()).not.toContain("Error:");
    expect(html()).toContain("Warning:");
  });

  it("a provider inside another lays its words over the outer ones", () => {
    render(
      <PsiProvider words={{ struck: "Alt:", Combobox: { clearLabel: "Leeren" } }}>
        <PsiProvider words={{ Combobox: { toggleLabel: "Zeigen" } }}>
          <Tag struck>A</Tag>
          <Combobox aria-label="City" clearable options={two} defaultValue="p" />
        </PsiProvider>
      </PsiProvider>,
    );
    for (const word of ["Alt:", "Leeren", "Zeigen"]) expect(html()).toContain(word);
  });

  it("Combobox's messages: no options, no match, loading and the count", async () => {
    const user = userEvent.setup();
    const at = (props = {}) => <PsiProvider words={words}><Combobox aria-label="City" options={[]} {...props} /></PsiProvider>;
    const { rerender } = render(at());
    await user.click(screen.getByRole("button", { name: "Optionen zeigen" }));
    const status = () => document.querySelector("[data-psi-combobox-status]")?.textContent;
    expect(status()).toBe("Keine Optionen");
    // The prop alone still stands in for the empty list too.
    rerender(at({ emptyMessage: "Own" }));
    expect(status()).toBe("Own");
    rerender(at({ loading: true }));
    expect(status()).toBe("Lädt…");
    rerender(at());
    await user.type(screen.getByRole("combobox"), "x");
    expect(status()).toBe("Keine Treffer");
  });

  it("LongList's second word, once open", async () => {
    render(<PsiProvider words={words}>{list()}</PsiProvider>);
    await userEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveTextContent("Weniger zeigen");
  });

  it("null leaves out a Combobox message, as on the prop", () => {
    const silent = { Combobox: { noOptionsMessage: null, emptyMessage: null, loadingMessage: null } };
    const at = (loading: boolean) => <PsiProvider words={silent}><Combobox aria-label="City" options={[]} loading={loading} /></PsiProvider>;
    const { rerender } = render(at(false));
    fireEvent.click(screen.getByRole("button", { name: "Show options" }));
    expect(html()).not.toContain("No options");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "x" } });
    expect(html()).not.toContain("No matches");
    rerender(at(true));
    expect(html()).not.toContain("Loading");
  });

  it.each([
    ["the provider's word", {}, "Seite 2 von 9", "Seite 2"],
    ["its own prop before it", { pageMessage: (page: number) => `Own ${page}` }, "Own 2", "Own 2"],
  ])("the line a pager says: %s", (_name, props, numbered, cursor) => {
    // `announce` gives each a region of its own to read.
    function Pages() {
      const [page, setPage] = useState(1);
      const [at, setAt] = useState(1);
      return (
        <PsiProvider words={words}>
          <Pagination announce page={page} pageCount={9} onPageChange={setPage} {...props} />
          <CursorPagination announce page={at} hasPrevious={at > 1} hasNext onPrevious={noop} onNext={() => setAt(at + 1)} {...props} />
        </PsiProvider>
      );
    }
    render(<Pages />);
    for (const [name, line] of [["Nächste Seite", numbered], ["Weiter", cursor]] as const) {
      const arrow = screen.getByRole("button", { name });
      act(() => arrow.focus());
      fireEvent.click(arrow);
      expect(arrow.closest("nav")!.querySelector("[aria-live]")).toHaveTextContent(line);
    }
  });

  it("a Split, whose own valueText wins; collapsedText comes before the provider's valueText (D192)", () => {
    const split = (size: number, props = {}, own: PsiWords = words) => (
      <PsiProvider words={own}>
        <Split orientation="horizontal" label="Sizes" size={size} onSizeChange={noop} {...props}><SplitPane collapsible>A</SplitPane><SplitPane>B</SplitPane></Split>
      </PsiProvider>
    );
    const said = () => screen.getByRole("separator").getAttribute("aria-valuetext");
    const { rerender } = render(split(0));
    expect(said()).toBe("Eingeklappt");
    rerender(split(40));
    expect(said()).toBe("40 Prozent");
    rerender(split(0, { valueText: () => "Own" }));
    expect(said()).toBe("Own");
    rerender(split(0, {}, { Split: { valueText: (size, collapsed) => `${size} ${collapsed}` } }));
    expect(said()).toBe("0 first");
    rerender(split(40, {}, { Split: { collapsedText: "Zu" } }));
    expect(said()).toBe("40%");
  });

  it("the toasts of a ToastProvider, whose own dismissLabel wins", () => {
    let toast!: ToastHandle;
    const Grab = () => {
      toast = useToast();
      return null;
    };
    const { rerender } = render(<PsiProvider words={words}><ToastProvider><Grab /></ToastProvider></PsiProvider>);
    act(() => void toast.show({ variant: "danger", message: "A" }));
    expect(html()).toContain("Fehler:");
    expect(html()).toContain("Meldung schließen");
    rerender(<PsiProvider words={words}><ToastProvider dismissLabel="Own"><Grab /></ToastProvider></PsiProvider>);
    expect(html()).toContain('aria-label="Own"');
  });
});

describe("the word for work in progress (D184)", () => {
  const all = (busy?: string | null) => (
    <PsiProvider words={{ busy }}>
      <Button busy>Save</Button>
      <IconButton busy aria-label="Refresh"><svg /></IconButton>
      <Spinner announce={false} />
    </PsiProvider>
  );

  it("serves a busy Button and IconButton and a Spinner", () => {
    render(all("Läuft"));
    for (const name of ["Save", "Refresh"]) expect(screen.getByRole("button", { name })).toHaveAccessibleDescription("Läuft");
    expect(document.querySelector("[data-psi-spinner]")).toHaveTextContent("Läuft");
  });

  it("null drops the description; a Spinner keeps a text", () => {
    render(all(null));
    expect(screen.getByRole("button", { name: "Save" })).not.toHaveAttribute("aria-describedby");
    expect(document.querySelector("[data-psi-spinner]")).toHaveTextContent("In progress");
  });
});
