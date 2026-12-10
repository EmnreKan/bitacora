import { describe, expect, it } from "vitest";
import { dateRange, daysBetween, parseDecimal, shiftDate } from "@/lib/utils";

describe("parseDecimal (campos numéricos)", () => {
  it("acepta punto y coma decimal", () => {
    expect(parseDecimal("2.4")).toBe(2.4);
    expect(parseDecimal("2,4")).toBe(2.4);
    expect(parseDecimal("2200.5")).toBe(2200.5);
    expect(parseDecimal(" 72,5 ")).toBe(72.5);
    expect(parseDecimal(".5")).toBe(0.5);
  });
  it("acepta números a medio escribir como «2.»", () => expect(parseDecimal("2.")).toBe(2));
  it("rechaza texto, vacío y formatos ambiguos", () => {
    for (const x of ["", "  ", "abc", "2.4.1", "1,000.5", "12kg", "--1", null, undefined]) expect(parseDecimal(x as string)).toBeNull();
  });
  it("no convierte 2.4 en 24 (error de la versión anterior)", () => expect(parseDecimal("2.4")).not.toBe(24));
});

describe("fechas locales", () => {
  it("cruza meses y años sin desfase de zona horaria", () => {
    expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-01", "2026-12-10")).toBe(9);
    expect(dateRange("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
});
