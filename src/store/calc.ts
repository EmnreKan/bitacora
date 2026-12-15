import { CATALOG } from "@/data/recipes";
import type { Food } from "@/data/foods";
import { addNutrients, NUTRIENT, scaleNutrients, type NutrientKey, type Nutrients } from "@/data/nutrients";
import { dateRange, daysBetween, shiftDate, todayISO, weekday } from "@/lib/utils";
import type { DataState, DayType, FoodSnapshot, IngredientUnit, Supplement, Targets } from "./types";

export const catalogWith = (custom: Food[]) => [...custom, ...CATALOG];
export const findFood = (id: string, custom: Food[]) => custom.find((f) => f.id === id) ?? CATALOG.find((f) => f.id === id);
export const snapshot = (f: Food): FoodSnapshot => ({ name: f.name, brand: f.brand, unit: f.unit, per100: f.per100, quality: f.quality, state: f.state });
/** Alimento para editar un registro: valores del snapshot guardado; porciones de la base si aún existe y usa la misma unidad. */
export function snapshotFood(e: { foodId: string; food: FoodSnapshot; servingLabel: string; grams: number; qty: number }, base?: Food): Food {
  const servings = base && base.unit === e.food.unit && base.servings.length ? base.servings : [{ label: e.servingLabel, g: e.grams / (e.qty || 1) }];
  return { category: base?.category ?? "", source: base?.source ?? "propio", aliases: base?.aliases, ingredients: base?.ingredients,
    id: e.foodId, name: e.food.name, brand: e.food.brand, unit: e.food.unit, per100: e.food.per100, quality: e.food.quality, state: e.food.state, servings };
}
export const entryNutrients = (e: { food: FoodSnapshot; grams: number }) => scaleNutrients(e.food.per100, e.grams / 100);

// ---------- suplementos ----------
const FACTOR: Record<string, number> = { g: 1000, mg: 1, "µg": 0.001 };
export function convert(amount: number, from: IngredientUnit, key: NutrientKey): number | null {
  const to = NUTRIENT[key].unit;
  if (to === "kcal") return from === "kcal" ? amount : null;
  if (from === "UI") return key === "vitD" ? amount * 0.025 : null;
  if (from === "kcal") return null;
  const mg = amount * FACTOR[from];
  return mg / FACTOR[to];
}
export function suppNutrients(s: Supplement, servings: number): Nutrients {
  let out: Nutrients = {};
  for (const ing of s.ingredients) {
    if (ing.key === "custom") continue;
    const v = convert(ing.amount, ing.unit, ing.key);
    if (v !== null) out = addNutrients(out, { [ing.key]: v * servings });
  }
  return out;
}
export const suppDailyServings = (s: Supplement) => s.dosePerIntake * s.times.length * (s.days.length / 7);
export const daysLeft = (s: Supplement) => { const d = suppDailyServings(s); return d > 0 ? s.inventory / d : null; };
export const costPerServing = (s: Supplement) => (s.price && s.servingsPerContainer ? s.price / s.servingsPerContainer : null);
export const costPerDay = (s: Supplement) => { const c = costPerServing(s); return c === null ? null : c * suppDailyServings(s); };
/** ¿La fecha cae en una pausa? Las pausas son [from, to). Un suplemento inactivo sin pausas registradas (datos antiguos) se considera pausado siempre. */
export function pausedOn(s: Supplement, date: string) {
  if (s.pauses?.some((p) => date >= p.from && (!p.to || date < p.to))) return true;
  return !s.active && !s.pauses?.some((p) => !p.to);
}
export const scheduledOn = (s: Supplement, date: string) => s.startDate <= date && s.days.includes(weekday(date)) && !pausedOn(s, date);

export function suppSchedule(st: DataState, date: string) {
  const rows: { supp: Supplement; slot: string; dose: number; taken: number; logIds: string[] }[] = [];
  for (const s of st.supplements) {
    if (!scheduledOn(s, date)) continue;
    for (const slot of [...s.times].sort()) {
      const logs = st.suppLogs.filter((l) => l.suppId === s.id && l.date === date && l.slot === slot);
      rows.push({ supp: s, slot, dose: s.dosePerIntake, taken: logs.reduce((a, l) => a + l.servings, 0), logIds: logs.map((l) => l.id) });
    }
  }
  return rows.sort((a, b) => a.slot.localeCompare(b.slot));
}

// ---------- totales del día ----------
export function dayTotals(st: DataState, date: string, mode: "real" | "plan" = "real") {
  let food: Nutrients = {}; let estimatedKcal = 0; let kcalAll = 0;
  for (const e of st.entries) {
    if (e.date !== date) continue;
    if (mode === "real" ? e.planned : !e.planned) continue;
    const n = entryNutrients(e); food = addNutrients(food, n);
    kcalAll += n.kcal ?? 0; if (e.food.quality === "estimado") estimatedKcal += n.kcal ?? 0;
  }
  let supps: Nutrients = {};
  if (mode === "real") for (const l of st.suppLogs) {
    if (l.date !== date) continue;
    const s = st.supplements.find((x) => x.id === l.suppId); if (s) supps = addNutrients(supps, suppNutrients(s, l.servings));
  }
  return { total: addNutrients(food, supps), food, supps, estimatedShare: kcalAll ? estimatedKcal / kcalAll : 0 };
}
export const dayTypeFor = (st: DataState, date: string): DayType => st.dayTypes[date] ?? st.settings.weekPattern[weekday(date)] ?? "descanso";
/** Objetivos que valían ese día: los del periodo histórico que lo cubre, o los actuales. */
export const targetsFor = (st: DataState, date: string): Targets => {
  const period = (st.settings.targetsHistory ?? []).find((h) => date <= h.until);
  return (period ? period.targets : st.settings.targets)[dayTypeFor(st, date)] ?? {};
};
export const hasTargets = (st: DataState) => Object.values(st.settings.targets).some((t) => t.kcal || t.protein);
export const waterOn = (st: DataState, date: string) => st.water.filter((w) => w.date === date).reduce((a, w) => a + w.ml, 0);
export const hasFoodLog = (st: DataState, date: string) => st.entries.some((e) => e.date === date && !e.planned);

export interface Goal { key: string; label: string; value: number | null; target: number | null; met: boolean | null }
export function goalsForDay(st: DataState, date: string): Goal[] {
  const t = targetsFor(st, date); const logged = hasFoodLog(st, date);
  const tot = logged ? dayTotals(st, date).total : null;
  const w = waterOn(st, date); const sched = suppSchedule(st, date);
  const mk = (key: string, label: string, value: number | null, target: number | undefined, test: (v: number, t: number) => boolean): Goal =>
    ({ key, label, value, target: target ?? null, met: value === null || !target ? null : test(value, target) });
  const goals: Goal[] = [
    mk("kcal", "Calorías", tot ? tot.kcal ?? 0 : null, t.kcal, (v, x) => Math.abs(v - x) <= x * 0.1),
    mk("protein", "Proteína", tot ? tot.protein ?? 0 : null, t.protein, (v, x) => v >= x * 0.95),
    mk("fiber", "Fibra", tot ? tot.fiber ?? 0 : null, t.fiber, (v, x) => v >= x * 0.9),
    mk("water", "Agua", w > 0 || logged ? w : null, t.water, (v, x) => v >= x * 0.95),
  ];
  if (sched.length) {
    const done = sched.filter((r) => r.taken >= r.dose).length;
    goals.push({ key: "supps", label: "Suplementos", value: done, target: sched.length, met: done >= sched.length });
  }
  return goals;
}

// ---------- series y análisis ----------
export interface DayPoint { date: string; logged: boolean; kcal: number | null; protein: number | null; fat: number | null; carbs: number | null; fiber: number | null; sugar: number | null; sodium: number | null; water: number | null; tKcal: number | null; tProtein: number | null; goalsMet: number; goalsTotal: number; estimatedShare: number }
export function dailySeries(st: DataState, from: string, to: string): DayPoint[] {
  return dateRange(from, to).map((date) => {
    const logged = hasFoodLog(st, date); const t = targetsFor(st, date);
    const r = logged ? dayTotals(st, date) : null; const tot = r?.total;
    const w = waterOn(st, date); const g = goalsForDay(st, date).filter((x) => x.met !== null);
    const v = (k: NutrientKey) => (tot ? tot[k] ?? 0 : null);
    return { date, logged, kcal: v("kcal"), protein: v("protein"), fat: v("fat"), carbs: v("carbs"), fiber: v("fiber"), sugar: v("sugar"), sodium: v("sodium"),
      water: w > 0 ? w : null, tKcal: t.kcal ?? null, tProtein: t.protein ?? null, goalsMet: g.filter((x) => x.met).length, goalsTotal: g.length, estimatedShare: r?.estimatedShare ?? 0 };
  });
}
/** Promedio móvil sobre los días con registro dentro de la ventana; los días sin datos no cuentan como cero. */
export function rolling(values: (number | null)[], window: number): (number | null)[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1).filter((x): x is number => x !== null);
    return slice.length ? slice.reduce((a, b) => a + b, 0) / slice.length : null;
  });
}
export const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/** Fecha límite para promedios históricos: hasta ayer, salvo que la persona elija incluir el día en curso. */
export const historyEnd = (st: DataState, to: string, today = todayISO()) => (st.settings.includeToday || to < today ? to : shiftDate(today, -1));
/** Valor a usar en un promedio: null si es el día en curso y no se incluye. */
export const forAverage = (st: DataState, date: string, v: number | null, today = todayISO()) => (date === today && !st.settings.includeToday ? null : v);

export function averageNutrients(st: DataState, from: string, to: string) {
  const days = dateRange(from, historyEnd(st, to)).filter((d) => hasFoodLog(st, d));
  let sum: Nutrients = {};
  for (const d of days) sum = addNutrients(sum, dayTotals(st, d).total);
  return { days: days.length, avg: days.length ? scaleNutrients(sum, 1 / days.length) : null };
}

export function weightSeries(st: DataState, from: string, to: string) {
  const sorted = [...st.weights].sort((a, b) => a.date.localeCompare(b.date));
  const byDate = new Map(sorted.map((w) => [w.date, w.kg]));
  return dateRange(from, to).map((date) => {
    const kg = byDate.get(date) ?? null;
    const win = sorted.filter((w) => w.date <= date && daysBetween(w.date, date) < 7);
    const trend = win.length ? win.reduce((a, w) => a + w.kg, 0) / win.length : null;
    return { date, kg, trend: sorted.some((w) => w.date <= date) ? trend : null };
  });
}
export function latestWeight(st: DataState) { const s = [...st.weights].sort((a, b) => b.date.localeCompare(a.date)); return s[0] ?? null; }
export function weightChange(st: DataState, days = 7) {
  const t = todayISO(); const series = weightSeries(st, shiftDate(t, -days - 7), t);
  const now = series[series.length - 1]?.trend ?? null; const before = series[series.length - 1 - days]?.trend ?? null;
  return now !== null && before !== null ? now - before : null;
}

export function adherence(st: DataState, from: string, to: string) {
  const end = to > todayISO() ? todayISO() : to;
  const per = st.supplements.map((s) => {
    let scheduled = 0; let taken = 0;
    for (const d of dateRange(from, end)) {
      if (!scheduledOn(s, d)) continue;
      scheduled += s.times.length * s.dosePerIntake;
      taken += Math.min(s.times.length * s.dosePerIntake, st.suppLogs.filter((l) => l.suppId === s.id && l.date === d).reduce((a, l) => a + l.servings, 0));
    }
    return { id: s.id, name: s.name, brand: s.brand, scheduled, taken, pct: scheduled ? taken / scheduled : null };
  });
  const scheduled = per.reduce((a, p) => a + p.scheduled, 0); const taken = per.reduce((a, p) => a + p.taken, 0);
  return { per, scheduled, taken, pct: scheduled ? taken / scheduled : null };
}

export function monthlySpend(st: DataState, months: number) {
  const now = todayISO(); const out: { month: string; total: number }[] = [];
  const [y, m] = now.split("-").map(Number);
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1); const key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    out.push({ month: key + "-01", total: st.purchases.filter((p) => p.date.startsWith(key)).reduce((a, p) => a + p.price, 0) });
  }
  return out;
}

export function streak(st: DataState) {
  let d = todayISO(); if (!hasFoodLog(st, d)) d = shiftDate(d, -1);
  let n = 0; while (hasFoodLog(st, d) && n < 3650) { n++; d = shiftDate(d, -1); }
  return n;
}
export function recentFoodIds(entries: DataState["entries"], limit = 12) {
  const seen = new Set<string>(); const out: string[] = [];
  for (const e of [...entries].sort((a, b) => b.createdAt - a.createdAt)) { if (!seen.has(e.foodId)) { seen.add(e.foodId); out.push(e.foodId); } if (out.length >= limit) break; }
  return out;
}

// ---------- respaldo semanal ----------
const hasRealData = (st: DataState) => [st.entries, st.water, st.weights, st.suppLogs].some((l) => l.some((x) => !x.demo));
function firstRealDate(st: DataState) {
  let min: string | null = null;
  for (const l of [st.entries, st.water, st.weights, st.suppLogs]) for (const x of l) if (!x.demo && (!min || x.date < min)) min = x.date;
  return min;
}
/** Días desde el último respaldo (o desde el primer registro real si nunca se ha respaldado). null si no hay datos reales. */
export function daysSinceBackup(st: DataState, today = todayISO()): number | null {
  if (!hasRealData(st)) return null;
  const ref = st.settings.lastBackupAt?.slice(0, 10) ?? firstRealDate(st);
  return ref ? Math.max(0, daysBetween(ref, today)) : null;
}
/** ¿Toca recordar el respaldo? Cada 7 días con datos reales, salvo que se haya pospuesto o desactivado. */
export function backupDue(st: DataState, today = todayISO()) {
  if (!st.settings.reminders.backup) return false;
  if (st.settings.backupSnoozeUntil && st.settings.backupSnoozeUntil > today) return false;
  const d = daysSinceBackup(st, today); return d !== null && d >= 7;
}
