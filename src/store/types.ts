import type { Food, FoodState } from "@/data/foods";
import type { NutrientKey, Nutrients } from "@/data/nutrients";

export type MealKey = "desayuno" | "almuerzo" | "comida" | "cena" | "snack" | "pre" | "post";
export const MEALS: { key: MealKey; label: string; time: string }[] = [
  { key: "desayuno", label: "Desayuno", time: "08:00" },
  { key: "almuerzo", label: "Almuerzo", time: "11:00" },
  { key: "comida", label: "Comida", time: "14:30" },
  { key: "cena", label: "Cena", time: "20:30" },
  { key: "snack", label: "Snacks", time: "17:00" },
  { key: "pre", label: "Antes de entrenar", time: "18:00" },
  { key: "post", label: "Después de entrenar", time: "19:30" },
];
export const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.key, m.label])) as Record<MealKey, string>;

export interface FoodSnapshot { name: string; brand?: string; unit: "g" | "ml"; per100: Nutrients; quality: Food["quality"]; state: FoodState }

export interface LogEntry {
  id: string; date: string; time: string; meal: MealKey;
  foodId: string; food: FoodSnapshot;
  grams: number; qty: number; servingLabel: string;
  planned?: boolean; demo?: boolean; createdAt: number;
}
export interface WaterEntry { id: string; date: string; time: string; ml: number; demo?: boolean }
export interface WeightEntry { id: string; date: string; kg: number; demo?: boolean }

export type IngredientUnit = "mg" | "g" | "µg" | "UI" | "kcal";
export interface SuppIngredient { key: NutrientKey | "custom"; name: string; amount: number; unit: IngredientUnit }
export interface Supplement {
  id: string; brand: string; name: string; form: "cápsula" | "tableta" | "polvo" | "líquido" | "gomita";
  servingLabel: string; // "1 cápsula", "1 scoop (30 g)"
  totalPerServing?: { amount: number; unit: IngredientUnit; label: string }; // p. ej. aceite de pescado total
  ingredients: SuppIngredient[];
  dosePerIntake: number; times: string[]; days: number[]; // 0 = domingo
  startDate: string; expiryDate?: string;
  price?: number; servingsPerContainer?: number; inventory: number; reorderDays: number;
  active: boolean; notes?: string; demo?: boolean; createdAt: number;
  /** Periodos en pausa [from, to): mientras dure una pausa no hay tomas programadas, pero el historial anterior se conserva. */
  pauses?: SuppPause[];
}
export interface SuppPause { from: string; to?: string }
export interface SuppLog { id: string; suppId: string; date: string; time: string; servings: number; slot?: string; demo?: boolean }
export interface Purchase { id: string; suppId: string; date: string; price: number; servings: number; demo?: boolean }

export interface TemplateItem { foodId: string; food: FoodSnapshot; grams: number; qty: number; servingLabel: string; meal: MealKey }
export interface Template { id: string; name: string; items: TemplateItem[]; createdAt: number; demo?: boolean }

export type DayType = "entreno" | "descanso";
export interface Targets { kcal?: number; protein?: number; fat?: number; carbs?: number; fiber?: number; water?: number; sodium?: number }

export type MascotPref = "ambos" | "bro" | "bun" | "ninguno";

export interface Settings {
  name: string;
  theme: "dark" | "light" | "system";
  targets: Record<DayType, Targets>;
  targetsDemo?: boolean;
  weekPattern: DayType[]; // índice 0 = domingo
  microRefs: Partial<Record<NutrientKey, number>>;
  goalWeight?: number;
  reminders: { water: boolean; meals: boolean; mealTimes: string[]; supplements: boolean; backup: boolean };
  onboarded: boolean;
  /** Incluir el día en curso (aún incompleto) en promedios históricos. Por defecto no. */
  includeToday: boolean;
  /** Última vez que se descargó un respaldo completo (ISO) y hasta cuándo se pospuso el aviso semanal. */
  lastBackupAt?: string;
  backupSnoozeUntil?: string;
  /** Bro & Bun: quién aparece (por defecto ambos). Opcional: no requiere migración. */
  mascots?: MascotPref;
  /** Animaciones: "sistema" sigue la preferencia del teléfono; "reducido" las apaga siempre. */
  motion?: "sistema" | "reducido";
}

export interface DataState {
  entries: LogEntry[];
  water: WaterEntry[];
  weights: WeightEntry[];
  supplements: Supplement[];
  suppLogs: SuppLog[];
  purchases: Purchase[];
  templates: Template[];
  customFoods: Food[];
  favorites: string[];
  dayTypes: Record<string, DayType>;
  settings: Settings;
}
