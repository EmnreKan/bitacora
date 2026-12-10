// Catálogo de nutrientes: claves, etiquetas, unidades y referencias.
export type NutrientKey =
  | "kcal" | "protein" | "carbs" | "fat" | "fiber" | "sugar" | "sodium"
  | "calcium" | "iron" | "potassium" | "magnesium" | "vitC" | "vitD" | "vitB12"
  | "epa" | "dha" | "dpa";

export type Nutrients = Partial<Record<NutrientKey, number>>;

export interface NutrientInfo { key: NutrientKey; label: string; short: string; unit: "kcal" | "g" | "mg" | "µg"; group: "energía" | "macro" | "detalle" | "mineral" | "vitamina" | "omega3"; decimals: number; }

export const NUTRIENTS: NutrientInfo[] = [
  { key: "kcal", label: "Calorías", short: "kcal", unit: "kcal", group: "energía", decimals: 0 },
  { key: "protein", label: "Proteína", short: "P", unit: "g", group: "macro", decimals: 0 },
  { key: "fat", label: "Grasa", short: "G", unit: "g", group: "macro", decimals: 0 },
  { key: "carbs", label: "Carbohidratos", short: "C", unit: "g", group: "macro", decimals: 0 },
  { key: "fiber", label: "Fibra", short: "F", unit: "g", group: "macro", decimals: 0 },
  { key: "sugar", label: "Azúcares", short: "Az", unit: "g", group: "detalle", decimals: 0 },
  { key: "sodium", label: "Sodio", short: "Na", unit: "mg", group: "detalle", decimals: 0 },
  { key: "calcium", label: "Calcio", short: "Ca", unit: "mg", group: "mineral", decimals: 0 },
  { key: "iron", label: "Hierro", short: "Fe", unit: "mg", group: "mineral", decimals: 1 },
  { key: "potassium", label: "Potasio", short: "K", unit: "mg", group: "mineral", decimals: 0 },
  { key: "magnesium", label: "Magnesio", short: "Mg", unit: "mg", group: "mineral", decimals: 0 },
  { key: "vitC", label: "Vitamina C", short: "Vit C", unit: "mg", group: "vitamina", decimals: 0 },
  { key: "vitD", label: "Vitamina D", short: "Vit D", unit: "µg", group: "vitamina", decimals: 1 },
  { key: "vitB12", label: "Vitamina B12", short: "B12", unit: "µg", group: "vitamina", decimals: 1 },
  { key: "epa", label: "EPA", short: "EPA", unit: "mg", group: "omega3", decimals: 0 },
  { key: "dha", label: "DHA", short: "DHA", unit: "mg", group: "omega3", decimals: 0 },
  { key: "dpa", label: "DPA", short: "DPA", unit: "mg", group: "omega3", decimals: 0 },
];
export const NUTRIENT: Record<NutrientKey, NutrientInfo> = Object.fromEntries(NUTRIENTS.map((n) => [n.key, n])) as Record<NutrientKey, NutrientInfo>;
export const MICRO_KEYS: NutrientKey[] = ["calcium", "iron", "potassium", "magnesium", "vitC", "vitD", "vitB12"];
export const MACRO_KEYS: NutrientKey[] = ["protein", "fat", "carbs", "fiber"];

/** Referencias de ingesta para un hombre adulto de 19 a 30 años (Ingestas Dietéticas de Referencia, NASEM/IOM).
 *  Son valores poblacionales, no recomendaciones personales; se pueden editar en Perfil. */
export const DEFAULT_MICRO_REFS: Partial<Record<NutrientKey, number>> = {
  calcium: 1000, iron: 8, potassium: 3400, magnesium: 400, vitC: 90, vitD: 15, vitB12: 2.4, sodium: 2300, fiber: 38,
};

export const MACRO_COLOR: Record<string, string> = {
  kcal: "rgb(var(--primary))", protein: "rgb(var(--protein))", fat: "rgb(var(--fat))", carbs: "rgb(var(--carbs))", fiber: "rgb(var(--fiber))", water: "rgb(var(--water))", micro: "rgb(var(--micro))",
};

export function addNutrients(a: Nutrients, b: Nutrients, factor = 1): Nutrients {
  const out: Nutrients = { ...a };
  for (const k in b) { const key = k as NutrientKey; const v = b[key]; if (typeof v === "number" && isFinite(v)) out[key] = (out[key] ?? 0) + v * factor; }
  return out;
}
export function scaleNutrients(n: Nutrients, factor: number): Nutrients {
  const out: Nutrients = {};
  for (const k in n) { const key = k as NutrientKey; const v = n[key]; if (typeof v === "number") out[key] = v * factor; }
  return out;
}
