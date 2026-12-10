import type { Food } from "@/data/foods";
import { norm } from "./utils";

const STOP = new Set(["de", "con", "la", "el", "y", "en", "a", "al", "del", "los", "las", "un", "una", "o", "mi", "me", "hoy", "comi", "para", "sin"]);
function lev(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (cur[j] < best) best = cur[j]; }
    if (best > max) return max + 1; prev = cur;
  }
  return prev[b.length];
}
const cache = new WeakMap<Food, { tokens: string[]; full: string[] }>();
function index(f: Food) {
  let x = cache.get(f);
  if (!x) {
    const all = norm([f.name, f.brand ?? "", f.aliases ?? "", f.category].join(" "));
    x = { tokens: Array.from(new Set(all.split(" ").filter((w) => w && !STOP.has(w)))), full: [norm(f.name), ...(f.aliases ? [norm(f.aliases)] : [])] };
    cache.set(f, x);
  }
  return x;
}
/** Búsqueda tolerante a acentos y faltas de ortografía. */
export function searchFoods(foods: Food[], q: string, limit = 30): Food[] {
  const nq = norm(q); const qt = nq.split(" ").filter((w) => w && !STOP.has(w));
  if (!qt.length) return [];
  const scored: [number, Food][] = [];
  for (const f of foods) {
    const { tokens, full } = index(f); let score = 0; let hit = 0;
    for (const w of qt) {
      let best = 0;
      for (const t of tokens) {
        let s = 0;
        if (t === w) s = 3;
        else if (w.length >= 3 && (t.startsWith(w) || (w.startsWith(t) && t.length >= 4))) s = 2.2;
        else { const mx = w.length >= 7 ? 2 : w.length >= 4 ? 1 : 0; if (mx && lev(w, t, mx) <= mx) s = 1.6; else if (w.length >= 4 && t.includes(w)) s = 1.2; }
        if (s > best) best = s;
      }
      if (best > 0) { hit++; score += best; }
    }
    if (!hit || hit < Math.ceil(qt.length * 0.5)) continue;
    if (full[0] === nq) score += 4; else if (full.some((x) => x.startsWith(nq))) score += 2.5; else if (full.some((x) => x.includes(nq))) score += 1.5;
    score = score / qt.length + hit * 0.3 + (f.source === "propio" || f.source === "off" ? 0.3 : 0);
    scored.push([score, f]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map((x) => x[1]);
}
