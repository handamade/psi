import { describe, expect, it } from "vitest";
import { changelogMd, entryAnchor } from "../lib/changelog";

describe("changelogMd", () => {
  it("one heading per entry, newest first, with date and body", () => {
    const md = changelogMd([
      { date: "2026-11-17", tag: "release", title: "0.34.0 — a Combobox", body: "Body one." },
      { date: "2026-11-16", tag: "release", title: "0.33.0 — a pager", body: "Body two." },
    ]);
    expect(md.startsWith("# Changelog\n")).toBe(true);
    expect(md.indexOf("## 0.34.0 — a Combobox")).toBeLessThan(md.indexOf("## 0.33.0 — a pager"));
    expect(md).toContain("2026-11-17");
  });

  it("puts an entry's links on one line, in order, with same-origin paths made absolute (D150)", () => {
    const md = changelogMd([
      {
        date: "2026-11-30",
        tag: "release",
        title: "0.40.0 — x",
        body: "Body.",
        links: [
          { label: "Dialog", href: "/docs/components/dialog/" },
          { label: "npm", href: "https://www.npmjs.com/package/@handamade/psi-react" },
        ],
      },
    ]);
    expect(md).toContain(
      "Body.\n\n[Dialog](https://psi.kurkin.de/docs/components/dialog/) · [npm](https://www.npmjs.com/package/@handamade/psi-react)\n",
    );
  });

  it("adds no link line for an entry with an empty list", () => {
    const md = changelogMd([{ date: "2026-11-30", tag: "release", title: "0.40.0 — x", body: "Body.", links: [] }]);
    expect(md).toBe("# Changelog\n\nEvery Psi release, newest first.\n\n## 0.40.0 — x\n\n2026-11-30 · release\n\nBody.\n");
  });
});

describe("entryAnchor", () => {
  it("uses the version for a release and a slug of the title otherwise, so no two anchors collide", () => {
    expect(entryAnchor("0.34.0 — a Combobox")).toBe("0-34-0");
    expect(entryAnchor("Psi 0.5.0 — Field, Dialog, and slot contracts")).toBe("psi-0-5-0-field-dialog-and-slot-contracts");
    expect(entryAnchor("The system has a name: Psi (Ψ)")).toBe("the-system-has-a-name-psi");
    expect(entryAnchor("The system has a name: Psi (Ψ)")).not.toBe(entryAnchor("The design system gets a public home"));
  });
});
