// Fase 2B: motor de estimación, perfil, migración v2 → v3, historial de objetivos y unidades.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { get, set, clear } from "idb-keyval";
import { bmr, estimate, toTargets, weekPatternFor, profileCompleteness, ageFromBirthYear } from "@/store/energy";
import { DATA_VERSION, STORE_KEY, backupJSON, defaultProfile, defaultSettings, migrateData, parseBackup, repairData, validateData } from "@/store/schema";
import { withTargetsHistory } from "@/store/store";
import { goalsForDay, targetsFor } from "@/store/calc";
import { cmToFtIn, ftInToCm, fmtWeight, lbToKg, weightIn, weightToKg } from "@/lib/units";
import { parseDecimal } from "@/lib/utils";
import { entry, state } from "./helpers";

const adult = { age: 30, heightCm: 175, weightKg: 75 };

describe("metabolismo basal (Mifflin-St Jeor / Katch-McArdle)", () => {
  it("coincide con la ecuación publicada", () => {
    // 10·75 + 6.25·175 − 5·30 = 1693.75
    expect(bmr({ ...adult, sex: "masculino" }).value).toBeCloseTo(1698.75, 2);
    expect(bmr({ ...adult, sex: "femenino" }).value).toBeCloseTo(1532.75, 2);
    expect(bmr(adult).value).toBeCloseTo(1615.75, 2); // promedio de ambas
    expect(bmr(adult).method).toBe("mifflin-promedio");
    // Katch: 370 + 21.6 × 75 × 0.8 = 1666
    expect(bmr({ ...adult, bodyFatPct: 20 })).toEqual({ value: 1666, method: "katch" });
  });
});

describe("estimación de objetivos", () => {
  it("mantenimiento: gasto = basal × actividad, redondeado sin falsa precisión", () => {
    const e = estimate({ ...adult, sex: "masculino", activity: "moderado", goal: "mantenimiento" });
    if (!e.ok) throw new Error(e.message);
    expect(e.tdee).toBe(2630); // 1698.75 × 1.55 = 2633 → decenas
    expect(e.kcal % 50).toBe(0);
    expect(e.kcal).toBe(2650);
    expect(e.protein % 5).toBe(0);
    expect(e.kcalRange[0]).toBeLessThan(e.kcal);
    // los macros cuadran con las calorías (±25 kcal por redondeo)
    expect(Math.abs(e.protein * 4 + e.carbs * 4 + e.fat * 9 - e.kcal)).toBeLessThanOrEqual(25);
  });
  it("pérdida de grasa: déficit moderado con límite, nunca bajo el basal", () => {
    const e = estimate({ ...adult, sex: "masculino", activity: "activo", goal: "perdida_grasa" });
    if (!e.ok) throw new Error();
    expect(e.tdee - e.kcal).toBeLessThanOrEqual(525); // tope de 500 + redondeo
    const tiny = estimate({ age: 60, heightCm: 150, weightKg: 45, sex: "femenino", activity: "sedentario", goal: "perdida_grasa" });
    if (!tiny.ok) throw new Error();
    expect(tiny.kcal).toBeGreaterThanOrEqual(tiny.bmr - 25);
  });
  it("recomposición no es pérdida de peso: sin déficit, más proteína y sin peso meta", () => {
    const rec = estimate({ ...adult, sex: "femenino", activity: "moderado", goal: "recomposicion" });
    const loss = estimate({ ...adult, sex: "femenino", activity: "moderado", goal: "perdida_grasa" });
    if (!rec.ok || !loss.ok) throw new Error();
    expect(rec.kcal).toBeGreaterThan(loss.kcal);
    expect(Math.abs(rec.kcal - rec.tdee)).toBeLessThanOrEqual(25);
    expect(rec.protein).toBe(150); // 2.0 g/kg × 75
    const s = state({ settings: { ...defaultSettings(), profile: { ...defaultProfile(), goal: "recomposicion" } } });
    expect(s.settings.goalWeight).toBeUndefined();
    expect(validateData(s)).toEqual([]);
  });
  it("ganancia muscular y aumento de peso: superávit pequeño y limitado", () => {
    const e = estimate({ ...adult, sex: "masculino", activity: "ligero", goal: "ganar_musculo" });
    if (!e.ok) throw new Error();
    expect(e.kcal - e.tdee).toBeGreaterThan(0);
    expect(e.kcal - e.tdee).toBeLessThanOrEqual(375);
  });
  it("menores de edad: no hay objetivos automáticos", () => {
    const e = estimate({ age: 16, heightCm: 165, weightKg: 55, goal: "perdida_grasa" });
    expect(e.ok).toBe(false);
    if (!e.ok) expect(e.reason).toBe("menor");
  });
  it("datos incompletos: dice qué falta y no inventa", () => {
    const e = estimate({ age: 30, weightKg: 70 });
    expect(e.ok).toBe(false);
    if (!e.ok) expect(e.missing).toEqual(["estatura"]);
  });
  it("con IMC > 30 la proteína usa un peso de referencia", () => {
    const e = estimate({ age: 40, heightCm: 170, weightKg: 120, sex: "masculino", goal: "mantenimiento" });
    if (!e.ok) throw new Error();
    expect(e.protein).toBeLessThan(1.4 * 120);
    expect(e.notes.join(" ")).toMatch(/peso de referencia/);
  });
  it("fibra y agua quedan en rangos razonables", () => {
    for (const w of [45, 70, 140]) {
      const e = estimate({ age: 35, heightCm: 170, weightKg: w, sex: "femenino" });
      if (!e.ok) throw new Error();
      expect(e.fiber).toBeGreaterThanOrEqual(25);
      expect(e.water).toBeGreaterThanOrEqual(1500);
      expect(e.water).toBeLessThanOrEqual(4000);
    }
  });
  it("toTargets usa los mismos objetivos en entreno y descanso", () => {
    const e = estimate({ ...adult, sex: "masculino" }); if (!e.ok) throw new Error();
    const t = toTargets(e); expect(t.entreno).toEqual(t.descanso); expect(t.entreno.kcal).toBe(e.kcal);
  });
});

describe("perfil", () => {
  it("semana tipo a partir de días de entrenamiento", () => {
    expect(weekPatternFor(3).filter((d) => d === "entreno")).toHaveLength(3);
    expect(weekPatternFor(0).every((d) => d === "descanso")).toBe(true);
    expect(weekPatternFor(9).every((d) => d === "entreno")).toBe(true);
  });
  it("completitud del perfil", () => {
    expect(profileCompleteness(defaultProfile(), "", false).done).toBe(0);
    const c = profileCompleteness({ ...defaultProfile(), birthYear: 1995, heightCm: 170, goal: "recomposicion" }, "Ana", true);
    expect(c.missing).toEqual(["actividad", "entrenamiento"]);
  });
  it("edad desde el año de nacimiento", () => expect(ageFromBirthYear(1996, new Date(2026, 11, 15))).toBe(30));
  it("valida rangos: estatura, grasa, días y valores desconocidos", () => {
    const bad = (p: object) => validateData(state({ settings: { ...defaultSettings(), profile: { ...defaultProfile(), ...p } } as never }));
    expect(bad({ heightCm: 90 }).length).toBeGreaterThan(0);
    expect(bad({ heightCm: 300 }).length).toBeGreaterThan(0);
    expect(bad({ bodyFatPct: 90 }).length).toBeGreaterThan(0);
    expect(bad({ trainingDays: 8 }).length).toBeGreaterThan(0);
    expect(bad({ trainingDays: 2.5 }).length).toBeGreaterThan(0);
    expect(bad({ goal: "volverse_vegano" }).length).toBeGreaterThan(0);
    expect(bad({ heightCm: 172.5, trainingDays: 4 })).toEqual([]);
  });
  it("reparar un perfil dañado conserva lo válido y quita solo lo inválido", () => {
    const raw = state({ settings: { ...defaultSettings(), profile: { ...defaultProfile(), heightCm: 9999, goal: "recomposicion", diet: { prefs: ["vegano"] } } } as never });
    const { data } = repairData(raw);
    expect(data.settings.profile.heightCm).toBeUndefined();
    expect(data.settings.profile.goal).toBe("recomposicion");
    expect(data.settings.profile.diet.prefs).toEqual(["vegano"]);
  });
});

describe("migración v2 → v3", () => {
  const v2 = () => {
    const s = { ...state({ entries: [entry("2026-11-01", 500)], weights: [{ id: "w", date: "2026-11-01", kg: 80 }] }) } as unknown as Record<string, unknown> & { settings: Record<string, unknown> };
    const { profile: _p, targetsHistory: _h, ...settings } = s.settings; void _p; void _h;
    return { ...s, settings: { ...settings, onboarded: true, goalWeight: 75, targets: { entreno: { kcal: 2400, protein: 160 }, descanso: { kcal: 2100 } } } };
  };
  it("agrega perfil e historial sin tocar registros ni objetivos", () => {
    const before = v2(); const out = migrateData(structuredClone(before), 2) as unknown as typeof before & { settings: { profile: { targetsSource: string; setupAt: string }; targetsHistory: unknown[] } };
    expect(out.entries).toEqual(before.entries);
    expect(out.weights).toEqual(before.weights);
    expect(out.settings.targets).toEqual(before.settings.targets);
    expect(out.settings.goalWeight).toBe(75);
    expect(out.settings.profile.targetsSource).toBe("personalizado"); // los capturó a mano
    expect(out.settings.profile.setupAt).toBe("migrado"); // no se le obliga a repetir la bienvenida
    expect(out.settings.targetsHistory).toEqual([]);
    expect(validateData(out)).toEqual([]);
  });
  it("respaldos v1 y v2 se importan y quedan en v3", () => {
    const b2 = JSON.stringify({ app: "bitacora", version: 2, data: v2() });
    const p = parseBackup(b2);
    expect(p.version).toBe(2);
    expect(p.data.settings?.profile).toBeDefined();
    const { settings: _s, ...noSettings } = v2(); void _s;
    expect(() => parseBackup(JSON.stringify({ app: "bitacora", data: noSettings }))).not.toThrow();
  });
  it("el respaldo actual incluye el perfil (ida y vuelta)", () => {
    const s = state({ settings: { ...defaultSettings(), name: "Ana", profile: { ...defaultProfile(), birthYear: 1994, heightCm: 168.5, goal: "recomposicion", sex: "femenino", units: { weight: "lb", height: "ftin" }, diet: { prefs: ["sin_lactosa"], avoid: "cacahuate" } } } });
    const p = parseBackup(backupJSON(s));
    expect(p.version).toBe(DATA_VERSION);
    expect(p.data.settings?.profile).toEqual(s.settings.profile);
  });
});

describe("historial de objetivos: cambiar metas no reescribe días pasados", () => {
  const old = { entreno: { kcal: 2000, protein: 120 }, descanso: { kcal: 2000, protein: 120 } };
  const nuevo = { entreno: { kcal: 2600, protein: 180 }, descanso: { kcal: 2600, protein: 180 } };
  it("el día anterior conserva los objetivos que tenía", () => {
    const prev = { ...defaultSettings(), targets: old };
    const next = withTargetsHistory(prev, { ...prev, targets: nuevo }, "2026-12-15");
    expect(next.targetsHistory).toEqual([{ until: "2026-12-14", targets: old }]);
    const st = state({ settings: next, entries: [entry("2026-12-10", 2000, 100)] });
    expect(targetsFor(st, "2026-12-10").kcal).toBe(2000);
    expect(targetsFor(st, "2026-12-15").kcal).toBe(2600);
    expect(goalsForDay(st, "2026-12-10").find((g) => g.key === "kcal")?.met).toBe(true);
  });
  it("varios cambios el mismo día crean un solo periodo; sin objetivos previos no se guarda nada", () => {
    const prev = { ...defaultSettings(), targets: old };
    const a = withTargetsHistory(prev, { ...prev, targets: nuevo }, "2026-12-15");
    const b = withTargetsHistory(a, { ...a, targets: old }, "2026-12-15");
    expect(b.targetsHistory).toHaveLength(1);
    const empty = defaultSettings();
    expect(withTargetsHistory(empty, { ...empty, targets: nuevo }, "2026-12-15").targetsHistory).toEqual([]);
  });
});

describe("unidades y decimales", () => {
  it("kg ↔ lb y cm ↔ ft/in", () => {
    expect(weightIn(80, "lb")).toBe(176.4);
    expect(lbToKg(176.37)).toBeCloseTo(80, 1);
    expect(weightToKg(80, "kg")).toBe(80);
    expect(fmtWeight(72.35, "kg")).toMatch(/^72\.[34] kg$/);
    expect(cmToFtIn(175)).toEqual({ ft: 5, inch: 9 });
    expect(cmToFtIn(182.8)).toEqual({ ft: 6, inch: 0 });
    expect(ftInToCm(5, 9)).toBe(175.3);
  });
  it("estatura y peso con coma decimal", () => {
    expect(parseDecimal("172,5")).toBe(172.5);
    expect(parseDecimal("80.4")).toBe(80.4);
  });
});

describe("persistencia del perfil y migración real en IndexedDB", () => {
  beforeEach(async () => { await clear(); });
  async function fresh() {
    vi.resetModules(); const mod = await import("@/store/store");
    await vi.waitFor(() => expect(mod.useStore.getState().hydrated).toBe(true)); return mod.useStore;
  }
  it("datos v2 guardados: se migran, se conserva todo y se guarda copia antes de migrar", async () => {
    const s = state({ entries: [entry("2026-11-01", 500)] }) as unknown as { settings: Record<string, unknown> };
    delete s.settings.profile; delete s.settings.targetsHistory;
    const raw = JSON.stringify({ state: s, version: 2 });
    await set(STORE_KEY, raw);
    const useStore = await fresh();
    expect(useStore.getState().entries).toHaveLength(1);
    expect(useStore.getState().settings.profile.units.weight).toBe("kg");
    const copy = JSON.parse((await get("bitacora-antes-de-v3")) as string);
    expect(copy.raw).toBe(raw);
  });
  it("el perfil sobrevive a cerrar y abrir la app", async () => {
    let useStore = await fresh();
    useStore.getState().updateProfile({ heightCm: 170.5, goal: "recomposicion" });
    useStore.getState().setTargets({ entreno: { kcal: 2300 }, descanso: { kcal: 2300 } }, "estimado");
    await vi.waitFor(async () => expect(JSON.parse((await get(STORE_KEY)) as string).state.settings.profile.heightCm).toBe(170.5));
    useStore = await fresh();
    expect(useStore.getState().settings.profile.goal).toBe("recomposicion");
    expect(useStore.getState().settings.profile.targetsSource).toBe("estimado");
    expect(useStore.getState().settings.targets.entreno.kcal).toBe(2300);
  });
});

describe("Sin recomendaciones extremas con IMC bajo", () => {
  it("con IMC < 18.5 la pérdida de grasa no aplica déficit", () => {
    const e = estimate({ age: 25, sex: "femenino", heightCm: 170, weightKg: 50, activity: "ligero", goal: "perdida_grasa" });
    const m = estimate({ age: 25, sex: "femenino", heightCm: 170, weightKg: 50, activity: "ligero", goal: "mantenimiento" });
    expect(e.ok && m.ok).toBe(true);
    if (e.ok && m.ok) { expect(e.kcal).toBe(m.kcal); expect(e.notes.join(" ")).toMatch(/no sugerimos un déficit/); }
  });
});
