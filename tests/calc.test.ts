import { describe, expect, it } from "vitest";
import { adherence, averageNutrients, avg, backupDue, convert, dailySeries, dayTotals, daysSinceBackup, forAverage, goalsForDay, historyEnd, pausedOn, rolling, scheduledOn, snapshotFood, suppNutrients, suppSchedule } from "@/store/calc";
import { scaleNutrients } from "@/data/nutrients";
import { CATALOG } from "@/data/recipes";
import { entry, state, supp } from "./helpers";

describe("conversiones de unidades", () => {
  it("g, mg y µg entre sí", () => {
    expect(convert(1, "g", "calcium")).toBe(1000);
    expect(convert(500, "µg", "calcium")).toBeCloseTo(0.5);
    expect(convert(2.4, "µg", "vitB12")).toBeCloseTo(2.4);
    expect(convert(1, "g", "epa")).toBe(1000);
  });
  it("UI solo convierte para vitamina D (×0.025 µg)", () => {
    expect(convert(1000, "UI", "vitD")).toBe(25);
    expect(convert(1000, "UI", "vitC")).toBeNull();
  });
  it("kcal no se mezcla con masas", () => {
    expect(convert(100, "kcal", "kcal")).toBe(100);
    expect(convert(100, "mg", "kcal")).toBeNull();
  });
  it("los suplementos suman nutrientes por porción e ignoran ingredientes propios", () => {
    const s = supp({ ingredients: [{ key: "vitD", name: "D3", amount: 2000, unit: "UI" }, { key: "custom", name: "Creatina", amount: 5, unit: "g" }] });
    expect(suppNutrients(s, 2)).toEqual({ vitD: 100 });
  });
});

describe("totales y promedios", () => {
  it("escala por gramos y los planificados no cuentan", () => {
    const st = state({ entries: [entry("2026-12-01", 200, 150), entry("2026-12-01", 500, 100, { planned: true })] });
    expect(dayTotals(st, "2026-12-01").total.kcal).toBe(300);
    expect(scaleNutrients({ kcal: 100, protein: undefined }, 2)).toEqual({ kcal: 200 });
  });
  it("los días sin registro no son cero", () => {
    expect(avg([100, null, 300])).toBe(200);
    expect(rolling([100, null, 300], 3)).toEqual([100, 100, 200]);
    const st = state({ entries: [entry("2026-12-01", 100), entry("2026-12-03", 300)] });
    expect(averageNutrients(st, "2026-12-01", "2026-12-03").avg?.kcal).toBe(200);
    expect(dailySeries(st, "2026-12-01", "2026-12-03").map((d) => d.logged)).toEqual([true, false, true]);
  });
  it("el día en curso no entra en los promedios salvo que se elija", () => {
    const today = new Date().toLocaleDateString("sv-SE");
    const st = state({ entries: [entry(today, 9999)] });
    expect(historyEnd(st, today)).not.toBe(today);
    expect(forAverage(st, today, 9999)).toBeNull();
    expect(averageNutrients(st, today, today).avg).toBeNull();
    const incl = state({ entries: [entry(today, 9999)], settings: { includeToday: true } as never });
    expect(forAverage(incl, today, 9999)).toBe(9999);
    expect(averageNutrients(incl, today, today).avg?.kcal).toBe(9999);
  });
  it("cumplimiento de calorías dentro de ±10 %", () => {
    const st = state({ entries: [entry("2026-12-01", 2100, 100)], settings: { targets: { entreno: { kcal: 2000 }, descanso: { kcal: 2000 } } } as never });
    expect(goalsForDay(st, "2026-12-01").find((g) => g.key === "kcal")?.met).toBe(true);
  });
});

describe("suplementos pausados conservan su historial", () => {
  const s = supp({ active: false, pauses: [{ from: "2026-12-05" }] });
  it("antes de la pausa sigue programado; durante la pausa no", () => {
    expect(scheduledOn(s, "2026-12-04")).toBe(true);
    expect(scheduledOn(s, "2026-12-05")).toBe(false);
    expect(pausedOn(s, "2026-12-20")).toBe(true);
  });
  it("una pausa cerrada solo cubre su rango [from, to)", () => {
    const r = supp({ pauses: [{ from: "2026-12-05", to: "2026-12-08" }] });
    expect(scheduledOn(r, "2026-12-07")).toBe(false);
    expect(scheduledOn(r, "2026-12-08")).toBe(true);
  });
  it("datos antiguos inactivos sin pausas se tratan como pausados", () => expect(pausedOn(supp({ active: false }), "2026-01-02")).toBe(true));
  it("la adherencia y la lista del día de antes de pausar no se pierden", () => {
    const st = state({ supplements: [s], suppLogs: [{ id: "l1", suppId: "s1", date: "2026-12-04", time: "08:00", servings: 1, slot: "08:00" }] });
    expect(suppSchedule(st, "2026-12-04")[0].taken).toBe(1);
    expect(adherence(st, "2026-12-01", "2026-12-04").pct).toBeGreaterThan(0);
  });
});

describe("editar registros conserva el snapshot", () => {
  it("usa los valores guardados aunque la base haya cambiado", () => {
    const base = CATALOG.find((f) => f.id === "arroz-cocido")!;
    const e = entry("2026-12-01", 130, 160, { foodId: "arroz-cocido", food: { ...entry("x", 1).food, per100: { kcal: 130, sodium: 200 } } });
    const f = snapshotFood(e, base);
    expect(f.per100.sodium).toBe(200);
    expect(f.servings).toBe(base.servings);
  });
});

describe("recordatorio de respaldo", () => {
  it("no aparece sin datos reales ni antes de 7 días", () => {
    expect(backupDue(state(), "2026-12-10")).toBe(false);
    const st = state({ entries: [entry("2026-12-08", 100)] });
    expect(daysSinceBackup(st, "2026-12-10")).toBe(2);
    expect(backupDue(st, "2026-12-10")).toBe(false);
  });
  it("aparece a los 7 días y respeta el aplazamiento", () => {
    const st = state({ entries: [entry("2026-12-01", 100)], settings: { lastBackupAt: "2026-12-02T10:00:00Z" } as never });
    expect(backupDue(st, "2026-12-09")).toBe(true);
    expect(backupDue({ ...st, settings: { ...st.settings, backupSnoozeUntil: "2026-12-12" } }, "2026-12-09")).toBe(false);
    expect(backupDue({ ...st, settings: { ...st.settings, reminders: { ...st.settings.reminders, backup: false } } }, "2026-12-09")).toBe(false);
  });
  it("los datos demo no cuentan", () => expect(daysSinceBackup(state({ entries: [entry("2026-01-01", 1, 100, { demo: true })] }))).toBeNull());
});
