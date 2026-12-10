import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";
import type { Food } from "@/data/foods";
import { DEFAULT_MICRO_REFS } from "@/data/nutrients";
import { uid, nowHM, todayISO } from "@/lib/utils";
import type { DataState, DayType, LogEntry, MealKey, Purchase, Settings, Supplement, SuppLog, Template, TemplateItem, WaterEntry, WeightEntry } from "./types";
import { buildDemo } from "./demo";

const idbStorage: StateStorage = {
  getItem: async (name) => (await idbGet(name)) ?? null,
  setItem: async (name, value) => { await idbSet(name, value); },
  removeItem: async (name) => { await idbDel(name); },
};

export const defaultSettings = (): Settings => ({
  name: "",
  theme: "dark",
  targets: { entreno: {}, descanso: {} },
  weekPattern: ["descanso", "entreno", "entreno", "descanso", "entreno", "entreno", "descanso"],
  microRefs: { ...DEFAULT_MICRO_REFS },
  reminders: { water: true, meals: true, mealTimes: ["08:30", "14:30", "20:30"], supplements: true },
  onboarded: false,
});

export const emptyData = (): DataState => ({
  entries: [], water: [], weights: [], supplements: [], suppLogs: [], purchases: [], templates: [],
  customFoods: [], favorites: [], dayTypes: {}, settings: defaultSettings(),
});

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
  logSupplement: (suppId: string, date: string, servings: number, slot?: string) => void;
  deleteSuppLog: (id: string) => void;
  addPurchase: (p: Omit<Purchase, "id">, addInventory?: boolean) => void;
  deletePurchase: (id: string) => void;
  setDayType: (date: string, t: DayType) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  addCustomFood: (f: Food) => void;
  deleteCustomFood: (id: string) => void;
  toggleFavorite: (foodId: string) => void;
  saveTemplate: (name: string, items: TemplateItem[]) => void;
  deleteTemplate: (id: string) => void;
  applyTemplate: (id: string, date: string, planned: boolean, meal?: MealKey) => number;
  loadDemo: () => void;
  clearDemo: () => void;
  importData: (d: Partial<DataState>) => { added: number };
  resetAll: () => void;
}

export type Store = DataState & Actions & { hydrated: boolean };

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
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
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
      clearDemo: () => set((s) => ({
        entries: s.entries.filter((x) => !x.demo), water: s.water.filter((x) => !x.demo), weights: s.weights.filter((x) => !x.demo),
        supplements: s.supplements.filter((x) => !x.demo), suppLogs: s.suppLogs.filter((x) => !x.demo), purchases: s.purchases.filter((x) => !x.demo), templates: s.templates.filter((x) => !x.demo),
        settings: s.settings.targetsDemo ? { ...s.settings, targets: { entreno: {}, descanso: {} }, targetsDemo: false } : s.settings,
      })),
      importData: (d) => {
        const s = get(); let added = 0;
        const merge = <T extends { id: string }>(cur: T[], inc: unknown): T[] => {
          if (!Array.isArray(inc)) return cur;
          const ids = new Set(cur.map((x) => x.id));
          const extra = (inc as T[]).filter((x) => x && typeof x.id === "string" && !ids.has(x.id));
          added += extra.length; return [...cur, ...extra];
        };
        set({
          entries: merge(s.entries, d.entries), water: merge(s.water, d.water), weights: merge(s.weights, d.weights),
          supplements: merge(s.supplements, d.supplements), suppLogs: merge(s.suppLogs, d.suppLogs), purchases: merge(s.purchases, d.purchases),
          templates: merge(s.templates, d.templates), customFoods: merge(s.customFoods, d.customFoods),
          favorites: Array.from(new Set([...s.favorites, ...(Array.isArray(d.favorites) ? d.favorites.filter((x) => typeof x === "string") : [])])),
          dayTypes: { ...(d.dayTypes && typeof d.dayTypes === "object" ? d.dayTypes : {}), ...s.dayTypes },
          settings: d.settings && typeof d.settings === "object" ? { ...s.settings, ...d.settings, onboarded: true } : s.settings,
        });
        return { added };
      },
      resetAll: () => set({ ...emptyData(), settings: { ...defaultSettings(), onboarded: true } }),
    }),
    {
      name: "bitacora-v1",
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: (s) => {
        const { hydrated, ...rest } = s;
        const data: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(rest)) if (typeof v !== "function") data[k] = v;
        return data as unknown as Store;
      },
      onRehydrateStorage: () => (state) => { useStore.setState({ hydrated: true }); void state; },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<DataState>;
        return { ...current, ...p, settings: { ...defaultSettings(), ...(p.settings ?? {}), reminders: { ...defaultSettings().reminders, ...(p.settings?.reminders ?? {}) } } };
      },
    },
  ),
);
