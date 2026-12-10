// Persistencia real sobre IndexedDB (falso, en memoria): hidratación, reparación, importación y demo.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { get, set, keys, clear } from "idb-keyval";
import { DATA_VERSION, STORE_KEY, defaultSettings } from "@/store/schema";
import { entry, state, supp } from "./helpers";

async function freshStore() {
  vi.resetModules();
  const mod = await import("@/store/store");
  const storage = await import("@/lib/storage");
  await vi.waitFor(() => expect(mod.useStore.getState().hydrated).toBe(true));
  return { useStore: mod.useStore, storage };
}
const saved = async () => JSON.parse((await get(STORE_KEY)) as string);

beforeEach(async () => { await clear(); });

describe("hidratación y recuperación", () => {
  it("lee datos válidos v2 sin cambios", async () => {
    const e = entry("2026-12-01", 100);
    await set(STORE_KEY, JSON.stringify({ state: state({ entries: [e] }), version: DATA_VERSION }));
    const { useStore, storage } = await freshStore();
    expect(useStore.getState().entries).toEqual([e]);
    expect(storage.getPendingNotice()).toBeNull();
  });
  it("migra datos v1 guardados", async () => {
    const v1 = state({ supplements: [supp({ active: false })] }) as unknown as Record<string, unknown>;
    await set(STORE_KEY, JSON.stringify({ state: v1, version: 1 }));
    const { useStore } = await freshStore();
    expect(useStore.getState().supplements[0].pauses).toEqual([{ from: "2026-01-01" }]);
    await vi.waitFor(async () => expect((await saved()).version).toBe(DATA_VERSION));
  });
  it("repara datos dañados, guarda copia intacta y no deja la app en blanco", async () => {
    const bad = { ...state(), settings: { ...defaultSettings(), targets: null }, entries: [entry("2026-12-01", 100), { id: "roto" }] };
    await set(STORE_KEY, JSON.stringify({ state: bad, version: DATA_VERSION }));
    const { useStore, storage } = await freshStore();
    expect(useStore.getState().settings.targets).toEqual(defaultSettings().targets);
    expect(useStore.getState().entries).toHaveLength(1);
    const notice = storage.getPendingNotice()!;
    expect(notice.removed).toBe(1);
    const copy = JSON.parse((await get(notice.key)) as string);
    expect(JSON.parse(copy.raw).state.entries).toHaveLength(2); // la copia conserva el original completo
  });
  it("JSON ilegible: se guarda copia de rescate y se avisa", async () => {
    await set(STORE_KEY, "{esto no es json");
    const { storage } = await freshStore();
    expect(storage.getPendingNotice()).not.toBeNull();
    expect((await keys()).some((k) => String(k).startsWith(storage.RESCUE_PREFIX))).toBe(true);
  });
  it("datos de una versión futura: falla sin sobrescribir", async () => {
    const raw = JSON.stringify({ state: state(), version: DATA_VERSION + 5 });
    await set(STORE_KEY, raw);
    const { useStore, storage } = await freshStore();
    expect(storage.storageStatus().phase).toBe("failed");
    useStore.getState().addWater("2026-12-01", 250);
    await new Promise((r) => setTimeout(r, 20));
    expect(await get(STORE_KEY)).toBe(raw);
  });
});

describe("acciones", () => {
  it("pausar y reanudar guarda el rango y conserva el historial", async () => {
    const { useStore } = await freshStore();
    useStore.setState({ supplements: [supp()] });
    useStore.getState().setSupplementActive("s1", false, "2026-12-05");
    useStore.getState().setSupplementActive("s1", true, "2026-12-08");
    expect(useStore.getState().supplements[0]).toMatchObject({ active: true, pauses: [{ from: "2026-12-05", to: "2026-12-08" }] });
  });
  it("eliminar demo no deja tomas huérfanas ni borra datos reales", async () => {
    const { useStore } = await freshStore();
    useStore.getState().loadDemo();
    const demoSupp = useStore.getState().supplements[0];
    useStore.getState().logSupplement(demoSupp.id, "2026-12-10", 1, demoSupp.times[0]);
    useStore.getState().addWater("2026-12-10", 300);
    useStore.getState().clearDemo();
    const s = useStore.getState();
    expect(s.entries.every((e) => !e.demo) && s.water.every((w) => !w.demo)).toBe(true);
    expect(s.water.map((w) => w.ml)).toEqual([300]);
    expect(s.suppLogs).toHaveLength(1);
    expect(s.supplements.map((x) => x.id)).toEqual([demoSupp.id]);
    expect(s.supplements[0].demo).toBe(false);
  });
  it("importar es atómico y se puede deshacer", async () => {
    const { useStore, storage } = await freshStore();
    useStore.getState().addWater("2026-12-01", 250);
    const before = useStore.getState().water;
    const { added } = await useStore.getState().importData({ water: [{ id: "nuevo", date: "2026-12-02", time: "09:00", ml: 500 }] });
    expect(added).toBe(1);
    expect(useStore.getState().water).toHaveLength(2);
    const copy = JSON.parse((await get(storage.PREIMPORT_KEY)) as string);
    expect(copy.data.water).toEqual(before);
    useStore.getState().replaceData(copy.data);
    expect(useStore.getState().water).toEqual(before);
  });
  it("una combinación inválida no cambia nada", async () => {
    const { useStore } = await freshStore();
    useStore.getState().addWater("2026-12-01", 250);
    const snap = useStore.getState().water;
    await expect(useStore.getState().importData({ water: [{ id: "x", date: "mal", time: "09:00", ml: 1 }] as never })).rejects.toThrow();
    expect(useStore.getState().water).toBe(snap);
  });
  it("los cambios se guardan en IndexedDB", async () => {
    const { useStore } = await freshStore();
    useStore.getState().addWater("2026-12-01", 250);
    await vi.waitFor(async () => expect((await saved()).state.water).toHaveLength(1));
  });
});
