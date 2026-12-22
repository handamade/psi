import { describe, expect, it } from "vitest";
import { changelogUpgrades, EXCUSED, sectionProblem, upgradeNotes } from "./upgrade-notes.mjs";

const changeset = (body, bump = "minor") => `---\n"@handamade/psi-react": ${bump}\n---\n\n${body}\n`;

describe("upgradeNotes", () => {
  it("reads the list under the marker", () => {
    expect(upgradeNotes("New things. (D1)\n\n**Upgrade notes:**\n\n- `Tag`: one.\n- `Menu`: two.\n")).toEqual([
      "`Tag`: one.",
      "`Menu`: two.",
    ]);
  });

  it("is an empty list for an explicit none", () => {
    for (const none of ["none", "None.", "NONE"]) {
      expect(upgradeNotes(`Text.\n\n**Upgrade notes:** ${none}\n`)).toEqual([]);
    }
  });

  it("is null without the marker, and with nothing under it", () => {
    expect(upgradeNotes("Text.\n\n- `Tag`: not a note.")).toBeNull();
    expect(upgradeNotes("Text.\n\n**Upgrade notes:**\n")).toBeNull();
    expect(upgradeNotes("Text.\n\n**Upgrade notes:** see below\n")).toBeNull();
    expect(upgradeNotes("Text.\n\n**Upgrade notes:**\n\nIn prose.\n")).toBeNull();
  });

  it("does not take a mention of the marker for the section", () => {
    expect(upgradeNotes("Every changeset ends in `**Upgrade notes:** none` or a list.")).toBeNull();
  });

  it("joins a note wrapped over lines, takes either bullet, and reads CRLF", () => {
    expect(upgradeNotes("T.\n\n**Upgrade notes:**\n\n* `Tag`: one\n  and more.\n\n* `Menu`: two.\n")).toEqual([
      "`Tag`: one and more.",
      "`Menu`: two.",
    ]);
    expect(upgradeNotes("T.\r\n\r\n**Upgrade notes:**\r\n\r\n- `Tag`: one.\r\n")).toEqual(["`Tag`: one."]);
  });

  it("joins a wrapped line that is not indented, as Markdown does", () => {
    expect(upgradeNotes("T.\n\n**Upgrade notes:**\n\n- `Tag`: one\nand more.\n- `Menu`: two.\n")).toEqual([
      "`Tag`: one and more.",
      "`Menu`: two.",
    ]);
  });

  it("is null when text follows the list, so no note is lost", () => {
    expect(upgradeNotes("T.\n\n**Upgrade notes:**\n\n- `Tag`: one.\n\nMore prose.\n")).toBeNull();
    expect(upgradeNotes("T.\n\n**Upgrade notes:** none\n\n- `Tag`: one.\n")).toBeNull();
  });
});

describe("sectionProblem", () => {
  it("passes a changeset with a section, and one that bumps nothing", () => {
    expect(sectionProblem({ file: "a.md", text: changeset("T.\n\n**Upgrade notes:** none") })).toBeNull();
    expect(sectionProblem({ file: "a.md", text: "---\n---\n\nDocs only.\n" })).toBeNull();
  });

  it("names the file and shows what to write", () => {
    const problem = sectionProblem({ file: "a.md", text: changeset("Text only.") });
    expect(problem).toContain(".changeset/a.md");
    expect(problem).toContain("**Upgrade notes:** none");
    expect(problem).toContain("- `Tag`:");
    expect(problem).toContain(".changeset/README.md");
  });

  it("is not satisfied by a marker in the front matter's place", () => {
    expect(sectionProblem({ file: "a.md", text: changeset("**Upgrade notes:**") })).toContain("a.md");
  });

  it("excuses by name only the pull requests that were open", () => {
    expect(EXCUSED).toEqual(["d176-messages.md"]);
  });
});

describe("changelogUpgrades", () => {
  // The shape `changeset version` writes: the text nested in a list item.
  const react = `# @handamade/psi-react

## 0.47.0

### Patch Changes

- aaaaaaa: A fix. (D9)

  **Upgrade notes:** none

## 0.46.0

### Minor Changes

- bbbbbbb: Tags. (D1)

  - **New.** A list of its own.

  **Upgrade notes:**

  - \`Tag\`: one.
  - \`Menu\`: two.

- ccccccc: More. (D2)

  **Upgrade notes:**

  - \`Table\`: three.

## 0.45.0

### Minor Changes

- ddddddd: Old. (D0)
`;
  const tokens = `# @handamade/psi-tokens

## 0.47.0

## 0.46.0

### Minor Changes

- bbbbbbb: Tags. (D1)

  **Upgrade notes:**

  - \`Tag\`: one.
  - \`Menu\`: two.

### Patch Changes

- eeeeeee: Ink. (D3)

  **Upgrade notes:**

  - \`Text\`: four.

## 0.45.0
`;

  it("lists each release's notes, newest first, once each", () => {
    expect(changelogUpgrades([react, tokens])).toEqual([
      { version: "0.47.0", notes: [] },
      { version: "0.46.0", notes: ["`Tag`: one.", "`Menu`: two.", "`Table`: three.", "`Text`: four."] },
      { version: "0.45.0", notes: null },
    ]);
  });

  it("reads a changeset that is nothing but its notes, which start on the entry's first line", () => {
    const only = "## 0.46.0\n\n### Patch Changes\n\n- 1a2b3c4: **Upgrade notes:**\n  - `Tag`: one.\n";
    expect(changelogUpgrades([only])).toEqual([{ version: "0.46.0", notes: ["`Tag`: one."] }]);
    const none = "## 0.46.0\n\n### Patch Changes\n\n- 1a2b3c4: **Upgrade notes:** none\n";
    expect(changelogUpgrades([none])).toEqual([{ version: "0.46.0", notes: [] }]);
  });

  it("orders by version, not by text, whichever changelog has the release", () => {
    const versions = changelogUpgrades(["## 0.9.1\n\n## 0.9.0\n", "## 0.10.0\n\n## 0.9.0\n"]).map((u) => u.version);
    expect(versions).toEqual(["0.10.0", "0.9.1", "0.9.0"]);
  });

  it("ignores dependency entries", () => {
    const mcp = "## 0.46.0\n\n### Patch Changes\n\n- Updated dependencies [bbbbbbb]\n  - @handamade/psi-tokens@0.46.0\n";
    expect(changelogUpgrades([mcp])).toEqual([{ version: "0.46.0", notes: null }]);
  });
});
