import * as React from "react";
import { CalendarRange, Check, ChevronLeft, ChevronRight, ClipboardCopy, LayoutTemplate, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useStore } from "@/store/store";
import { dayTotals, dayTypeFor, entryNutrients, findFood, hasFoodLog, targetsFor } from "@/store/calc";
import { MEALS, MEAL_LABEL, type MealKey } from "@/store/types";
import { CATALOG } from "@/data/recipes";
import type { Food } from "@/data/foods";
import { useUI } from "@/lib/ui-store";
import { capitalize, cn, dayLabel, fmt, fullDate, shiftDate, todayISO, weekStart } from "@/lib/utils";
import { Badge, Bar, Button, Card, CardHeader, EmptyState, Field, Segmented, Select, Sheet, toast } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";

export function Planner() {
  const st = useStore(); const ui = useUI(); const t = todayISO();
  const [ws, setWs] = React.useState(weekStart(t));
  const [sel, setSel] = React.useState(t >= ws && t <= shiftDate(ws, 6) ? t : ws);
  const [applyOpen, setApplyOpen] = React.useState(false); const [shopOpen, setShopOpen] = React.useState(false);
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(ws, i));
  const moveWeek = (d: number) => { const n = shiftDate(ws, d * 7); setWs(n); setSel(n); };
  React.useEffect(() => { document.getElementById("plan-" + sel)?.scrollIntoView({ inline: "center", block: "nearest" }); }, [sel, ws]);

  const plannedSel = st.entries.filter((e) => e.date === sel && e.planned);
  const plan = dayTotals(st, sel, "plan").food; const real = dayTotals(st, sel).total; const tg = targetsFor(st, sel);

  return (
    <div>
      <PageTitle title="Planificador" subtitle="Arma tus menús, usa plantillas y compara lo planeado contra lo que comiste."
        action={<div className="flex gap-2"><Button onClick={() => setShopOpen(true)}><ShoppingCart size={16} />Lista de compras</Button></div>} />

      <div className="mb-3 flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => moveWeek(-1)} aria-label="Semana anterior"><ChevronLeft size={18} /></Button>
        <p className="text-[14px] font-medium">Semana del {dayLabel(ws, "tiny")} al {dayLabel(shiftDate(ws, 6), "tiny")}</p>
        <Button variant="ghost" size="icon" onClick={() => moveWeek(1)} aria-label="Semana siguiente"><ChevronRight size={18} /></Button>
      </div>

      <div className="scroll-x -mx-4 px-4 pb-1 md:mx-0 md:grid md:grid-cols-7 md:gap-2 md:px-0">
        {days.map((d) => {
          const p = dayTotals(st, d, "plan").food.kcal ?? 0; const r = hasFoodLog(st, d) ? dayTotals(st, d).total.kcal ?? 0 : null; const target = targetsFor(st, d).kcal; const type = dayTypeFor(st, d);
          return (
            <button key={d} id={"plan-" + d} onClick={() => setSel(d)} aria-pressed={d === sel}
              className={cn("card w-[132px] shrink-0 p-3 text-left transition md:w-auto", d === sel ? "border-primary/60 ring-1 ring-primary/40" : "hover:border-line")}>
              <p className={cn("text-[12px] font-medium", d === t ? "text-primary-ink" : "text-muted")}>{capitalize(dayLabel(d, "short"))}</p>
              <Badge tone={type === "entreno" ? "brand" : "neutral"} className="mt-1">{type === "entreno" ? "Entreno" : "Descanso"}</Badge>
              <p className="mt-2 text-[17px] font-semibold num">{fmt(p)}<span className="text-[11px] font-normal text-muted"> plan</span></p>
              <Bar value={p} max={target} color="rgb(var(--primary))" className="mt-1.5" height={4} />
              <p className="mt-1.5 text-[11.5px] text-muted num">{r === null ? "Sin registro real" : `Real: ${fmt(r)} kcal`}</p>
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader title={capitalize(fullDate(sel))} subtitle={`${plannedSel.length} alimento(s) planificados`}
            action={<Button size="sm" onClick={() => setApplyOpen(true)} disabled={!st.templates.length}><LayoutTemplate size={15} />Aplicar plantilla</Button>} />
          <div className="px-4 pt-3 md:px-5"><Segmented size="sm" value={dayTypeFor(st, sel)} onChange={(v) => st.setDayType(sel, v)} options={[{ value: "entreno", label: "Entreno" }, { value: "descanso", label: "Descanso" }]} /></div>
          <div className="px-4 pb-4 pt-2 md:px-5">
            {MEALS.map((m) => {
              const items = plannedSel.filter((e) => e.meal === m.key);
              return (
                <div key={m.key} className="border-b border-line/60 py-2 last:border-0">
                  <div className="flex items-center justify-between"><p className="text-[13.5px] font-medium">{m.label}</p><Button size="icon" variant="ghost" onClick={() => ui.openFood({ date: sel, meal: m.key, planned: true })} aria-label={`Planificar ${m.label}`}><Plus size={15} /></Button></div>
                  {items.map((e) => (
                    <div key={e.id} className="flex items-center gap-2 py-1">
                      <button onClick={() => ui.openFood({ date: sel, meal: e.meal, planned: true, edit: e })} className="min-w-0 flex-1 text-left">
                        <p className="truncate text-[13.5px]">{e.food.name}</p><p className="text-[12px] text-muted num">{e.qty !== 1 ? `${fmt(e.qty, 2)} × ` : ""}{e.servingLabel} · {fmt(entryNutrients(e).kcal)} kcal</p>
                      </button>
                      {sel <= t && <Button size="icon" variant="ghost" onClick={() => { st.markEaten([e.id]); toast("Marcado como consumido."); }} aria-label="Marcar como consumido"><Check size={16} /></Button>}
                      <Button size="icon" variant="ghost" onClick={() => st.deleteEntry(e.id)} aria-label="Quitar del plan"><Trash2 size={15} /></Button>
                    </div>
                  ))}
                </div>
              );
            })}
            {plannedSel.length > 0 && sel <= t && <Button variant="primary" className="mt-3 w-full" onClick={() => { st.markEaten(plannedSel.map((e) => e.id)); toast("Todo el plan del día quedó como consumido."); }}><Check size={16} />Marcar todo el plan como consumido</Button>}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Plan contra real" subtitle={sel > t ? "Día futuro: aún no hay consumo real." : "Lo consumido incluye suplementos."} />
            <div tabIndex={0} aria-label="Tabla desplazable" className="overflow-x-auto px-4 pb-4 pt-2 md:px-5">
              <table className="w-full text-[13px]">
                <thead><tr className="text-muted"><th className="py-1.5 text-left font-medium" /><th className="text-right font-medium">Objetivo</th><th className="text-right font-medium">Plan</th><th className="text-right font-medium">Real</th></tr></thead>
                <tbody>{([["kcal", "Calorías", "kcal"], ["protein", "Proteína", "g"], ["fat", "Grasa", "g"], ["carbs", "Carbohidratos", "g"], ["fiber", "Fibra", "g"]] as const).map(([k, l, u]) => (
                  <tr key={k} className="border-t border-line/60"><td className="py-2">{l}</td><td className="text-right num text-muted">{fmt(tg[k])}</td><td className="text-right num">{fmt(plan[k] ?? 0)}</td><td className="text-right num font-semibold">{sel > t ? "—" : fmt(real[k] ?? 0)} <span className="font-normal text-faint">{u}</span></td></tr>
                ))}</tbody>
              </table>
            </div>
          </Card>
          <Templates sel={sel} />
        </div>
      </div>

      <ApplyTemplate open={applyOpen} date={sel} onClose={() => setApplyOpen(false)} />
      <ShoppingList open={shopOpen} ws={ws} onClose={() => setShopOpen(false)} />
    </div>
  );
}

function Templates({ sel }: { sel: string }) {
  const st = useStore();
  return (
    <Card>
      <CardHeader title="Plantillas" subtitle="Guárdalas desde el Diario con el menú de cada comida." />
      <div className="px-4 pb-4 pt-2 md:px-5">
        {!st.templates.length ? <EmptyState icon={<LayoutTemplate size={20} />} title="Sin plantillas" text="En Nutrición, abre el menú ⋯ de una comida y elige «Guardar como plantilla»." /> :
          st.templates.map((tp) => {
            const k = tp.items.reduce((a, i) => a + (entryNutrients(i).kcal ?? 0), 0);
            return (
              <div key={tp.id} className="flex items-center gap-2 border-b border-line/60 py-2.5 last:border-0">
                <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-medium">{tp.name}</p><p className="truncate text-[12px] text-muted">{tp.items.length} alimentos · {fmt(k)} kcal · {[...new Set(tp.items.map((i) => MEAL_LABEL[i.meal]))].join(", ")}</p></div>
                <Button size="sm" onClick={() => { const c = st.applyTemplate(tp.id, sel, true); toast(`${c} alimento(s) planificados para ${dayLabel(sel)}.`); }}>Usar</Button>
                <Button size="icon" variant="ghost" onClick={() => st.deleteTemplate(tp.id)} aria-label="Eliminar plantilla"><Trash2 size={15} /></Button>
              </div>
            );
          })}
      </div>
    </Card>
  );
}

function ApplyTemplate({ open, date, onClose }: { open: boolean; date: string; onClose: () => void }) {
  const st = useStore(); const [id, setId] = React.useState(""); const [meal, setMeal] = React.useState<"orig" | MealKey>("orig");
  React.useEffect(() => { if (open) { setId(st.templates[0]?.id ?? ""); setMeal("orig"); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Aplicar plantilla" description={capitalize(dayLabel(date))}
      footer={<Button variant="primary" size="lg" className="w-full" disabled={!id} onClick={() => { const c = st.applyTemplate(id, date, true, meal === "orig" ? undefined : meal); toast(`${c} alimento(s) planificados.`); onClose(); }}>Planificar</Button>}>
      <div className="grid gap-3">
        <Field label="Plantilla"><Select value={id} onChange={(e) => setId(e.target.value)}>{st.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
        <Field label="Comida"><Select value={meal} onChange={(e) => setMeal(e.target.value as "orig" | MealKey)}><option value="orig">La original de cada alimento</option>{MEALS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</Select></Field>
      </div>
    </Sheet>
  );
}

function ShoppingList({ open, ws, onClose }: { open: boolean; ws: string; onClose: () => void }) {
  const st = useStore(); const [done, setDone] = React.useState<Set<string>>(new Set());
  const items = React.useMemo(() => {
    const acc = new Map<string, { name: string; g: number; unit: string; cat: string }>();
    const add = (f: Food | undefined, name: string, g: number, unit: string) => {
      const key = f?.id ?? name; const cur = acc.get(key) ?? { name: f?.name ?? name, g: 0, unit, cat: f?.category ?? "Otros" }; cur.g += g; acc.set(key, cur);
    };
    const expand = (foodId: string, name: string, grams: number, unit: string, depth = 0) => {
      const f = findFood(foodId, st.customFoods) ?? CATALOG.find((x) => x.id === "r-" + foodId);
      if (f?.ingredients && depth < 3) { const total = f.ingredients.reduce((a, i) => a + i.g, 0) || 1; for (const i of f.ingredients) expand(i.foodId, i.foodId, (i.g / total) * grams, "g", depth + 1); }
      else add(f, name, grams, f?.unit ?? unit);
    };
    for (const e of st.entries) if (e.planned && e.date >= ws && e.date <= shiftDate(ws, 6)) expand(e.foodId, e.food.name, e.grams, e.food.unit);
    return [...acc.entries()].map(([k, v]) => ({ k, ...v })).sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
  }, [st.entries, st.customFoods, ws]);
  const text = items.map((i) => `${done.has(i.k) ? "✓" : "•"} ${i.name}: ${fmt(Math.ceil(i.g / 10) * 10)} ${i.unit}`).join("\n");
  const cats = [...new Set(items.map((i) => i.cat))];
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Lista de compras" description={`Semana del ${dayLabel(ws, "tiny")}: según tu plan, con recetas desglosadas en ingredientes.`}
      footer={<Button className="w-full" onClick={async () => { try { await navigator.clipboard.writeText(text); toast("Lista copiada."); } catch { toast("No se pudo copiar.", "warn"); } }} disabled={!items.length}><ClipboardCopy size={16} />Copiar lista</Button>}>
      {!items.length ? <EmptyState icon={<CalendarRange size={20} />} title="No hay comidas planificadas esta semana" text="Planifica alimentos o aplica plantillas y la lista se arma sola." /> :
        cats.map((c) => (
          <div key={c} className="mb-3"><p className="label mb-1">{c}</p>
            {items.filter((i) => i.cat === c).map((i) => (
              <label key={i.k} className="flex min-h-[44px] cursor-pointer items-center gap-3 border-b border-line/60 py-1.5">
                <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--primary))]" checked={done.has(i.k)} onChange={() => setDone((s) => { const n = new Set(s); if (n.has(i.k)) n.delete(i.k); else n.add(i.k); return n; })} />
                <span className={cn("flex-1 text-[14px]", done.has(i.k) && "text-muted line-through")}>{i.name}</span>
                <span className="text-[13px] text-muted num">{fmt(Math.ceil(i.g / 10) * 10)} {i.unit}</span>
              </label>
            ))}
          </div>
        ))}
      <p className="mt-2 text-[12px] text-faint">Cantidades aproximadas, redondeadas a 10 g. Los pesos de ingredientes crudos o cocidos siguen la receta.</p>
    </Sheet>
  );
}
