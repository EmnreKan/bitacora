import { describe, expect, it } from "vitest";
import { BackupError, DATA_VERSION, backupJSON, emptyData, mergeBackup, migrateData, parseBackup, repairData, validateData } from "@/store/schema";
import { buildDemo } from "@/store/demo";
import { entry, state, supp } from "./helpers";

const wrap = (data: unknown, version: number = DATA_VERSION) => JSON.stringify({ app: "bitacora", version, data });
const demoState = () => { const d = buildDemo("2026-12-10"); return state({ entries: d.entries, water: d.water, weights: d.weights, supplements: d.supplements, suppLogs: d.suppLogs, purchases: d.purchases, templates: d.templates }); };

describe("validación", () => {
  it("datos vacíos y datos demo son válidos", () => {
    expect(validateData(emptyData())).toEqual([]);
    expect(validateData(demoState())).toEqual([]);
  });
  it("detecta ids repetidos", () => {
    const e = entry("2026-12-01", 1);
    expect(validateData(state({ entries: [e, e] })).join()).toMatch(/repetido/);
  });
});

describe("parseBackup: estricto, todo o nada", () => {
  it("acepta un respaldo propio (ida y vuelta)", () => {
    const st = demoState();
    const p = parseBackup(backupJSON(st));
    expect(p.counts.entries).toBe(st.entries.length);
  });
  const rejects = (text: string, msg: RegExp) => { try { parseBackup(text); throw new Error("no lanzó"); } catch (e) { expect(e).toBeInstanceOf(BackupError); expect((e as Error).message).toMatch(msg); } };
  it("rechaza JSON roto, otra app y versiones futuras", () => {
    rejects("{nope", /JSON válido/);
    rejects(JSON.stringify({ app: "otra", data: {} }), /no es un respaldo/);
    rejects(wrap({}, DATA_VERSION + 1), /versión más nueva/);
  });
  it("rechaza los archivos que antes dejaban la app en blanco", () => {
    rejects(wrap({ settings: { ...state().settings, targets: null } }), /inválido/);
    const bad = { ...entry("2026-12-01", 1) } as Record<string, unknown>; delete bad.food;
    rejects(wrap({ entries: [bad] }), /inválido/);
  });
  it("rechaza números imposibles y fechas mal escritas", () => {
    rejects(wrap({ water: [{ id: "w", date: "2026-12-01", time: "08:00", ml: -5 }] }), /inválido/);
    rejects(wrap({ weights: [{ id: "p", date: "01/12/2026", kg: 70 }] }), /inválido/);
    rejects(wrap({ entries: [entry("2026-12-01", NaN)] }), /inválido/);
  });
  it("da detalles del error", () => {
    try { parseBackup(wrap({ water: [{ id: "w", date: "x", time: "08:00", ml: 1 }] })); } catch (e) { expect((e as BackupError).details[0]).toMatch(/water\[0\]\.date/); }
  });
  it("respaldos v1 sin versión se migran", () => {
    const p = parseBackup(JSON.stringify({ app: "bitacora", data: { supplements: [supp({ active: false })] } }));
    expect(p.version).toBe(1);
    expect(p.data.supplements![0].pauses).toEqual([{ from: "2026-01-01" }]);
  });
});

describe("migraciones", () => {
  it("v1 → v2 agrega ajustes nuevos sin tocar lo existente", () => {
    const v1 = { settings: { ...state().settings, includeToday: undefined, reminders: { water: true, meals: false, mealTimes: ["08:00", "14:00", "20:00"], supplements: true } }, entries: [entry("2026-12-01", 5)] };
    const out = migrateData(v1, 1) as typeof v1 & { settings: { includeToday: boolean; reminders: { backup: boolean; water: boolean } } };
    expect(out.settings.includeToday).toBe(false);
    expect(out.settings.reminders).toMatchObject({ backup: true, water: true });
    expect(out.entries).toBe(v1.entries);
  });
  it("un suplemento pausado en v1 conserva su historial hasta la última toma", () => {
    const out = migrateData({ supplements: [supp({ active: false })], suppLogs: [{ id: "l", suppId: "s1", date: "2026-11-30", time: "08:00", servings: 1 }] }, 1);
    expect(out.supplements[0].pauses).toEqual([{ from: "2026-12-01" }]);
  });
  it("no migra hacia atrás", () => expect(() => migrateData({}, DATA_VERSION + 1)).toThrow());
});

describe("reparación sin inventar datos", () => {
  it("conserva lo válido, aparta lo dañado y restaura ajustes por defecto", () => {
    const good = entry("2026-12-01", 100);
    const { data, report } = repairData({ entries: [good, { id: "x" }, null], water: "no", settings: { targets: null, name: "Ana" } });
    expect(data.entries).toEqual([good]);
    expect(data.water).toEqual([]);
    expect(report.removed).toBe(3);
    expect(data.settings.name).toBe("Ana");
    expect(data.settings.targets).toEqual(state().settings.targets);
    expect(validateData(data)).toEqual([]);
  });
});

describe("combinar respaldo", () => {
  it("no duplica ids ni pesos del mismo día y conserva lo actual", () => {
    const cur = state({ weights: [{ id: "a", date: "2026-12-01", kg: 70 }], entries: [entry("2026-12-01", 1, 100, { id: "e1" })] });
    const { next, added } = mergeBackup(cur, { weights: [{ id: "b", date: "2026-12-01", kg: 99 }, { id: "c", date: "2026-12-02", kg: 71 }], entries: [entry("2026-12-01", 1, 100, { id: "e1" })] });
    expect(next.weights.map((w) => w.kg)).toEqual([70, 71]);
    expect(next.entries).toHaveLength(1);
    expect(added).toBe(1);
    expect(cur.weights).toHaveLength(1); // no muta el estado actual
  });
});
