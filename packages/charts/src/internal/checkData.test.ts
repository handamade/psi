import { describe, expect, it } from "vitest";
import { checkData } from "./checkData";

describe("checkData (D187)", () => {
  it("names a time that cannot be read, with its column and row", () => {
    const data = { columns: [{ key: "at", kind: "time" as const }], rows: [{ at: null }, { at: "2026-03-02T09:00Z" }, { at: "9 o'clock" }, { at: "later" }] };
    expect(checkData(data, ["at"])).toEqual([{ once: "time at", text: expect.stringMatching(/"9 o'clock" in time column "at", row 2, cannot be read/) }]);
    expect(checkData(data, [])).toEqual([]);
  });
  it("names a key two columns share", () => {
    expect(checkData({ columns: [{ key: "a", kind: "count" }, { key: "a", kind: "rate" }], rows: [] }, [])).toEqual([expect.stringMatching(/two columns have the key "a"/)]);
  });
});
