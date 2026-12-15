// Esquema de los datos persistidos: valores por defecto, validación estricta, reparación y migraciones.
// No depende del store para poder usarse en el arranque, en la pantalla de recuperación y en las pruebas.
import { DEFAULT_MICRO_REFS, NUTRIENTS, type NutrientKey } from "@/data/nutrients";
import { MEALS, type DataState, type Profile, type Settings } from "./types";

/** Versión actual de la forma de los datos. Súbela y agrega una migración cada vez que cambie DataState. */
export const DATA_VERSION = 3;
export const STORE_KEY = "bitacora-v1";

export const defaultProfile = (): Profile => ({ secondaryGoals: [], diet: { prefs: [] }, units: { weight: "kg", height: "cm" } });

export const defaultSettings = (): Settings => ({
  name: "",
  theme: "system",
  targets: { entreno: {}, descanso: {} },
  weekPattern: ["descanso", "entreno", "entreno", "descanso", "entreno", "entreno", "descanso"],
  microRefs: { ...DEFAULT_MICRO_REFS },
  reminders: { water: true, meals: true, mealTimes: ["08:30", "14:30", "20:30"], supplements: true, backup: true },
  onboarded: false,
  includeToday: false,
  profile: defaultProfile(),
  targetsHistory: [],
});

export const emptyData = (): DataState => ({
  entries: [], water: [], weights: [], supplements: [], suppLogs: [], purchases: [], templates: [],
  customFoods: [], favorites: [], dayTypes: {}, settings: defaultSettings(),
});

export const COLLECTIONS = ["entries", "water", "weights", "supplements", "suppLogs", "purchases", "templates", "customFoods"] as const;
export type CollectionKey = (typeof COLLECTIONS)[number];

// ---------------------------------------------------------------------------
// Validadores pequeños y componibles. Cada uno agrega mensajes en español a `errs`.
// ---------------------------------------------------------------------------
type Check = (x: unknown, path: string, errs: string[]) => void;
const OPT = Symbol("opcional");
type Opt = Check & { [OPT]?: true };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isISODate = (x: unknown): x is string => {
  if (typeof x !== "string" || !DATE_RE.test(x)) return false;
  const [y, m, d] = x.split("-").map(Number); const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

const str: Check = (x, p, e) => { if (typeof x !== "string") e.push(`${p}: debe ser texto`); };
const nonEmpty: Check = (x, p, e) => { if (typeof x !== "string" || !x.trim()) e.push(`${p}: debe ser texto no vacío`); };
const bool: Check = (x, p, e) => { if (typeof x !== "boolean") e.push(`${p}: debe ser verdadero o falso`); };
const date: Check = (x, p, e) => { if (!isISODate(x)) e.push(`${p}: fecha inválida (se espera AAAA-MM-DD)`); };
const time: Check = (x, p, e) => { if (typeof x !== "string" || !TIME_RE.test(x)) e.push(`${p}: hora inválida (se espera HH:mm)`); };
const num = (o: { min?: number; max?: number; gt?: number; int?: boolean } = {}): Check => (x, p, e) => {
  if (typeof x !== "number" || !Number.isFinite(x)) { e.push(`${p}: debe ser un número`); return; }
  if (o.int && !Number.isInteger(x)) e.push(`${p}: debe ser un número entero`);
  if (o.min !== undefined && x < o.min) e.push(`${p}: debe ser al menos ${o.min}`);
  if (o.gt !== undefined && x <= o.gt) e.push(`${p}: debe ser mayor que ${o.gt}`);
  if (o.max !== undefined && x > o.max) e.push(`${p}: debe ser como máximo ${o.max}`);
};
const oneOf = (vals: readonly string[]): Check => (x, p, e) => { if (typeof x !== "string" || !vals.includes(x)) e.push(`${p}: valor no permitido (${String(x)})`); };
const opt = (c: Check): Opt => Object.assign((x: unknown, p: string, e: string[]) => { if (x !== undefined) c(x, p, e); }, { [OPT]: true as const });
const arr = (item: Check, o: { len?: number } = {}): Check => (x, p, e) => {
  if (!Array.isArray(x)) { e.push(`${p}: debe ser una lista`); return; }
  if (o.len !== undefined && x.length !== o.len) e.push(`${p}: debe tener ${o.len} elementos`);
  x.forEach((v, i) => item(v, `${p}[${i}]`, e));
};
const obj = (shape: Record<string, Check>): Check => (x, p, e) => {
  if (!isObj(x)) { e.push(`${p}: debe ser un objeto`); return; }
  for (const [k, c] of Object.entries(shape)) {
    if (x[k] === undefined && !(c as Opt)[OPT]) { e.push(`${p}.${k}: falta`); continue; }
    c(x[k], `${p}.${k}`, e);
  }
};
const record = (key: Check, val: Check): Check => (x, p, e) => {
  if (!isObj(x)) { e.push(`${p}: debe ser un objeto`); return; }
  for (const [k, v] of Object.entries(x)) { if (v === undefined) continue; key(k, `${p} (clave «${k}»)`, e); val(v, `${p}.${k}`, e); }
};

const NUTRIENT_KEYS = NUTRIENTS.map((n) => n.key) as readonly NutrientKey[];
const nutrients: Check = record(oneOf(NUTRIENT_KEYS), num({ min: 0 }));
const FOOD_STATES = ["crudo", "cocido", "listo", "platillo"] as const;
const MEAL_KEYS = MEALS.map((m) => m.key);
const DAY_TYPES = ["entreno", "descanso"] as const;
const UNITS = ["mg", "g", "µg", "UI", "kcal"] as const;

const snapshot = obj({ name: nonEmpty, brand: opt(str), unit: oneOf(["g", "ml"]), per100: nutrients, quality: oneOf(["estimado", "etiqueta"]), state: oneOf(FOOD_STATES) });
const flags = { demo: opt(bool) };

export const VALIDATORS: Record<CollectionKey, Check> = {
  entries: obj({ id: nonEmpty, date, time, meal: oneOf(MEAL_KEYS), foodId: nonEmpty, food: snapshot, grams: num({ gt: 0, max: 20000 }), qty: num({ min: 0 }), servingLabel: str, planned: opt(bool), createdAt: num(), ...flags }),
  water: obj({ id: nonEmpty, date, time, ml: num({ gt: 0, max: 20000 }), ...flags }),
  weights: obj({ id: nonEmpty, date, kg: num({ min: 20, max: 400 }), ...flags }),
  supplements: obj({
    id: nonEmpty, brand: str, name: nonEmpty, form: oneOf(["cápsula", "tableta", "polvo", "líquido", "gomita"]), servingLabel: str,
    totalPerServing: opt(obj({ amount: num({ min: 0 }), unit: oneOf(UNITS), label: str })),
    ingredients: arr(obj({ key: oneOf([...NUTRIENT_KEYS, "custom"]), name: str, amount: num({ min: 0 }), unit: oneOf(UNITS) })),
    dosePerIntake: num({ gt: 0 }), times: arr(time), days: arr(num({ min: 0, max: 6, int: true })), startDate: date, expiryDate: opt(date),
    price: opt(num({ min: 0 })), servingsPerContainer: opt(num({ min: 0 })), inventory: num({ min: 0 }), reorderDays: num({ min: 0 }),
    active: bool, notes: opt(str), createdAt: num(), pauses: opt(arr(obj({ from: date, to: opt(date) }))), ...flags,
  }),
  suppLogs: obj({ id: nonEmpty, suppId: nonEmpty, date, time, servings: num({ gt: 0 }), slot: opt(time), ...flags }),
  purchases: obj({ id: nonEmpty, suppId: nonEmpty, date, price: num({ min: 0 }), servings: num({ min: 0 }), ...flags }),
  templates: obj({ id: nonEmpty, name: str, items: arr(obj({ foodId: nonEmpty, food: snapshot, grams: num({ gt: 0 }), qty: num({ min: 0 }), servingLabel: str, meal: oneOf(MEAL_KEYS) })), createdAt: num(), ...flags }),
  customFoods: obj({
    id: nonEmpty, name: nonEmpty, brand: opt(str), category: str, state: oneOf(FOOD_STATES), unit: oneOf(["g", "ml"]), per100: nutrients,
    servings: arr(obj({ label: str, g: num({ gt: 0 }) })), aliases: opt(str), quality: oneOf(["estimado", "etiqueta"]), source: oneOf(["base", "receta", "propio", "off"]),
    ingredients: opt(arr(obj({ foodId: nonEmpty, g: num({ min: 0 }) }))),
  }),
};

export const GOAL_KEYS = ["perdida_grasa", "ganar_musculo", "recomposicion", "mantenimiento", "habitos", "rendimiento", "aumento_peso", "personalizado"] as const;
export const ACTIVITY_KEYS = ["sedentario", "ligero", "moderado", "activo", "muy_activo"] as const;
export const DIET_KEYS = ["vegetariano", "vegano", "pescetariano", "sin_lactosa", "sin_gluten", "sin_cerdo", "sin_mariscos", "sin_nueces", "bajo_sodio"] as const;
const targets = obj({ kcal: opt(num({ min: 0 })), protein: opt(num({ min: 0 })), fat: opt(num({ min: 0 })), carbs: opt(num({ min: 0 })), fiber: opt(num({ min: 0 })), water: opt(num({ min: 0 })), sodium: opt(num({ min: 0 })) });
const thisYear = new Date().getFullYear();
const profile = obj({
  birthYear: opt(num({ min: thisYear - 110, max: thisYear - 10, int: true })), sex: opt(oneOf(["masculino", "femenino"])),
  heightCm: opt(num({ min: 100, max: 250 })), bodyFatPct: opt(num({ min: 3, max: 70 })), activity: opt(oneOf(ACTIVITY_KEYS)),
  trainingDays: opt(num({ min: 0, max: 7, int: true })), goal: opt(oneOf(GOAL_KEYS)), secondaryGoals: arr(oneOf(GOAL_KEYS)), customGoal: opt(str),
  diet: obj({ prefs: arr(oneOf(DIET_KEYS)), avoid: opt(str) }), units: obj({ weight: oneOf(["kg", "lb"]), height: oneOf(["cm", "ftin"]) }),
  targetsSource: opt(oneOf(["estimado", "personalizado", "nutriologo"])),
  estimate: opt(obj({ at: str, method: oneOf(["mifflin", "mifflin-promedio", "katch"]), bmr: num({ min: 0 }), tdee: num({ min: 0 }), targets })),
  setupAt: opt(str), hidePrompt: opt(bool),
});
const targetsPeriod = obj({ until: date, targets: obj({ entreno: targets, descanso: targets }) });
/** Validadores de cada campo de Settings (se usan uno por uno para poder reparar campo por campo). */
export const SETTINGS_FIELDS: Record<keyof Settings, Check> = {
  name: str, theme: oneOf(["dark", "light", "system"]), targets: obj({ entreno: targets, descanso: targets }), targetsDemo: opt(bool),
  weekPattern: arr(oneOf(DAY_TYPES), { len: 7 }), microRefs: record(oneOf(NUTRIENT_KEYS), num({ gt: 0 })), goalWeight: opt(num({ min: 30, max: 300 })),
  reminders: obj({ water: bool, meals: bool, supplements: bool, backup: bool, mealTimes: arr(str) }), onboarded: bool, includeToday: bool,
  lastBackupAt: opt(str), backupSnoozeUntil: opt(date),
  mascots: opt(oneOf(["ambos", "bro", "bun", "ninguno"])), motion: opt(oneOf(["sistema", "reducido"])),
  profile, targetsHistory: arr(targetsPeriod),
};
const OPTIONAL_SETTINGS = new Set<keyof Settings>(["targetsDemo", "goalWeight", "lastBackupAt", "backupSnoozeUntil", "mascots", "motion"]);
const favorites = arr(nonEmpty);
const dayTypes = record(date, oneOf(DAY_TYPES));

function run(c: Check, x: unknown, path: string) { const e: string[] = []; c(x, path, e); return e; }

/** Valida un DataState completo o parcial (las colecciones ausentes se aceptan si `partial`). Devuelve la lista de errores. */
export function validateData(d: unknown, opts: { partial?: boolean } = {}): string[] {
  if (!isObj(d)) return ["datos: debe ser un objeto"];
  const errs: string[] = [];
  for (const k of COLLECTIONS) {
    if (d[k] === undefined) { if (!opts.partial) errs.push(`${k}: falta`); continue; }
    errs.push(...run(arr(VALIDATORS[k]), d[k], k));
    if (Array.isArray(d[k])) { // ids duplicados dentro de la misma colección
      const seen = new Set<string>();
      (d[k] as { id?: unknown }[]).forEach((x, i) => { if (isObj(x) && typeof x.id === "string") { if (seen.has(x.id)) errs.push(`${k}[${i}].id: repetido (${x.id})`); seen.add(x.id); } });
    }
  }
  if (d.favorites !== undefined || !opts.partial) errs.push(...run(favorites, d.favorites, "favorites"));
  if (d.dayTypes !== undefined || !opts.partial) errs.push(...run(dayTypes, d.dayTypes, "dayTypes"));
  if (d.settings !== undefined || !opts.partial) {
    if (!isObj(d.settings)) errs.push("settings: debe ser un objeto");
    else for (const [k, c] of Object.entries(SETTINGS_FIELDS) as [keyof Settings, Check][]) {
      const v = d.settings[k];
      if (v === undefined) { if (!OPTIONAL_SETTINGS.has(k)) errs.push(`settings.${k}: falta`); continue; }
      errs.push(...run(c, v, `settings.${k}`));
    }
  }
  return errs;
}

export interface RepairReport { issues: string[]; removed: number; fixedSettings: string[] }
/**
 * Repara datos guardados: conserva todo lo válido, aparta lo que no lo es y rellena ajustes dañados con valores por defecto.
 * No inventa registros. Quien la llama debe guardar antes una copia del original (los registros apartados viven ahí).
 */
export function repairData(raw: unknown): { data: DataState; report: RepairReport } {
  const src = isObj(raw) ? raw : {};
  const data = emptyData(); const report: RepairReport = { issues: [], removed: 0, fixedSettings: [] };
  if (!isObj(raw)) report.issues.push("Los datos guardados no tenían la forma esperada.");
  for (const k of COLLECTIONS) {
    const list = src[k];
    if (list === undefined) continue;
    if (!Array.isArray(list)) { report.issues.push(`${k}: no era una lista y se apartó.`); report.removed++; continue; }
    const seen = new Set<string>(); const keep: unknown[] = [];
    list.forEach((x, i) => {
      const e = run(VALIDATORS[k], x, `${k}[${i}]`);
      const id = isObj(x) && typeof x.id === "string" ? x.id : "";
      if (!e.length && seen.has(id)) e.push(`${k}[${i}].id: repetido`);
      if (e.length) { report.removed++; report.issues.push(e[0]); } else { seen.add(id); keep.push(x); }
    });
    (data as unknown as Record<string, unknown[]>)[k] = keep;
  }
  if (Array.isArray(src.favorites)) data.favorites = src.favorites.filter((x): x is string => typeof x === "string" && !!x);
  if (isObj(src.dayTypes)) for (const [k, v] of Object.entries(src.dayTypes)) if (isISODate(k) && (v === "entreno" || v === "descanso")) data.dayTypes[k] = v;
  const def = defaultSettings(); const s = isObj(src.settings) ? src.settings : {};
  const out: Record<string, unknown> = { ...def };
  for (const [k, c] of Object.entries(SETTINGS_FIELDS) as [keyof Settings, Check][]) {
    let v = s[k];
    if (k === "reminders" && isObj(v)) v = { ...def.reminders, ...v }; // campos nuevos de recordatorios
    if (k === "profile" && isObj(v)) v = repairProfile(v);
    if (k === "microRefs" && isObj(v)) v = Object.fromEntries(Object.entries(v).filter(([nk, nv]) => NUTRIENT_KEYS.includes(nk as NutrientKey) && typeof nv === "number" && nv > 0));
    if (v === undefined) { if (!OPTIONAL_SETTINGS.has(k) && isObj(src.settings)) report.fixedSettings.push(k); continue; }
    if (run(c, v, k).length) { report.fixedSettings.push(k); report.issues.push(`settings.${k}: valor dañado, se restauró el valor por defecto.`); continue; }
    out[k] = v;
  }
  data.settings = out as unknown as Settings;
  return { data, report };
}

/** Repara el perfil campo por campo: lo inválido se quita (no se inventa), lo válido se conserva. */
function repairProfile(v: Record<string, unknown>): Record<string, unknown> {
  const def = defaultProfile() as unknown as Record<string, unknown>; const out: Record<string, unknown> = { ...def };
  for (const [k, val] of Object.entries(v)) {
    const probe = { ...def, [k]: val };
    if (!run(profile, probe, "p").length) out[k] = val;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Migraciones. migrations[n] convierte datos de la versión n a la n+1. Deben tolerar datos incompletos.
// ---------------------------------------------------------------------------
const addDay = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); const t = new Date(y, m - 1, d + 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };

export const migrations: Record<number, (d: Record<string, unknown>) => Record<string, unknown>> = {
  // v1 → v2: recordatorio de respaldo, opción de incluir el día en curso y pausas de suplementos con fecha.
  1: (d) => {
    const settings = isObj(d.settings) ? { ...d.settings } : undefined;
    if (settings) {
      if (settings.includeToday === undefined) settings.includeToday = false;
      if (isObj(settings.reminders) && settings.reminders.backup === undefined) settings.reminders = { ...settings.reminders, backup: true };
    }
    const logs = Array.isArray(d.suppLogs) ? (d.suppLogs as Record<string, unknown>[]) : [];
    const supplements = Array.isArray(d.supplements) ? (d.supplements as unknown[]).map((s) => {
      if (!isObj(s) || s.active !== false || s.pauses !== undefined) return s;
      // En v1 pausar borraba el historial. La pausa empieza el día después de la última toma registrada (o al inicio).
      const last = logs.filter((l) => isObj(l) && l.suppId === s.id && isISODate(l.date)).map((l) => l.date as string).sort().pop();
      const from = last ? addDay(last) : isISODate(s.startDate) ? s.startDate : undefined;
      return from ? { ...s, pauses: [{ from }] } : s;
    }) : d.supplements;
    return { ...d, ...(settings ? { settings } : {}), ...(supplements !== undefined ? { supplements } : {}) };
  },
  // v2 → v3: perfil personal e historial de objetivos. Solo agrega; no toca registros ni objetivos existentes.
  // Quien ya tenía objetivos los capturó a mano (la app no los calculaba), así que se marcan como «personalizado».
  2: (d) => {
    if (!isObj(d.settings)) return d;
    const s = d.settings;
    const t = isObj(s.targets) ? Object.values(s.targets) : [];
    const had = t.some((x) => isObj(x) && Object.values(x).some((n) => typeof n === "number" && n > 0));
    const profile = isObj(s.profile) ? s.profile : { ...defaultProfile(), ...(had && !s.targetsDemo ? { targetsSource: "personalizado" } : {}), ...(s.onboarded ? { setupAt: "migrado" } : {}) };
    return { ...d, settings: { ...s, profile, targetsHistory: Array.isArray(s.targetsHistory) ? s.targetsHistory : [] } };
  },
};

/** Lleva datos de `from` a DATA_VERSION. Lanza un error si vienen de una versión más nueva que esta app. */
export function migrateData<T>(d: T, from: number): T {
  if (!Number.isInteger(from) || from < 1) from = 1;
  if (from > DATA_VERSION) throw new Error(`Los datos son de una versión más nueva de Bitácora (v${from}). Actualiza la app antes de cargarlos.`);
  let cur = d as unknown;
  for (let v = from; v < DATA_VERSION; v++) if (isObj(cur)) cur = migrations[v](cur);
  return cur as T;
}

// ---------------------------------------------------------------------------
// Respaldos JSON
// ---------------------------------------------------------------------------
export interface ParsedBackup { data: Partial<DataState>; version: number; counts: Record<string, number> }
export class BackupError extends Error { constructor(message: string, readonly details: string[] = []) { super(message); } }

/** Lee y valida un respaldo completo. Si hay un solo error, rechaza todo el archivo (no hay importaciones parciales). */
export function parseBackup(text: string): ParsedBackup {
  let j: unknown;
  try { j = JSON.parse(text); } catch { throw new BackupError("El archivo no es un JSON válido."); }
  if (!isObj(j) || j.app !== "bitacora" || !isObj(j.data)) throw new BackupError("Ese archivo no es un respaldo de Bitácora.");
  const version = j.version === undefined ? 1 : Number(j.version);
  if (!Number.isInteger(version) || version < 1) throw new BackupError("El respaldo no indica una versión válida.");
  let data: Record<string, unknown>;
  try { data = migrateData(j.data, version); } catch (e) { throw new BackupError((e as Error).message); }
  const errs = validateData(data, { partial: true });
  if (errs.length) throw new BackupError(`El respaldo tiene ${errs.length} ${errs.length === 1 ? "dato inválido" : "datos inválidos"}; no se importó nada.`, errs.slice(0, 20));
  const counts: Record<string, number> = {};
  for (const k of COLLECTIONS) if (Array.isArray(data[k])) counts[k] = (data[k] as unknown[]).length;
  return { data: data as Partial<DataState>, version, counts };
}

/** Combina un respaldo válido con los datos actuales sin modificarlos: devuelve un estado nuevo y cuántos registros agrega. */
export function mergeBackup(cur: DataState, inc: Partial<DataState>): { next: DataState; added: number } {
  let added = 0;
  const merge = <T extends { id: string }>(a: T[], b: T[] | undefined): T[] => {
    if (!b) return a; const ids = new Set(a.map((x) => x.id)); const extra = b.filter((x) => !ids.has(x.id)); added += extra.length; return [...a, ...extra];
  };
  const next: DataState = {
    entries: merge(cur.entries, inc.entries), water: merge(cur.water, inc.water), weights: mergeWeights(cur.weights, inc.weights, () => added++),
    supplements: merge(cur.supplements, inc.supplements), suppLogs: merge(cur.suppLogs, inc.suppLogs), purchases: merge(cur.purchases, inc.purchases),
    templates: merge(cur.templates, inc.templates), customFoods: merge(cur.customFoods, inc.customFoods),
    favorites: Array.from(new Set([...cur.favorites, ...(inc.favorites ?? [])])),
    dayTypes: { ...(inc.dayTypes ?? {}), ...cur.dayTypes },
    settings: inc.settings ? { ...cur.settings, ...inc.settings, onboarded: true, lastBackupAt: latest(cur.settings.lastBackupAt, inc.settings.lastBackupAt) } : cur.settings,
  };
  return { next, added };
}
// Un solo peso por fecha: si ya hay uno ese día, se conserva el actual.
function mergeWeights(a: DataState["weights"], b: DataState["weights"] | undefined, onAdd: () => void) {
  if (!b) return a; const ids = new Set(a.map((x) => x.id)); const dates = new Set(a.map((x) => x.date)); const out = [...a];
  for (const w of b) if (!ids.has(w.id) && !dates.has(w.date)) { out.push(w); dates.add(w.date); onAdd(); }
  return out;
}
const latest = (a?: string, b?: string) => (!a ? b : !b ? a : a > b ? a : b);

/** Extrae solo los datos (sin funciones ni estado de interfaz) para respaldos y validaciones. */
export function pickData(s: Record<string, unknown>): DataState {
  const d = {} as Record<string, unknown>;
  for (const k of [...COLLECTIONS, "favorites", "dayTypes", "settings"]) d[k] = s[k];
  return d as unknown as DataState;
}
export function backupJSON(s: DataState, exportedAt = new Date().toISOString()) {
  return JSON.stringify({ app: "bitacora", version: DATA_VERSION, exportedAt, data: pickData(s as unknown as Record<string, unknown>) }, null, 0);
}
