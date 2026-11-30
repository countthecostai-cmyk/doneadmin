import { describe, expect, it } from "vitest";
import { businessDaysSince, centsToDollars } from "./vetting";

describe("businessDaysSince", () => {
  it("skips weekends", () => {
    // Fri Nov 27 2026 -> Mon Nov 30 2026 is one business day.
    expect(businessDaysSince(new Date("2026-11-27T15:00:00Z"), new Date("2026-11-30T09:00:00Z"))).toBe(1);
    // Mon -> next Mon is five.
    expect(businessDaysSince(new Date("2026-11-30T00:00:00Z"), new Date("2026-12-07T00:00:00Z"))).toBe(5);
  });

  it("is zero on the same day", () => {
    expect(businessDaysSince(new Date("2026-11-30T01:00:00Z"), new Date("2026-11-30T23:00:00Z"))).toBe(0);
  });
});

describe("centsToDollars", () => {
  it("formats", () => {
    expect(centsToDollars(2398)).toBe("23.98");
    expect(centsToDollars(-1)).toBe("0.00");
  });
});
