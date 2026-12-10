import { describe, expect, it } from "vitest";
import { BASE_FOODS } from "@/data/foods";
import { CATALOG, RECIPES } from "@/data/recipes";

const f = (id: string) => CATALOG.find((x) => x.id === id)!;
describe("catálogo nutrimental", () => {
  it("ids únicos", () => expect(new Set(CATALOG.map((x) => x.id)).size).toBe(CATALOG.length));
  it("las recetas tienen nutrientes calculados", () => { for (const r of RECIPES) expect(r.per100.kcal, r.id).toBeGreaterThan(0); });
  it("variantes con y sin sal (USDA SR Legacy)", () => {
    expect(f("arroz-cocido").per100.sodium).toBe(1);
    expect(f("arroz-cocido-sal").per100.sodium).toBe(382);
    expect(f("pasta-cocida-sal").per100.sodium).toBe(131);
    expect(f("frijol-cocido").per100.sodium).toBe(237);
    expect(f("frijol-cocido-sin-sal").per100.sodium).toBe(1);
    expect(f("papa").per100.sodium).toBe(241);
    expect(f("papa-sin-sal").per100.sodium).toBe(5);
  });
  it("valores corregidos con fuente", () => {
    expect(f("sardina").per100).toMatchObject({ protein: 20.9, epa: 531, dha: 864 });
    expect(f("camaron").per100).toMatchObject({ kcal: 99, sodium: 111 });
    expect(f("molida-cocida").per100).toMatchObject({ kcal: 272, fat: 17.4 });
  });
  it("ningún nutriente negativo ni NaN", () => {
    for (const x of BASE_FOODS) for (const [k, v] of Object.entries(x.per100)) expect(Number.isFinite(v) && v! >= 0, `${x.id}.${k}`).toBe(true);
  });
});
