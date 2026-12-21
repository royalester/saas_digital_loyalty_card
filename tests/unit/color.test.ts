import { expect, it } from "vitest";
import { contrastWithWhite, readableAccent } from "@/lib/color";
it.each(["#ffff00", "#ffffff", "#58bdf0", "#d3202b"])("makes %s readable under white text", (c) => expect(contrastWithWhite(readableAccent(c, "#000000"))).toBeGreaterThanOrEqual(4.5));
it("keeps good colours and ignores bad input", () => {
  expect(readableAccent("#0d5a50", "#000000")).toBe("#0d5a50");
  expect(readableAccent("red;}", "#0d5a50")).toBe("#0d5a50");
});
