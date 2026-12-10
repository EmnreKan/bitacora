import type { Food } from "@/data/foods";
import type { Nutrients } from "@/data/nutrients";

// Open Food Facts: base abierta de productos empacados (incluye México). Se consulta desde el teléfono, solo cuando el usuario lo pide.
type OffProduct = { code?: string; product_name?: string; product_name_es?: string; brands?: string; nutriments?: Record<string, number | string>; serving_quantity?: number | string; serving_size?: string; quantity?: string };

function num(v: unknown) { const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN; return isFinite(n) ? n : undefined; }
function toFood(p: OffProduct): Food | null {
  const nm = p.nutriments ?? {}; const name = (p.product_name_es || p.product_name || "").trim();
  const kcal = num(nm["energy-kcal_100g"]) ?? (num(nm["energy_100g"]) !== undefined ? (num(nm["energy_100g"]) as number) / 4.184 : undefined);
  if (!name || kcal === undefined) return null;
  const g = (k: string, f = 1) => { const v = num(nm[k]); return v === undefined ? undefined : v * f; };
  const per100: Nutrients = {
    kcal, protein: g("proteins_100g"), carbs: g("carbohydrates_100g"), fat: g("fat_100g"), fiber: g("fiber_100g"), sugar: g("sugars_100g"),
    sodium: g("sodium_100g", 1000), calcium: g("calcium_100g", 1000), iron: g("iron_100g", 1000), potassium: g("potassium_100g", 1000), magnesium: g("magnesium_100g", 1000),
    vitC: g("vitamin-c_100g", 1000), vitD: g("vitamin-d_100g", 1e6), vitB12: g("vitamin-b12_100g", 1e6),
  };
  Object.keys(per100).forEach((k) => (per100 as Record<string, unknown>)[k] === undefined && delete (per100 as Record<string, unknown>)[k]);
  const sq = num(p.serving_quantity);
  const liquid = /ml|l\b/i.test(p.quantity ?? "") || /ml/i.test(p.serving_size ?? "");
  return {
    id: "off-" + (p.code || name), name, brand: p.brands?.split(",")[0]?.trim() || undefined, category: "Productos", state: "listo", unit: liquid ? "ml" : "g", per100,
    servings: [...(sq ? [{ label: `1 porción (${p.serving_size || sq + (liquid ? " ml" : " g")})`, g: sq }] : []), { label: liquid ? "100 ml" : "100 g", g: 100 }],
    quality: "etiqueta", source: "off",
  };
}
async function getJSON(url: string, ms = 9000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
export async function searchOFF(q: string): Promise<Food[]> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=24&lc=es&fields=code,product_name,product_name_es,brands,nutriments,serving_quantity,serving_size,quantity`;
  const d = await getJSON(url);
  return ((d?.products ?? []) as OffProduct[]).map(toFood).filter((x): x is Food => !!x);
}
export async function barcodeOFF(code: string): Promise<Food | null> {
  const d = await getJSON(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=code,product_name,product_name_es,brands,nutriments,serving_quantity,serving_size,quantity`);
  return d?.product ? toFood({ ...d.product, code }) : null;
}
