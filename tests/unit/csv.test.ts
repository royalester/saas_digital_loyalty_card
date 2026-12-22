import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";

describe("csv", () => {
  it("quotes commas, quotes and line breaks, and starts with a byte-order mark for Excel", () => {
    expect(toCsv([["Name", "Note"], ["Peña, Ana", 'say "hi"'], ["Line\nbreak", null]])).toBe('\uFEFFName,Note\r\n"Peña, Ana","say ""hi"""\r\n"Line\nbreak",\r\n');
  });
  it.each(["=HYPERLINK(\"http://x\")", "+639175550100", "-2+3", "@SUM(A1)", "\tcmd"])("turns %j into plain text", (name) => {
    expect(toCsv([[name]]).slice(1)).toMatch(/^"?'/);
  });
  it("leaves numbers alone, even negative ones", () => expect(toCsv([[-3, 12]])).toBe("\uFEFF-3,12\r\n"));
});
