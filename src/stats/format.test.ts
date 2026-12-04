import { describe, expect, it } from "vitest";
import { hourLabel, personName, signed, tick } from "./format";

describe("format", () => {
  it("turns SOC names into readable ones", () => {
    expect(personName("SELIM, SAMAH")).toBe("Samah Selim");
    expect(personName("O'CONNOR, MARY-KATE")).toBe("Mary-Kate O'Connor");
    expect(personName("STAFF")).toBe("Staff");
  });

  it("labels hours", () => {
    expect(hourLabel(0)).toBe("12 AM");
    expect(hourLabel(8)).toBe("8 AM");
    expect(hourLabel(12)).toBe("12 PM");
    expect(hourLabel(17)).toBe("5 PM");
  });

  it("compacts axis ticks only past 10,000", () => {
    expect(tick(2000)).toBe("2,000");
    expect(tick(12000)).toBe("12K");
  });

  it("signs changes", () => {
    expect(signed(12)).toBe("+12");
    expect(signed(-1200)).toBe("−1,200");
    expect(signed(0)).toBe("0");
  });
});
