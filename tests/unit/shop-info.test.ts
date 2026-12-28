import { describe, expect, it } from "vitest";
import { reminderOf, reminderText } from "@/config/reminders";
import { clock, isOpen, type Hours } from "@/config/shop-info";

const at = (s: string) => new Date(`${s}+08:00`); // 2026-12-28 is a Monday
describe("opening hours", () => {
  const hours: Hours = { mon: ["08:00", "20:00"], fri: ["18:00", "02:00"], sun: ["00:00", "00:00"] };
  it("follows Manila time, past midnight, and all day", () => {
    const open = ["2026-12-28T08:00", "2026-12-28T19:59", "2027-01-01T23:00", "2027-01-02T01:59", "2027-01-03T00:00", "2027-01-03T23:59"];
    const shut = ["2026-12-28T07:59", "2026-12-28T20:00", "2026-12-29T12:00", "2027-01-01T17:59", "2027-01-02T02:00"];
    expect(open.map((x) => isOpen(hours, at(x)))).toEqual(open.map(() => true));
    expect(shut.map((x) => isOpen(hours, at(x)))).toEqual(shut.map(() => false));
  });
  it("reads as a 12-hour clock", () => expect(["00:00", "08:05", "12:00", "20:30"].map(clock)).toEqual(["12:00 AM", "8:05 AM", "12:00 PM", "8:30 PM"]));
});
it("fills in the reminder message with the first name only", () => {
  expect(reminderText("Hi {name}, from {shop}. {other}", "Ana Reyes", "Labada $& Co")).toBe("Hi Ana, from Labada $& Co. {other}");
  expect(reminderOf({})).toMatchObject({ on: true, days: 14 });
});
