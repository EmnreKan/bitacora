import { CATALOG } from "@/data/recipes";
import { shiftDate, uid, weekday } from "@/lib/utils";
import type { DayType, LogEntry, MealKey, Purchase, Supplement, SuppLog, Targets, Template, WaterEntry, WeightEntry } from "./types";

// Generador determinista de datos de demostración (todos marcados con demo: true).
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

type Item = [foodId: string, amount: number]; // amount: gramos, o porciones si es negativo (−1 = 1 porción principal)
const OPTIONS: Record<MealKey, Item[][]> = {
  desayuno: [[["r-huevos-mexicana", -1], ["tortilla-maiz", 60], ["cafe", 240]], [["avena", 40], ["leche-light", 250], ["platano", 120]], [["r-chilaquiles-pollo", -1]], [["yogur-griego", 150], ["platano", 120], ["almendra", 20]], [["r-molletes", -1], ["cafe", 240]]],
  almuerzo: [[["manzana", 180]], [["yogur-griego", 150]]],
  comida: [[["pechuga-cocida", 150], ["r-arroz-rojo", -1], ["frijol-cocido", 85], ["tortilla-maiz", 60]], [["r-enmoladas", -1]], [["r-pozole-pollo", -1]], [["tilapia", 130], ["arroz-cocido", 160], ["brocoli", 155]], [["r-bistec-mexicana", -1], ["frijol-cocido", 85], ["tortilla-maiz", 60]], [["r-tinga", -1], ["tortilla-maiz", 90], ["lechuga", 50]]],
  snack: [[["whey", 30], ["leche-light", 250]], [["cacahuate", 30]], [["yogur-griego", 150]], [["barra-proteina", 60]]],
  cena: [[["r-quesadilla", -2]], [["r-taco-pastor", -4]], [["r-atun-mexicana", -1], ["totopos", 30]], [["pan-integral", 60], ["panela", 50], ["jamon-pavo", 40]], [["r-taco-bistec", -3]]],
  pre: [[["platano", 120]]],
  post: [[["whey", 30]]],
};
const TIMES: Record<MealKey, string> = { desayuno: "08:20", almuerzo: "11:10", comida: "14:40", snack: "17:15", cena: "20:45", pre: "18:00", post: "19:40" };

export function buildDemo(today: string) {
  const r = rng(20261210);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const byId = new Map(CATALOG.map((f) => [f.id, f]));
  const entries: LogEntry[] = []; const water: WaterEntry[] = []; const weights: WeightEntry[] = [];
  const DAYS = 84;
  const pattern: DayType[] = ["descanso", "entreno", "entreno", "descanso", "entreno", "entreno", "descanso"];

  for (let i = DAYS; i >= 0; i--) {
    const date = shiftDate(today, -i);
    const skip = i > 0 && r() < 0.08; // días sin registro (datos faltantes)
    const training = pattern[weekday(date)] === "entreno";
    if (!skip) {
      const meals: MealKey[] = ["desayuno", "comida", "cena"];
      if (r() < 0.55) meals.push("snack");
      if (r() < 0.3) meals.push("almuerzo");
      if (training && r() < 0.6) meals.push("post");
      if (i === 0) meals.splice(2); // hoy: solo desayuno y comida
      for (const meal of meals) {
        const big = meal === "comida" || meal === "cena" || meal === "desayuno" ? 1.15 + r() * 0.35 : 1;
        for (const [foodId, amount] of pick(OPTIONS[meal])) {
          const f = byId.get(foodId); if (!f) continue;
          const portion = f.servings[0];
          const qty = amount < 0 ? Math.round(-amount * big * 2) / 2 : 1;
          const grams = amount < 0 ? portion.g * qty : Math.round(amount * big);
          entries.push({ id: uid(), date, time: TIMES[meal], meal, foodId, food: { name: f.name, brand: f.brand, unit: f.unit, per100: f.per100, quality: f.quality, state: f.state }, grams, qty: amount < 0 ? qty : 1, servingLabel: amount < 0 ? portion.label : `${grams} ${f.unit}`, demo: true, createdAt: Date.now() - i * 86400000 });
        }
      }
    }
    if (r() > 0.1) {
      const target = 1500 + Math.floor(r() * 7) * 250;
      for (let ml = 0; ml < target; ml += 500) water.push({ id: uid(), date, time: "12:00", ml: Math.min(500, target - ml), demo: true });
    }
    if (r() < 0.65 || i === 0) {
      const kg = 75.4 - (DAYS - i) * 0.016 + (r() - 0.5) * 0.6;
      weights.push({ id: uid(), date, kg: Math.round(kg * 10) / 10, demo: true });
    }
  }

  const start = shiftDate(today, -DAYS);
  const mk = (s: Partial<Supplement> & Pick<Supplement, "name" | "brand" | "ingredients" | "times" | "servingLabel">): Supplement => ({
    id: uid(), form: "cápsula", dosePerIntake: 1, days: [0, 1, 2, 3, 4, 5, 6], startDate: start, inventory: 30, reorderDays: 10, active: true, demo: true, createdAt: Date.now(), ...s,
  });
  const supplements: Supplement[] = [
    mk({ name: "Omega-3 aceite de pescado", brand: "Marca de ejemplo", servingLabel: "1 cápsula", totalPerServing: { amount: 1000, unit: "mg", label: "Aceite de pescado" },
      ingredients: [{ key: "epa", name: "EPA", amount: 300, unit: "mg" }, { key: "dha", name: "DHA", amount: 200, unit: "mg" }, { key: "dpa", name: "DPA", amount: 20, unit: "mg" }],
      times: ["08:00", "20:00"], price: 389, servingsPerContainer: 120, inventory: 46, expiryDate: shiftDate(today, 210) }),
    mk({ name: "Creatina monohidratada", brand: "Marca de ejemplo", form: "polvo", servingLabel: "1 porción (5 g)",
      ingredients: [{ key: "custom", name: "Creatina", amount: 5, unit: "g" }], times: ["09:00"], price: 549, servingsPerContainer: 60, inventory: 8 }),
    mk({ name: "Vitamina D3", brand: "Marca de ejemplo", servingLabel: "1 cápsula", ingredients: [{ key: "vitD", name: "Vitamina D3", amount: 1000, unit: "UI" }],
      times: ["08:00"], price: 199, servingsPerContainer: 90, inventory: 61, expiryDate: shiftDate(today, 40) }),
  ];
  const suppLogs: SuppLog[] = []; const purchases: Purchase[] = [];
  for (let i = DAYS; i >= 0; i--) {
    const date = shiftDate(today, -i);
    for (const s of supplements) for (const slot of s.times) {
      if (i === 0 && slot > "12:00") continue;
      if (r() < 0.88) suppLogs.push({ id: uid(), suppId: s.id, date, time: slot, servings: 1, slot, demo: true });
    }
  }
  for (const s of supplements) for (let m = 0; m < 3; m++) purchases.push({ id: uid(), suppId: s.id, date: shiftDate(today, -m * 30 - 12), price: s.price ?? 0, servings: s.servingsPerContainer ?? 0, demo: true });

  // Plan de los próximos dos días y plantillas de ejemplo
  const snap = (id: string) => { const f = byId.get(id)!; return { name: f.name, brand: f.brand, unit: f.unit, per100: f.per100, quality: f.quality, state: f.state }; };
  const tpl = (name: string, items: [string, number, MealKey][]): Template => ({ id: uid(), name, createdAt: Date.now(), demo: true,
    items: items.map(([id, g, meal]) => { const f = byId.get(id)!; const s = f.servings.find((x) => x.g === g); return { foodId: id, food: snap(id), grams: g, qty: 1, servingLabel: s ? s.label : `${g} ${f.unit}`, meal }; }) });
  const templates: Template[] = [
    tpl("Desayuno de entreno", [["avena", 40, "desayuno"], ["leche-light", 250, "desayuno"], ["platano", 120, "desayuno"], ["whey", 30, "desayuno"]]),
    tpl("Comida base", [["pechuga-cocida", 150, "comida"], ["r-arroz-rojo", 176, "comida"], ["frijol-cocido", 170, "comida"], ["tortilla-maiz", 60, "comida"]]),
  ];
  for (const d of [1, 2]) for (const t of templates) for (const it of t.items)
    entries.push({ id: uid(), date: shiftDate(today, d), time: TIMES[it.meal], meal: it.meal, foodId: it.foodId, food: it.food, grams: it.grams, qty: it.qty, servingLabel: it.servingLabel, planned: true, demo: true, createdAt: Date.now() });

  const targets: Record<DayType, Targets> = {
    entreno: { kcal: 2300, protein: 140, fat: 70, carbs: 250, fiber: 30, water: 3000, sodium: 2300 },
    descanso: { kcal: 2100, protein: 140, fat: 70, carbs: 200, fiber: 30, water: 2500, sodium: 2300 },
  };
  return { entries, water, weights, supplements, suppLogs, purchases, targets, templates };
}
