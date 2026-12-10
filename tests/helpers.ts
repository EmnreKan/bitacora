import { emptyData, defaultSettings } from "@/store/schema";
import type { DataState, LogEntry, Supplement } from "@/store/types";

export const state = (patch: Partial<DataState> = {}): DataState => ({ ...emptyData(), ...patch, settings: { ...defaultSettings(), ...(patch.settings ?? {}) } });

let n = 0;
export const entry = (date: string, kcal: number, grams = 100, extra: Partial<LogEntry> = {}): LogEntry => ({
  id: "e" + ++n, date, time: "12:00", meal: "comida", foodId: "x", grams, qty: 1, servingLabel: "100 g", createdAt: 0,
  food: { name: "Prueba", unit: "g", per100: { kcal, protein: 10 }, quality: "estimado", state: "listo" }, ...extra,
});

export const supp = (extra: Partial<Supplement> = {}): Supplement => ({
  id: "s1", brand: "Marca", name: "Vitamina D", form: "cápsula", servingLabel: "1 cápsula",
  ingredients: [{ key: "vitD", name: "Vitamina D3", amount: 1000, unit: "UI" }],
  dosePerIntake: 1, times: ["08:00"], days: [0, 1, 2, 3, 4, 5, 6], startDate: "2026-01-01",
  inventory: 30, reorderDays: 7, active: true, createdAt: 0, ...extra,
} as Supplement);
