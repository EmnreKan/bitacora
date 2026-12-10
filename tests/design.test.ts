import { describe, expect, it } from "vitest";
import { emptyData, repairData, validateData } from "@/store/schema";
import { LINES, POSES, pick } from "@/mascots/states";

describe("Fase 2A: ajustes nuevos sin migración", () => {
  it("los datos de antes (sin mascots ni motion) siguen siendo válidos", () => {
    const d = emptyData(); delete (d.settings as Partial<typeof d.settings>).mascots; delete (d.settings as Partial<typeof d.settings>).motion;
    expect(validateData(d)).toEqual([]);
  });
  it("acepta los valores válidos y repara los inválidos sin tocar lo demás", () => {
    const d = emptyData(); d.settings.mascots = "bun"; d.settings.motion = "reducido"; d.settings.name = "Ana";
    expect(validateData(d)).toEqual([]);
    const bad = { ...d, settings: { ...d.settings, mascots: "dragón" as never } };
    expect(validateData(bad).length).toBeGreaterThan(0);
    const r = repairData(bad);
    expect(r.data.settings.name).toBe("Ana");
    expect(["ambos", "bro", "bun", "ninguno", undefined]).toContain(r.data.settings.mascots);
  });
});

describe("Bro & Bun", () => {
  it("los 10 estados dibujan un SVG para cada personaje y tienen frases", () => {
    expect(Object.keys(POSES)).toHaveLength(10);
    for (const [state, who] of Object.entries(POSES)) {
      for (const w of ["bro", "bun"] as const) {
        expect(who[w]()).toMatch(/^<svg[^>]*aria-hidden="true"/);
        expect(LINES[state as keyof typeof LINES][w].length).toBeGreaterThan(0);
      }
    }
  });
  it("las frases no hablan de peso, calorías, restricción ni suplementos", () => {
    const all = Object.values(LINES).flatMap((x) => [...x.bro, ...x.bun]).join(" ").toLowerCase();
    for (const w of ["kilo", "peso", "caloría", "kcal", "adelgaz", "dieta", "suplement", "grasa", "culpa", "malo"]) expect(all).not.toContain(w);
  });
  it("la elección es estable para la misma semilla", () => {
    expect(pick(["a", "b", "c"], "2026-12-10")).toBe(pick(["a", "b", "c"], "2026-12-10"));
  });
});
