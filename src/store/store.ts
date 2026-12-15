import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Food } from "@/data/foods";
import { uid, nowHM, todayISO, shiftDate } from "@/lib/utils";
import { finishHydration, persistStorage, saveRescueCopy, setPendingNotice, writeKey, PREIMPORT_KEY } from "@/lib/storage";
import type { DataState, DayType, LogEntry, MealKey, Profile, Purchase, Settings, Targets, TargetsSource, Supplement, SuppLog, Template, TemplateItem, WaterEntry, WeightEntry } from "./types";
import { buildDemo } from "./demo";
import { DATA_VERSION, STORE_KEY, defaultSettings, emptyData, mergeBackup, migrateData, pickData, repairData, validateData } from "./schema";

export { defaultSettings, emptyData };

interface Actions {
  addEntry: (e: Omit<LogEntry, "id" | "createdAt">) => void;
  updateEntry: (id: string, patch: Partial<LogEntry>) => void;
  deleteEntry: (id: string) => void;
  copyMeal: (fromDate: string, meal: MealKey, toDate: string, toMeal: MealKey, planned?: boolean) => number;
  markEaten: (ids: string[]) => void;
  addWater: (date: string, ml: number) => void;
  deleteWater: (id: string) => void;
  addWeight: (date: string, kg: number) => void;
  deleteWeight: (id: string) => void;
  upsertSupplement: (s: Supplement) => void;
  deleteSupplement: (id: string) => void;
  setSupplementActive: (id: string, active: boolean, date?: string) => void;
  logSupplement: (suppId: string, date: string, servings: number, slot?: string) => void;
  deleteSuppLog: (id: string) => void;
  addPurchase: (p: Omit<Purchase, "id">, addInventory?: boolean) => void;
  deletePurchase: (id: string) => void;
  setDayType: (date: string, t: DayType) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Cambia parte del perfil (se combina con lo que ya hay). */
  updateProfile: (patch: Partial<Profile>) => void;
  /** Aplica objetivos nuevos y anota de dónde salen. Los días anteriores conservan los objetivos que tenían. */
  setTargets: (targets: Record<DayType, Targets>, source: TargetsSource, estimate?: Profile["estimate"]) => void;
  addCustomFood: (f: Food) => void;
  deleteCustomFood: (id: string) => void;
  toggleFavorite: (foodId: string) => void;
  saveTemplate: (name: string, items: TemplateItem[]) => void;
  deleteTemplate: (id: string) => void;
  applyTemplate: (id: string, date: string, planned: boolean, meal?: MealKey) => number;
  loadDemo: () => void;
  clearDemo: () => void;
  /** Importa un respaldo ya validado (parseBackup). Es atómico: o se aplica todo o nada. Guarda antes una copia para deshacer. */
  importData: (d: Partial<DataState>) => Promise<{ added: number }>;
  /** Reemplaza todos los datos por un estado completo y válido (deshacer importación, restaurar copia). */
  replaceData: (d: DataState) => void;
  resetAll: () => void;
}

export type Store = DataState & Actions & { hydrated: boolean };

/**
 * Historial de objetivos: si los objetivos cambian hoy, los que había valen hasta ayer.
 * Así el cumplimiento de días pasados no se recalcula con objetivos nuevos (regla: el perfil no reescribe el historial).
 * Varios cambios el mismo día solo crean un periodo. No se guarda el periodo si los objetivos eran de demostración o estaban vacíos.
 */
export function withTargetsHistory(prev: Settings, next: Settings, today = todayISO()): Settings {
  if (prev.targets === next.targets || JSON.stringify(prev.targets) === JSON.stringify(next.targets)) return next;
  const empty = !Object.values(prev.targets).some((t) => Object.values(t).some((n) => typeof n === "number" && n > 0));
  if (empty || prev.targetsDemo) return next;
  const until = shiftDate(today, -1);
  const hist = prev.targetsHistory ?? [];
  if (hist.some((h) => h.until >= until)) return next; // ya hay un periodo que cubre hasta ayer
  return { ...next, targetsHistory: [...hist, { until, targets: prev.targets }].sort((a, b) => a.until.localeCompare(b.until)) };
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...emptyData(),
      hydrated: false,

      addEntry: (e) => set((s) => ({ entries: [...s.entries, { ...e, id: uid(), createdAt: Date.now() }] })),
      updateEntry: (id, patch) => set((s) => ({ entries: s.entries.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
      deleteEntry: (id) => set((s) => ({ entries: s.entries.filter((x) => x.id !== id) })),
      copyMeal: (fromDate, meal, toDate, toMeal, planned = false) => {
        const src = get().entries.filter((x) => x.date === fromDate && x.meal === meal && !x.planned);
        const copies = src.map((x) => ({ ...x, id: uid(), date: toDate, meal: toMeal, planned, demo: false, createdAt: Date.now() }));
        set((s) => ({ entries: [...s.entries, ...copies] }));
        return copies.length;
      },
      markEaten: (ids) => set((s) => ({ entries: s.entries.map((x) => (ids.includes(x.id) ? { ...x, planned: false } : x)) })),

      addWater: (date, ml) => set((s) => ({ water: [...s.water, { id: uid(), date, time: nowHM(), ml }] as WaterEntry[] })),
      deleteWater: (id) => set((s) => ({ water: s.water.filter((w) => w.id !== id) })),
      addWeight: (date, kg) => set((s) => ({ weights: [...s.weights.filter((w) => w.date !== date), { id: uid(), date, kg }] as WeightEntry[] })),
      deleteWeight: (id) => set((s) => ({ weights: s.weights.filter((w) => w.id !== id) })),

      upsertSupplement: (sp) => set((s) => {
        const exists = s.supplements.some((x) => x.id === sp.id);
        return { supplements: exists ? s.supplements.map((x) => (x.id === sp.id ? sp : x)) : [...s.supplements, sp] };
      }),
      deleteSupplement: (id) => set((s) => ({
        supplements: s.supplements.filter((x) => x.id !== id),
        suppLogs: s.suppLogs.filter((l) => l.suppId !== id),
        purchases: s.purchases.filter((p) => p.suppId !== id),
      })),
      setSupplementActive: (id, active, date = todayISO()) => set((s) => ({
        supplements: s.supplements.map((x) => {
          if (x.id !== id || x.active === active) return x;
          const pauses = [...(x.pauses ?? [])];
          if (!active) pauses.push({ from: date });
          else { const open = pauses.findIndex((p) => !p.to); if (open >= 0) pauses[open] = pauses[open].from >= date ? { ...pauses[open], to: pauses[open].from } : { ...pauses[open], to: date }; }
          return { ...x, active, pauses: pauses.filter((p) => !p.to || p.to > p.from) };
        }),
      })),
      logSupplement: (suppId, date, servings, slot) => set((s) => ({
        suppLogs: [...s.suppLogs, { id: uid(), suppId, date, time: nowHM(), servings, slot } as SuppLog],
        supplements: s.supplements.map((x) => (x.id === suppId ? { ...x, inventory: Math.max(0, x.inventory - servings) } : x)),
      })),
      deleteSuppLog: (id) => set((s) => {
        const log = s.suppLogs.find((l) => l.id === id);
        return {
          suppLogs: s.suppLogs.filter((l) => l.id !== id),
          supplements: log ? s.supplements.map((x) => (x.id === log.suppId ? { ...x, inventory: x.inventory + log.servings } : x)) : s.supplements,
        };
      }),
      addPurchase: (p, addInventory = true) => set((s) => ({
        purchases: [...s.purchases, { ...p, id: uid() }],
        supplements: s.supplements.map((x) => (x.id === p.suppId ? { ...x, inventory: x.inventory + (addInventory ? p.servings : 0), price: p.price || x.price, servingsPerContainer: p.servings || x.servingsPerContainer } : x)),
      })),
      deletePurchase: (id) => set((s) => ({ purchases: s.purchases.filter((p) => p.id !== id) })),

      setDayType: (date, t) => set((s) => ({ dayTypes: { ...s.dayTypes, [date]: t } })),
      updateSettings: (patch) => set((s) => ({ settings: withTargetsHistory(s.settings, { ...s.settings, ...patch }) })),
      updateProfile: (patch) => set((s) => ({ settings: { ...s.settings, profile: { ...s.settings.profile, ...patch } } })),
      setTargets: (targets, source, estimate) => set((s) => {
        const next = { ...s.settings, targets, targetsDemo: false, profile: { ...s.settings.profile, targetsSource: source, ...(estimate ? { estimate } : {}) } };
        return { settings: withTargetsHistory(s.settings, next) };
      }),
      addCustomFood: (f) => set((s) => ({ customFoods: [...s.customFoods.filter((x) => x.id !== f.id), f] })),
      deleteCustomFood: (id) => set((s) => ({ customFoods: s.customFoods.filter((x) => x.id !== id), favorites: s.favorites.filter((x) => x !== id) })),
      toggleFavorite: (foodId) => set((s) => ({ favorites: s.favorites.includes(foodId) ? s.favorites.filter((x) => x !== foodId) : [...s.favorites, foodId] })),

      saveTemplate: (name, items) => set((s) => ({ templates: [...s.templates, { id: uid(), name, items, createdAt: Date.now() } as Template] })),
      deleteTemplate: (id) => set((s) => ({ templates: s.templates.filter((t) => t.id !== id) })),
      applyTemplate: (id, date, planned, meal) => {
        const t = get().templates.find((x) => x.id === id); if (!t) return 0;
        const list: LogEntry[] = t.items.map((it) => ({ ...it, meal: meal ?? it.meal, id: uid(), date, time: nowHM(), planned, createdAt: Date.now() }));
        set((s) => ({ entries: [...s.entries, ...list] }));
        return list.length;
      },

      loadDemo: () => {
        const s = get(); const demo = buildDemo(todayISO());
        const needsTargets = !s.settings.targets.entreno.kcal && !s.settings.targets.descanso.kcal;
        set({
          entries: [...s.entries.filter((x) => !x.demo), ...demo.entries],
          water: [...s.water.filter((x) => !x.demo), ...demo.water],
          weights: [...s.weights.filter((x) => !x.demo), ...demo.weights],
          supplements: [...s.supplements.filter((x) => !x.demo), ...demo.supplements],
          suppLogs: [...s.suppLogs.filter((x) => !x.demo), ...demo.suppLogs],
          purchases: [...s.purchases.filter((x) => !x.demo), ...demo.purchases],
          templates: [...s.templates.filter((x) => !x.demo), ...demo.templates],
          settings: needsTargets ? { ...s.settings, targets: demo.targets, targetsDemo: true, onboarded: true } : { ...s.settings, onboarded: true },
        });
      },
      clearDemo: () => set((s) => {
        // Un suplemento demo en el que registraste tomas reales se conserva (ya sin marca demo) para no dejar tomas huérfanas.
        const realLogs = s.suppLogs.filter((x) => !x.demo);
        const keepSupp = new Set(s.supplements.filter((x) => x.demo && realLogs.some((l) => l.suppId === x.id)).map((x) => x.id));
        return {
          entries: s.entries.filter((x) => !x.demo), water: s.water.filter((x) => !x.demo), weights: s.weights.filter((x) => !x.demo),
          supplements: s.supplements.filter((x) => !x.demo || keepSupp.has(x.id)).map((x) => (keepSupp.has(x.id) ? { ...x, demo: false } : x)),
          suppLogs: realLogs, purchases: s.purchases.filter((x) => !x.demo), templates: s.templates.filter((x) => !x.demo),
          settings: s.settings.targetsDemo ? { ...s.settings, targets: { entreno: {}, descanso: {} }, targetsDemo: false } : s.settings,
        };
      }),
      importData: async (d) => {
        const cur = pickData(get() as unknown as Record<string, unknown>);
        const { next, added } = mergeBackup(cur, d);
        const errs = validateData(next);
        if (errs.length) throw new Error("La combinación de datos no es válida: " + errs[0]);
        await writeKey(PREIMPORT_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data: cur })); // para «Deshacer»
        set(next);
        return { added };
      },
      replaceData: (d) => { const errs = validateData(d); if (errs.length) throw new Error(errs[0]); set(d); },
      resetAll: () => set({ ...emptyData(), settings: { ...defaultSettings(), onboarded: true } }),
    }),
    {
      name: STORE_KEY,
      version: DATA_VERSION,
      storage: persistStorage,
      partialize: (s) => pickData(s as unknown as Record<string, unknown>) as unknown as Store,
      migrate: (persisted, version) => migrateData(persisted, version) as Store,
      onRehydrateStorage: () => (_state, error) => { finishHydration(error); useStore.setState({ hydrated: true }); },
      merge: (persisted, current) => {
        if (persisted === undefined || persisted === null) return current;
        const { data, report } = repairData(persisted);
        if (report.removed || report.issues.length) {
          // Se guarda una copia intacta antes de usar la versión reparada; los registros apartados viven en esa copia.
          void saveRescueCopy(report.issues.slice(0, 5).join(" · ")).then((key) => setPendingNotice({ key, issues: report.issues, removed: report.removed }));
        }
        return { ...current, ...data };
      },
    },
  ),
);
