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

// ---------- Perfil (Fase 2B, datos v3) ----------
export type GoalKey = "perdida_grasa" | "ganar_musculo" | "recomposicion" | "mantenimiento" | "habitos" | "rendimiento" | "aumento_peso" | "personalizado";
export type ActivityLevel = "sedentario" | "ligero" | "moderado" | "activo" | "muy_activo";
/** Sexo usado SOLO para las fórmulas metabólicas. Puede omitirse. */
export type MetabolicSex = "masculino" | "femenino";
export type DietPref = "vegetariano" | "vegano" | "pescetariano" | "sin_lactosa" | "sin_gluten" | "sin_cerdo" | "sin_mariscos" | "sin_nueces" | "bajo_sodio";
/** De dónde salen los objetivos activos: estimación de la app, captura propia o del nutriólogo. */
export type TargetsSource = "estimado" | "personalizado" | "nutriologo";

/** Resultado guardado de la última estimación aplicada (para mostrar «estimado vs. tuyo»). */
export interface SavedEstimate {
  at: string; // ISO
  method: "mifflin" | "mifflin-promedio" | "katch";
  bmr: number; tdee: number;
  targets: Targets;
}

export interface Profile {
  /** Año de nacimiento aproximado (se calcula a partir de la edad que escribe la persona). */
  birthYear?: number;
  sex?: MetabolicSex;
  heightCm?: number;
  bodyFatPct?: number;
  activity?: ActivityLevel;
  trainingDays?: number; // 0 a 7 por semana
  goal?: GoalKey;
  secondaryGoals: GoalKey[];
  customGoal?: string;
  diet: { prefs: DietPref[]; avoid?: string };
  units: { weight: "kg" | "lb"; height: "cm" | "ftin" };
  targetsSource?: TargetsSource;
  estimate?: SavedEstimate;
  /** Fecha (ISO) en que terminó o saltó el primer uso. */
  setupAt?: string;
  /** La tarjeta «Completa tu perfil» se ocultó. */
  hidePrompt?: boolean;
}

/** Objetivos de un periodo pasado: valen para las fechas <= until. Así cambiar objetivos no reescribe el historial. */
export interface TargetsPeriod { until: string; targets: Record<DayType, Targets> }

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
  /** Perfil personal (v3). */
  profile: Profile;
  /** Objetivos anteriores por periodo (v3). Vacío si nunca cambiaron. */
  targetsHistory: TargetsPeriod[];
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
