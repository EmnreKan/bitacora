import * as React from "react";
import { ArrowLeft, Barcode, ChefHat, Loader2, Minus, Plus, ScanLine, Search, Star, Trash2, Globe, PencilLine } from "lucide-react";
import type { Food, FoodState } from "@/data/foods";
import { CATALOG, RECIPES } from "@/data/recipes";
import { addNutrients, MICRO_KEYS, NUTRIENT, scaleNutrients, type NutrientKey, type Nutrients } from "@/data/nutrients";
import { catalogWith, findFood, recentFoodIds, snapshot, snapshotFood } from "@/store/calc";
import { useStore } from "@/store/store";
import { MEALS, type MealKey } from "@/store/types";
import { useUI } from "@/lib/ui-store";
import { searchFoods } from "@/lib/search";
import { barcodeOFF, searchOFF } from "@/lib/off";
import { cn, fmt, nowHM, parseDecimal, todayISO, uid } from "@/lib/utils";
import { Badge, Button, Field, Input, Select, Sheet, Switch, toast } from "@/components/ui";

type View = "search" | "amount" | "custom" | "recipe";

export function StateBadge({ food }: { food: Pick<Food, "state" | "quality" | "source"> }) {
  const label: Record<FoodState, string> = { crudo: "Crudo", cocido: "Cocido", listo: "", platillo: "Platillo" };
  return <>
    {label[food.state] && <Badge tone={food.state === "crudo" ? "info" : food.state === "cocido" ? "warn" : "neutral"}>{label[food.state]}</Badge>}
    {food.quality === "etiqueta" && <Badge tone="brand">Etiqueta</Badge>}
  </>;
}

function perServing(f: Food) { const s = f.servings[0]; return { s, n: scaleNutrients(f.per100, (s?.g ?? 100) / 100) }; }

function FoodRow({ f, onPick, fav, onFav }: { f: Food; onPick: () => void; fav: boolean; onFav: () => void }) {
  const { s, n } = perServing(f);
  return (
    <div className="flex items-center gap-2 border-b border-line/70 last:border-0">
      <button onClick={onPick} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2.5 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5"><span className="truncate font-medium text-ink">{f.name}</span><StateBadge food={f} /></div>
          <p className="truncate text-[12.5px] text-muted">{[f.brand, s?.label].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[14px] font-semibold num">{fmt(n.kcal)} <span className="text-[11px] font-medium text-muted">kcal</span></p>
          <p className="text-[11.5px] text-muted num">P {fmt(n.protein)} · G {fmt(n.fat)} · C {fmt(n.carbs)}</p>
        </div>
      </button>
      <button onClick={onFav} aria-label={fav ? "Quitar de favoritos" : "Agregar a favoritos"} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-faint hover:text-warn">
        <Star size={17} className={fav ? "fill-warn text-warn" : ""} />
      </button>
    </div>
  );
}

export function NutrientGrid({ n, compact }: { n: Nutrients; compact?: boolean }) {
  const main: { k: NutrientKey; c: string }[] = [{ k: "protein", c: "text-protein" }, { k: "fat", c: "text-fat" }, { k: "carbs", c: "text-carbs" }, { k: "fiber", c: "text-fiber" }];
  return (
    <div className={cn("grid grid-cols-4 gap-2", compact && "gap-1")}>
      {main.map(({ k, c }) => (
        <div key={k} className="rounded-xl border border-line bg-raised px-2.5 py-2">
          <p className="flex items-center gap-1 truncate text-[11.5px] font-medium text-muted"><span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full bg-current", c)} />{k === "carbs" ? "Carbos" : NUTRIENT[k].label}</p>
          <p className="text-[16px] font-semibold num">{fmt(n[k], 1)}<span className="ml-0.5 text-[11px] text-muted">g</span></p>
        </div>
      ))}
    </div>
  );
}

export function FoodSheet() {
  const ui = useUI(); const st = ui.food;
  const custom = useStore((s) => s.customFoods); const favorites = useStore((s) => s.favorites);
  const entries = useStore((s) => s.entries); const store = useStore();
  const [view, setView] = React.useState<View>("search");
  const [food, setFood] = React.useState<Food | null>(null); const [baseFood, setBaseFood] = React.useState<Food | null>(null);
  const [q, setQ] = React.useState(""); const [tab, setTab] = React.useState<"recientes" | "favoritos" | "mios" | "platillos">("recientes");
  const [meal, setMeal] = React.useState<MealKey>("comida");
  const [off, setOff] = React.useState<{ loading: boolean; error?: string; items: Food[] }>({ loading: false, items: [] });
  const [code, setCode] = React.useState(""); const [showCode, setShowCode] = React.useState(false);

  React.useEffect(() => {
    if (!st) return;
    setMeal(st.meal); setQ(""); setOff({ loading: false, items: [] }); setShowCode(false);
    if (st.edit) {
      const base = findFood(st.edit.foodId, custom); const e = st.edit;
      // Se edita con los valores con los que se guardó el registro (snapshot), no con los actuales de la base.
      setFood(snapshotFood(e, base)); setBaseFood(base ?? null);
      setView("amount");
    } else { setFood(null); setView("search"); }
  }, [st]); // eslint-disable-line react-hooks/exhaustive-deps

  const all = React.useMemo(() => catalogWith(custom), [custom]);
  const results = React.useMemo(() => (q.trim() ? searchFoods(all, q) : []), [all, q]);
  const lists = React.useMemo(() => ({
    recientes: recentFoodIds(entries, 15).map((id) => findFood(id, custom)).filter((x): x is Food => !!x),
    favoritos: favorites.map((id) => findFood(id, custom)).filter((x): x is Food => !!x),
    mios: custom,
    platillos: [...custom.filter((f) => f.state === "platillo"), ...RECIPES],
  }), [entries, favorites, custom]);

  if (!st) return null;
  const close = () => ui.closeFood();
  const pick = (f: Food) => { setFood(f); setView("amount"); };
  const runOFF = async () => {
    setOff({ loading: true, items: [] });
    try { const items = await searchOFF(q); setOff({ loading: false, items, error: items.length ? undefined : "No hubo resultados con información nutrimental." }); }
    catch { setOff({ loading: false, items: [], error: "No se pudo consultar Open Food Facts. Revisa tu conexión." }); }
  };
  const runCode = async (c: string) => {
    const clean = c.replace(/\D/g, ""); if (clean.length < 8) { toast("Escribe un código de barras válido.", "warn"); return; }
    setOff({ loading: true, items: [] });
    try { const f = await barcodeOFF(clean); setOff({ loading: false, items: [] }); if (f) pick(f); else toast("Ese código no está en Open Food Facts. Puedes crear el alimento.", "info"); }
    catch { setOff({ loading: false, items: [], error: "No se pudo consultar el código. Revisa tu conexión." }); }
  };
  const title = view === "custom" ? "Nuevo alimento" : view === "recipe" ? "Nueva receta" : st.edit ? "Editar registro" : st.planned ? "Planificar alimento" : "Agregar alimento";

  return (
    <Sheet open onOpenChange={(o) => !o && close()} title={title} description={view === "search" ? "Busca, elige la porción y listo." : undefined} wide={view === "recipe"}>
      {view === "search" && (
        <div>
          <div className="scroll-x -mx-1 mb-3 px-1">{MEALS.map((m) => <button key={m.key} onClick={() => setMeal(m.key)} className={cn("chip shrink-0", meal === m.key && "border-primary/50 bg-primary/15 text-primary-ink")}>{m.label}</button>)}</div>
          <div className="relative">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <Input value={q} onChange={(e) => { setQ(e.target.value); setOff({ loading: false, items: [] }); }} placeholder="Busca: enmoladas, pechuga cruda, avena…" className="h-12 pl-10 text-[16px]" aria-label="Buscar alimento" />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => setShowCode((v) => !v)}><Barcode size={16} />Código de barras</Button>
            <Button size="sm" variant="ghost" onClick={() => setView("custom")}><PencilLine size={16} />Crear alimento</Button>
            <Button size="sm" variant="ghost" onClick={() => setView("recipe")}><ChefHat size={16} />Crear receta</Button>
          </div>
          {showCode && <BarcodeBox code={code} setCode={setCode} onSubmit={runCode} />}

          {q.trim() ? (
            <div className="mt-2">
              {results.length ? results.map((f) => <FoodRow key={f.id} f={f} onPick={() => pick(f)} fav={favorites.includes(f.id)} onFav={() => store.toggleFavorite(f.id)} />)
                : <p className="py-6 text-center text-[14px] text-muted">Sin coincidencias en tu base. Prueba con productos de marca o créalo.</p>}
              <div className="mt-3 rounded-2xl border border-dashed border-line p-3">
                {off.loading ? <p className="flex items-center gap-2 text-[13px] text-muted"><Loader2 size={15} className="animate-spin" />Buscando en Open Food Facts…</p>
                  : off.items.length ? <>
                      <p className="label mb-1">Productos de marca · Open Food Facts</p>
                      {off.items.map((f) => <FoodRow key={f.id} f={f} onPick={() => pick(f)} fav={favorites.includes(f.id)} onFav={() => { store.addCustomFood(f); store.toggleFavorite(f.id); }} />)}
                    </>
                  : <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[13px] text-muted">{off.error ?? "¿Es un producto empacado? Búscalo por marca."}</p><Button size="sm" onClick={runOFF}><Globe size={15} />Buscar productos de marca</Button></div>}
              </div>
            </div>
          ) : (
            <div className="mt-3">
              <div className="scroll-x mb-1">{([["recientes", "Recientes"], ["favoritos", "Favoritos"], ["mios", "Mis alimentos"], ["platillos", "Platillos"]] as const).map(([k, l]) =>
                <button key={k} onClick={() => setTab(k)} className={cn("h-9 shrink-0 rounded-lg px-3 text-[13px] font-medium", tab === k ? "bg-raised text-ink ring-1 ring-line" : "text-muted")}>{l}</button>)}</div>
              {lists[tab].length ? lists[tab].slice(0, 40).map((f) => <FoodRow key={f.id} f={f} onPick={() => pick(f)} fav={favorites.includes(f.id)} onFav={() => store.toggleFavorite(f.id)} />)
                : <p className="py-8 text-center text-[13.5px] text-muted">{tab === "recientes" ? "Lo que registres aparecerá aquí para repetirlo en un toque." : tab === "favoritos" ? "Toca la estrella de un alimento para tenerlo a la mano." : tab === "mios" ? "Tus alimentos y productos guardados aparecerán aquí." : ""}</p>}
            </div>
          )}
        </div>
      )}

      {view === "amount" && food && (
        <AmountEditor food={food} baseFood={st.edit ? baseFood : null} onUseBase={() => baseFood && setFood({ ...baseFood })} meal={meal} setMeal={setMeal} st={st} onBack={st.edit ? undefined : () => setView("search")} onDone={close} />
      )}
      {view === "custom" && <CustomFoodForm initialName={q} onBack={() => setView("search")} onSaved={(f) => { store.addCustomFood(f); pick(f); }} />}
      {view === "recipe" && <RecipeBuilder all={all} onBack={() => setView("search")} onSaved={(f) => { store.addCustomFood(f); pick(f); toast("Receta guardada en Mis alimentos."); }} />}
    </Sheet>
  );
}

function BarcodeBox({ code, setCode, onSubmit }: { code: string; setCode: (s: string) => void; onSubmit: (c: string) => void }) {
  const videoRef = React.useRef<HTMLVideoElement>(null); const [scanning, setScanning] = React.useState(false);
  const supported = typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;
  React.useEffect(() => {
    if (!scanning) return; let stop = false; let stream: MediaStream | null = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!videoRef.current) return; videoRef.current.srcObject = stream; await videoRef.current.play();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const det = new (window as any).BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
        while (!stop) { const r = await det.detect(videoRef.current); if (r?.[0]?.rawValue) { setCode(r[0].rawValue); onSubmit(r[0].rawValue); break; } await new Promise((res) => setTimeout(res, 250)); }
      } catch { toast("No se pudo usar la cámara. Escribe el código.", "warn"); }
      setScanning(false);
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [scanning]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mt-2 rounded-2xl border border-line bg-raised p-3">
      {scanning && <video ref={videoRef} className="mb-2 aspect-video w-full rounded-xl bg-black object-cover" muted playsInline />}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onSubmit(code); }}>
        <Input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="7501234567890" aria-label="Código de barras" />
        {supported && <Button type="button" onClick={() => setScanning((s) => !s)} aria-label="Escanear"><ScanLine size={17} /></Button>}
        <Button type="submit" variant="primary">Buscar</Button>
      </form>
      <p className="mt-1.5 text-[12px] text-faint">Se consulta en Open Food Facts; necesita internet.</p>
    </div>
  );
}

const samePer100 = (a: Food["per100"], b: Food["per100"]) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

function AmountEditor({ food, baseFood, onUseBase, meal, setMeal, st, onBack, onDone }: { food: Food; baseFood?: Food | null; onUseBase?: () => void; meal: MealKey; setMeal: (m: MealKey) => void; st: NonNullable<ReturnType<typeof useUI.getState>["food"]>; onBack?: () => void; onDone: () => void }) {
  const store = useStore(); const fav = store.favorites.includes(food.id);
  const edit = st.edit;
  const servings = food.servings.length ? food.servings : [{ label: "100 " + food.unit, g: 100 }];
  const initIdx = edit ? Math.max(0, servings.findIndex((s) => s.label === edit.servingLabel)) : 0;
  const [mode, setMode] = React.useState<number | "unit">(edit && servings.findIndex((s) => s.label === edit.servingLabel) < 0 ? "unit" : initIdx);
  const [qty, setQty] = React.useState<string>(edit ? String(edit.qty) : "1");
  const [grams, setGrams] = React.useState<string>(edit ? String(Math.round(edit.grams)) : String(servings[0].g));
  const [time, setTime] = React.useState(edit?.time ?? nowHM());
  const [planned, setPlanned] = React.useState(edit?.planned ?? st.planned);
  const q = parseDecimal(qty) ?? NaN; const gIn = parseDecimal(grams) ?? NaN;
  const g = mode === "unit" ? gIn : servings[mode].g * q;
  const valid = isFinite(g) && g > 0 && g < 5000;
  const n = valid ? scaleNutrients(food.per100, g / 100) : {};
  const label = mode === "unit" ? `${fmt(gIn)} ${food.unit}` : servings[mode].label;
  const step = (d: number) => setQty(String(Math.max(0.25, Math.round(((isFinite(q) ? q : 1) + d) * 4) / 4)));

  const save = () => {
    if (!valid) return;
    if (food.source === "off" && !store.customFoods.some((x) => x.id === food.id)) store.addCustomFood(food);
    const data = { date: st.date, time, meal, foodId: food.id, food: snapshot(food), grams: g, qty: mode === "unit" ? 1 : q, servingLabel: label, planned };
    if (edit) { store.updateEntry(edit.id, data); toast("Registro actualizado."); }
    else { store.addEntry(data); toast(planned ? `Planificado: ${food.name}` : `${food.name} · ${fmt(n.kcal)} kcal`); }
    onDone();
  };
  const ingredients = food.ingredients?.map((i) => ({ ...i, f: findFood(i.foodId, store.customFoods) ?? CATALOG.find((x) => x.id === "r-" + i.foodId) }));

  return (
    <div>
      <div className="mb-4 flex items-start gap-2">
        {onBack && <Button variant="ghost" size="icon" onClick={onBack} aria-label="Volver"><ArrowLeft size={18} /></Button>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5"><h3 className="text-[18px] font-semibold tracking-tight">{food.name}</h3><StateBadge food={food} /></div>
          <p className="text-[13px] text-muted">{[food.brand, `Valores por 100 ${food.unit}: ${fmt(food.per100.kcal)} kcal`].filter(Boolean).join(" · ")}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={() => store.toggleFavorite(food.id)} aria-label="Favorito"><Star size={18} className={fav ? "fill-warn text-warn" : ""} /></Button>
      </div>

      {edit && baseFood && !samePer100(baseFood.per100, food.per100) && (
        <div className="mb-4 rounded-xl border border-line bg-raised p-3 text-[13px]">
          <p>Este registro conserva los valores con los que se guardó ({fmt(food.per100.kcal)} kcal por 100 {food.unit}). La base actual tiene {fmt(baseFood.per100.kcal)} kcal por 100 {baseFood.unit}.</p>
          <Button size="sm" variant="ghost" className="mt-1 -ml-2" onClick={onUseBase}>Usar los valores actuales de la base</Button>
        </div>
      )}
      <p className="label mb-2">Porción</p>
      <div className="scroll-x mb-3">
        {servings.map((s, i) => <button key={s.label + i} onClick={() => { setMode(i); if (mode === "unit") setQty("1"); }} className={cn("chip shrink-0", mode === i && "border-primary/50 bg-primary/15 text-primary-ink")}>{s.label}</button>)}
        <button onClick={() => { setMode("unit"); setGrams(String(Math.round(isFinite(g) ? g : 100))); }} className={cn("chip shrink-0", mode === "unit" && "border-primary/50 bg-primary/15 text-primary-ink")}>En {food.unit === "ml" ? "mililitros" : "gramos"}</button>
      </div>
      {mode === "unit" ? (
        <Field label={`Cantidad (${food.unit})`} error={!valid ? "Escribe una cantidad mayor a 0." : undefined}><Input inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} /></Field>
      ) : (
        <div className="flex items-center gap-3">
          <Button size="icon" onClick={() => step(-0.5)} aria-label="Menos"><Minus size={18} /></Button>
          <Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} className="w-24 text-center text-[18px] font-semibold" aria-label="Número de porciones" />
          <Button size="icon" onClick={() => step(0.5)} aria-label="Más"><Plus size={18} /></Button>
          <p className="text-[13px] text-muted num">= {fmt(g)} {food.unit}</p>
        </div>
      )}

      <div className="mt-5 flex items-end justify-between">
        <div><p className="label">Energía</p><p className="text-[34px] font-semibold leading-none tracking-tight num">{fmt(n.kcal)}<span className="ml-1 text-[15px] font-medium text-muted">kcal</span></p></div>
        {food.quality === "estimado" && <Badge>Valor estimado</Badge>}
      </div>
      <div className="mt-3"><NutrientGrid n={n} /></div>
      <details className="mt-3 rounded-xl border border-line px-3 py-2 text-[13px]">
        <summary className="cursor-pointer select-none font-medium text-muted">Más nutrientes</summary>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
          {(["sugar", "sodium", ...MICRO_KEYS, "epa", "dha"] as NutrientKey[]).map((k) => (
            <div key={k} className="flex justify-between border-b border-line/50 py-1"><span className="text-muted">{NUTRIENT[k].label}</span><span className="num">{n[k] === undefined ? <span className="text-faint">sin dato</span> : `${fmt(n[k], NUTRIENT[k].decimals)} ${NUTRIENT[k].unit}`}</span></div>
          ))}
        </div>
      </details>
      {ingredients && ingredients.length > 0 && (
        <details className="mt-2 rounded-xl border border-line px-3 py-2 text-[13px]">
          <summary className="cursor-pointer select-none font-medium text-muted">Ingredientes de la receta</summary>
          <ul className="mt-2 space-y-1">{ingredients.map((i, k) => <li key={k} className="flex justify-between"><span>{i.f?.name ?? i.foodId}{i.f?.state === "crudo" ? " (crudo)" : i.f?.state === "cocido" ? " (cocido)" : ""}</span><span className="text-muted num">{fmt(i.g)} g</span></li>)}</ul>
        </details>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Field label="Comida"><Select value={meal} onChange={(e) => setMeal(e.target.value as MealKey)}>{MEALS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</Select></Field>
        <Field label="Hora"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <label className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5">
        <span><span className="block text-[14px] font-medium">Solo planificado</span><span className="text-[12.5px] text-muted">No cuenta como consumido hasta que lo marques.</span></span>
        <Switch checked={planned} onCheckedChange={setPlanned} label="Solo planificado" />
      </label>
      <div className="mt-5 flex gap-2">
        {edit && <Button variant="danger" onClick={() => { store.deleteEntry(edit.id); toast("Registro eliminado."); onDone(); }}><Trash2 size={16} />Eliminar</Button>}
        <Button variant="primary" size="lg" className="flex-1" disabled={!valid} onClick={save}>{edit ? "Guardar cambios" : planned ? "Planificar" : "Agregar"}</Button>
      </div>
    </div>
  );
}

const FORM_KEYS: { k: NutrientKey; req?: boolean }[] = [{ k: "kcal", req: true }, { k: "protein" }, { k: "fat" }, { k: "carbs" }, { k: "fiber" }, { k: "sugar" }, { k: "sodium" }];
function CustomFoodForm({ initialName, onBack, onSaved }: { initialName: string; onBack: () => void; onSaved: (f: Food) => void }) {
  const [name, setName] = React.useState(initialName); const [brand, setBrand] = React.useState("");
  const [state, setState] = React.useState<FoodState>("listo"); const [unit, setUnit] = React.useState<"g" | "ml">("g");
  const [basis, setBasis] = React.useState<"100" | "porcion">("porcion");
  const [servLabel, setServLabel] = React.useState("1 porción"); const [servG, setServG] = React.useState("100");
  const [vals, setVals] = React.useState<Partial<Record<NutrientKey, string>>>({}); const [tried, setTried] = React.useState(false);
  const p = (s?: string) => { if (s === undefined || s.trim() === "") return undefined; const v = parseDecimal(s); return v !== null && v >= 0 ? v : NaN; };
  const sg = p(servG);
  const errors: Record<string, string> = {};
  if (!name.trim()) errors.name = "Ponle un nombre.";
  if (!(sg && sg > 0)) errors.servG = "Escribe los gramos de la porción.";
  const kc = p(vals.kcal); if (kc === undefined || isNaN(kc)) errors.kcal = "Las calorías son obligatorias.";
  for (const { k } of FORM_KEYS) if (Number.isNaN(p(vals[k]))) errors[k] = "Número no válido.";
  const factor = basis === "100" ? 1 : sg ? 100 / sg : 1;
  const macroKcal = (p(vals.protein) ?? 0) * 4 + (p(vals.carbs) ?? 0) * 4 + (p(vals.fat) ?? 0) * 9;
  const mismatch = kc && macroKcal > 0 && Math.abs(macroKcal - kc) > kc * 0.25;
  const save = () => {
    setTried(true); if (Object.keys(errors).length) return;
    const per100: Nutrients = {};
    for (const k of [...FORM_KEYS.map((x) => x.k), ...MICRO_KEYS, "epa", "dha"] as NutrientKey[]) { const v = p(vals[k]); if (v !== undefined && !isNaN(v)) per100[k] = v * factor; }
    onSaved({ id: "u-" + uid(), name: name.trim(), brand: brand.trim() || undefined, category: "Mis alimentos", state, unit, per100, servings: [{ label: servLabel.trim() || "1 porción", g: sg! }, { label: "100 " + unit, g: 100 }], quality: "etiqueta", source: "propio" });
  };
  const inp = (k: NutrientKey) => (
    <Field key={k} label={`${NUTRIENT[k].label} (${NUTRIENT[k].unit})`} error={tried ? errors[k] : undefined}>
      <Input inputMode="decimal" value={vals[k] ?? ""} onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))} placeholder={k === "kcal" ? "Obligatorio" : "—"} />
    </Field>
  );
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft size={16} />Volver a buscar</Button>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nombre" error={tried ? errors.name : undefined} className="col-span-2"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Tostadas horneadas" /></Field>
        <Field label="Marca (opcional)"><Input value={brand} onChange={(e) => setBrand(e.target.value)} /></Field>
        <Field label="Estado"><Select value={state} onChange={(e) => setState(e.target.value as FoodState)}><option value="listo">Listo para comer</option><option value="crudo">Crudo</option><option value="cocido">Cocido</option></Select></Field>
        <Field label="Porción"><Input value={servLabel} onChange={(e) => setServLabel(e.target.value)} /></Field>
        <Field label={`Tamaño de porción (${unit})`} error={tried ? errors.servG : undefined}><Input inputMode="decimal" value={servG} onChange={(e) => setServG(e.target.value)} /></Field>
        <Field label="Unidad"><Select value={unit} onChange={(e) => setUnit(e.target.value as "g" | "ml")}><option value="g">Gramos</option><option value="ml">Mililitros</option></Select></Field>
        <Field label="Los valores son"><Select value={basis} onChange={(e) => setBasis(e.target.value as "100" | "porcion")}><option value="porcion">Por porción</option><option value="100">Por 100 {unit}</option></Select></Field>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{FORM_KEYS.map(({ k }) => inp(k))}</div>
      {mismatch && <p className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-[12.5px] text-warn">Las calorías no cuadran con los macros ({fmt(macroKcal)} kcal calculadas). Revisa la etiqueta; puedes guardar de todos modos.</p>}
      <details className="rounded-xl border border-line px-3 py-2"><summary className="cursor-pointer text-[13px] font-medium text-muted">Vitaminas, minerales y omega-3 (opcional)</summary>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">{([...MICRO_KEYS, "epa", "dha"] as NutrientKey[]).map((k) => inp(k))}</div></details>
      <Button variant="primary" size="lg" className="w-full" onClick={save}>Guardar y elegir porción</Button>
    </div>
  );
}

function RecipeBuilder({ all, onBack, onSaved }: { all: Food[]; onBack: () => void; onSaved: (f: Food) => void }) {
  const [name, setName] = React.useState(""); const [portions, setPortions] = React.useState("1"); const [q, setQ] = React.useState("");
  const [items, setItems] = React.useState<{ f: Food; g: string }[]>([]); const [tried, setTried] = React.useState(false);
  const res = React.useMemo(() => (q.trim() ? searchFoods(all.filter((f) => f.state !== "platillo"), q, 8) : []), [all, q]);
  const grams = items.reduce((a, i) => a + (parseDecimal(i.g) ?? 0), 0);
  const total = items.reduce((acc, i) => addNutrients(acc, i.f.per100, (parseDecimal(i.g) ?? 0) / 100), {} as Nutrients);
  const np = Math.max(1, Math.round(parseDecimal(portions) ?? 1));
  const per = scaleNutrients(total, 1 / np);
  const save = () => {
    setTried(true); if (!name.trim() || !items.length || grams <= 0) return;
    onSaved({ id: "u-" + uid(), name: name.trim(), category: "Mis recetas", state: "platillo", unit: "g", per100: scaleNutrients(total, 100 / grams),
      servings: [{ label: "1 porción", g: Math.round(grams / np) }, { label: "Receta completa", g: Math.round(grams) }], quality: "estimado", source: "propio",
      ingredients: items.map((i) => ({ foodId: i.f.id, g: parseDecimal(i.g) ?? 0 })) });
  };
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft size={16} />Volver a buscar</Button>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Nombre de la receta" className="col-span-2" error={tried && !name.trim() ? "Ponle un nombre." : undefined}><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Enfrijoladas de mi mamá" /></Field>
        <Field label="Porciones"><Input inputMode="numeric" value={portions} onChange={(e) => setPortions(e.target.value)} /></Field>
      </div>
      <div>
        <p className="label mb-1.5">Ingredientes</p>
        <div className="relative"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Agrega ingredientes: tortilla, frijol cocido…" className="pl-9" /></div>
        {res.length > 0 && <div className="mt-1 rounded-xl border border-line bg-raised">{res.map((f) => (
          <button key={f.id} onClick={() => { setItems((x) => [...x, { f, g: String(f.servings[0]?.g ?? 100) }]); setQ(""); }} className="flex w-full items-center justify-between gap-2 border-b border-line/60 px-3 py-2.5 text-left text-[14px] last:border-0">
            <span className="flex items-center gap-1.5">{f.name}<StateBadge food={f} /></span><Plus size={16} className="text-primary-ink" /></button>))}</div>}
        {tried && !items.length && <p className="mt-1 text-[12px] text-danger">Agrega al menos un ingrediente.</p>}
        <div className="mt-2 space-y-2">{items.map((i, k) => (
          <div key={k} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-[14px]">{i.f.name}{i.f.state === "crudo" ? <span className="text-muted"> · crudo</span> : i.f.state === "cocido" ? <span className="text-muted"> · cocido</span> : null}</span>
            <Input inputMode="decimal" value={i.g} onChange={(e) => setItems((x) => x.map((y, j) => (j === k ? { ...y, g: e.target.value } : y)))} className="h-9 w-20 text-right" aria-label={`Gramos de ${i.f.name}`} />
            <span className="text-[12px] text-muted">{i.f.unit}</span>
            <Button variant="ghost" size="icon" onClick={() => setItems((x) => x.filter((_, j) => j !== k))} aria-label="Quitar"><Trash2 size={15} /></Button>
          </div>))}</div>
      </div>
      {items.length > 0 && (
        <div className="rounded-2xl border border-line bg-raised p-3">
          <p className="label">Por porción ({fmt(grams / np)} g)</p>
          <p className="mb-2 text-[24px] font-semibold num">{fmt(per.kcal)} <span className="text-[13px] text-muted">kcal</span></p>
          <NutrientGrid n={per} />
          <p className="mt-2 text-[12px] text-faint">Usa ingredientes crudos o cocidos según cómo los pesas. Valores estimados.</p>
        </div>
      )}
      <Button variant="primary" size="lg" className="w-full" onClick={save}>Guardar receta</Button>
    </div>
  );
}
