// Motor de estimación nutricional (Fase 2B). Funciones puras, sin dependencias del store.
//
// Qué hace: con edad, estatura, peso, sexo (opcional), actividad y objetivo, estima metabolismo basal,
// gasto diario y unos objetivos de partida. TODO resultado es una estimación: se muestra como tal, se
// redondea para no aparentar precisión y la persona puede cambiarlo o capturar los de su nutriólogo.
//
// Fuentes (ver docs/fase-2b.md para el detalle y las limitaciones):
// - Mifflin MD, St Jeor ST, et al. A new predictive equation for resting energy expenditure in healthy
//   individuals. Am J Clin Nutr. 1990;51(2):241-247.
// - Katch-McArdle (masa libre de grasa): McArdle WD, Katch FI, Katch VL. Exercise Physiology. 370 + 21.6 × MLG.
// - Factores de actividad (1.2–1.9): los de uso común derivados de FAO/WHO/UNU (2004), Human energy requirements.
// - Proteína 1.2–2.2 g/kg según objetivo: Jäger R, et al. ISSN position stand: protein and exercise. JISSN 2017;14:20;
//   Morton RW, et al. Br J Sports Med 2018;52:376-384 (meta-análisis, meseta ≈1.6 g/kg).
// - Grasa 25–30 % de la energía (AMDR 20–35 %): Institute of Medicine, Dietary Reference Intakes for Energy… (2005).
// - Fibra 14 g por 1000 kcal: IOM (2005) y Dietary Guidelines for Americans 2020-2025.
// - Agua orientativa ~35 ml/kg (rango 1.5–4 L): referencia clínica común; EFSA (2010) fija ingestas adecuadas de
//   agua total de 2.0 L (mujeres) y 2.5 L (hombres) de todas las fuentes.
import type { ActivityLevel, DayType, GoalKey, MetabolicSex, Profile, Targets } from "./types";

export const ACTIVITY: Record<ActivityLevel, { label: string; hint: string; factor: number }> = {
  sedentario: { label: "Sedentario", hint: "Trabajo sentado y poco movimiento en el día", factor: 1.2 },
  ligero: { label: "Ligero", hint: "Caminas algo o entrenas 1–3 días por semana", factor: 1.375 },
  moderado: { label: "Moderado", hint: "Entrenas 3–5 días o tu trabajo implica moverte", factor: 1.55 },
  activo: { label: "Activo", hint: "Entrenas fuerte 6–7 días o trabajo físico", factor: 1.725 },
  muy_activo: { label: "Muy activo", hint: "Doble sesión o trabajo físico pesado diario", factor: 1.9 },
};

export const GOALS: Record<GoalKey, { label: string; hint: string; adjust: number; cap: number; protein: number }> = {
  // adjust: cambio relativo sobre el gasto estimado; cap: límite absoluto en kcal del cambio; protein: g por kg de referencia
  perdida_grasa: { label: "Pérdida de grasa", hint: "Bajar grasa conservando músculo", adjust: -0.15, cap: 500, protein: 1.8 },
  ganar_musculo: { label: "Ganancia muscular", hint: "Ganar músculo con un superávit pequeño", adjust: 0.1, cap: 350, protein: 1.8 },
  recomposicion: { label: "Recomposición corporal", hint: "Ganar músculo y perder grasa a la vez, sin fijarte en la báscula", adjust: 0, cap: 0, protein: 2.0 },
  mantenimiento: { label: "Mantenimiento", hint: "Mantener tu peso actual", adjust: 0, cap: 0, protein: 1.4 },
  habitos: { label: "Mejores hábitos", hint: "Comer mejor sin contar de más", adjust: 0, cap: 0, protein: 1.2 },
  rendimiento: { label: "Rendimiento deportivo", hint: "Energía para entrenar y recuperarte", adjust: 0, cap: 0, protein: 1.6 },
  aumento_peso: { label: "Aumento de peso", hint: "Subir de peso de forma gradual", adjust: 0.1, cap: 500, protein: 1.6 },
  personalizado: { label: "Objetivo personalizado", hint: "Lo defines tú o tu nutriólogo", adjust: 0, cap: 0, protein: 1.4 },
};

export interface EstimateInput {
  age?: number; sex?: MetabolicSex; heightCm?: number; weightKg?: number; bodyFatPct?: number;
  activity?: ActivityLevel; goal?: GoalKey;
}
export type EstimateResult =
  | { ok: false; reason: "menor" | "faltan"; missing: string[]; message: string }
  | {
      ok: true; method: "mifflin" | "mifflin-promedio" | "katch";
      bmr: number; tdee: number; kcal: number; kcalRange: [number, number];
      protein: number; fat: number; carbs: number; fiber: number; water: number;
      notes: string[];
    };

const r = (x: number, step: number) => Math.round(x / step) * step;
export const ageFromBirthYear = (y?: number, now = new Date()) => (y ? now.getFullYear() - y : undefined);

/** Metabolismo basal (kcal/día). Sin sexo: promedio de ambas ecuaciones de Mifflin (difieren 166 kcal). */
export function bmr(i: { age: number; heightCm: number; weightKg: number; sex?: MetabolicSex; bodyFatPct?: number }) {
  if (i.bodyFatPct !== undefined) return { value: 370 + 21.6 * i.weightKg * (1 - i.bodyFatPct / 100), method: "katch" as const };
  const base = 10 * i.weightKg + 6.25 * i.heightCm - 5 * i.age;
  if (i.sex === "masculino") return { value: base + 5, method: "mifflin" as const };
  if (i.sex === "femenino") return { value: base - 161, method: "mifflin" as const };
  return { value: base - 78, method: "mifflin-promedio" as const };
}

/**
 * Estimación completa. No genera objetivos si falta un dato indispensable o si la persona es menor de edad
 * (las ecuaciones no están validadas en menores y no se deben sugerir déficits: mejor con un profesional).
 */
export function estimate(i: EstimateInput): EstimateResult {
  const missing: string[] = [];
  if (i.age === undefined) missing.push("edad");
  if (i.heightCm === undefined) missing.push("estatura");
  if (i.weightKg === undefined) missing.push("peso actual");
  if (i.age !== undefined && i.age < 18) return { ok: false, reason: "menor", missing: [], message: "Para menores de 18 años no calculamos objetivos automáticos. Captura los que te indique tu nutriólogo o pediatra." };
  if (missing.length) return { ok: false, reason: "faltan", missing, message: `Para estimar necesitamos: ${missing.join(", ")}.` };
  const age = i.age!, heightCm = i.heightCm!, weightKg = i.weightKg!;
  const goal = GOALS[i.goal ?? "mantenimiento"]; const act = ACTIVITY[i.activity ?? "ligero"];
  const notes: string[] = [];
  const b = bmr({ age, heightCm, weightKg, sex: i.sex, bodyFatPct: i.bodyFatPct });
  if (b.method === "mifflin-promedio") notes.push("Sin sexo para las fórmulas usamos el promedio de ambas; el gasto real puede variar ±85 kcal más.");
  if (b.method === "katch") notes.push("Usamos tu porcentaje de grasa (fórmula de Katch-McArdle).");
  if (!i.activity) notes.push("Sin nivel de actividad suponemos «ligero».");
  const tdee = b.value * act.factor;
  const h = heightCm / 100; const bmi = weightKg / (h * h);
  // Cambio por objetivo, limitado en kcal y nunca por debajo del metabolismo basal estimado.
  let delta = goal.adjust * tdee;
  if (goal.cap) delta = Math.max(-goal.cap, Math.min(goal.cap, delta));
  if (delta < 0 && bmi < 18.5) { delta = 0; notes.push("Con tu peso y estatura no sugerimos un déficit: usamos tu mantenimiento. Si quieres cambiar tu composición, consúltalo con un profesional."); }
  let kcal = tdee + delta;
  if (kcal < b.value) { kcal = b.value; notes.push("El objetivo se limitó a tu metabolismo basal estimado: no recomendamos ir por debajo."); }
  kcal = r(kcal, 50);
  // Proteína sobre un peso de referencia: con IMC > 30 se usa el peso equivalente a IMC 27.5 para no sobreestimar.
  const refKg = bmi > 30 ? 27.5 * h * h : weightKg;
  if (bmi > 30) notes.push("La proteína se calcula sobre un peso de referencia, no sobre el peso total.");
  const protein = r(goal.protein * refKg, 5);
  const fat = r(Math.max(0.6 * refKg, (kcal * 0.27) / 9), 5);
  const carbs = Math.max(0, r((kcal - protein * 4 - fat * 9) / 4, 5));
  if (carbs < 100) notes.push("Quedan pocos carbohidratos con estos números; revísalos con tu nutriólogo.");
  const fiber = Math.max(25, r((kcal / 1000) * 14, 1));
  const water = Math.max(1500, Math.min(4000, r(weightKg * 35, 100)));
  return {
    ok: true, method: b.method, bmr: r(b.value, 10), tdee: r(tdee, 10), kcal,
    kcalRange: [r(kcal * 0.9, 50), r(kcal * 1.1, 50)], protein, fat, carbs, fiber, water, notes,
  };
}

/** Objetivos para guardar: los mismos en días de entreno y de descanso (la persona puede afinarlos después). */
export function toTargets(e: Extract<EstimateResult, { ok: true }>): Record<DayType, Targets> {
  const t: Targets = { kcal: e.kcal, protein: e.protein, fat: e.fat, carbs: e.carbs, fiber: e.fiber, water: e.water };
  return { entreno: { ...t }, descanso: { ...t } };
}

/** Datos de entrada desde el perfil guardado y el último peso. */
export function inputFromProfile(p: Profile, weightKg?: number, now = new Date()): EstimateInput {
  return { age: ageFromBirthYear(p.birthYear, now), sex: p.sex, heightCm: p.heightCm, weightKg, bodyFatPct: p.bodyFatPct, activity: p.activity, goal: p.goal };
}

/** Qué tan completo está el perfil (para la tarjeta «Completa tu perfil»). */
export function profileCompleteness(p: Profile, name: string, hasWeight: boolean) {
  const items: [string, boolean][] = [
    ["nombre", !!name.trim()], ["edad", !!p.birthYear], ["estatura", !!p.heightCm], ["peso", hasWeight],
    ["actividad", !!p.activity], ["entrenamiento", p.trainingDays !== undefined], ["objetivo", !!p.goal],
  ];
  return { done: items.filter((x) => x[1]).length, total: items.length, missing: items.filter((x) => !x[1]).map((x) => x[0]) };
}

/** Semana tipo a partir de los días de entrenamiento por semana (repartidos; editable en Perfil). Índice 0 = domingo. */
export function weekPatternFor(days: number): DayType[] {
  const order = [1, 3, 5, 2, 4, 6, 0]; // lun, mié, vie, mar, jue, sáb, dom
  const on = new Set(order.slice(0, Math.max(0, Math.min(7, days))));
  return Array.from({ length: 7 }, (_, i) => (on.has(i) ? "entreno" : "descanso"));
}
