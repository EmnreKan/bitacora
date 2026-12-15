import * as React from "react";
import { Bar as RBar, BarChart, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Droplet, Flame, Pill, Plus, Scale, Target, TrendingDown, TrendingUp, UtensilsCrossed, Minus } from "lucide-react";
import { useStore } from "@/store/store";
import { avg, dailySeries, forAverage, dayTotals, dayTypeFor, entryNutrients, goalsForDay, hasTargets, latestWeight, streak, suppSchedule, targetsFor, waterOn, weightChange, weightSeries } from "@/store/calc";
import { MEALS } from "@/store/types";
import { useUI } from "@/lib/ui-store";
import { capitalize, cn, dayLabel, fmt, fmtFixed, fullDate, shiftDate, todayISO } from "@/lib/utils";
import { Bar, Button, Card, CardHeader, Ring, Segmented } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { AXIS, ChartTooltip } from "@/features/shared/charts";
import { MascotArt, mascotLine, useMascotWho } from "@/mascots/Mascot";
import { useUnits } from "@/lib/useUnits";
import { kgToLb, weightIn } from "@/lib/units";
import type { MascotState } from "@/mascots/states";

const MACROS = [
  { k: "protein", label: "Proteína", color: "rgb(var(--protein))" },
  { k: "fat", label: "Grasa", color: "rgb(var(--fat))" },
  { k: "carbs", label: "Carbohidratos", color: "rgb(var(--carbs))" },
  { k: "fiber", label: "Fibra", color: "rgb(var(--fiber))" },
] as const;

export function Overview({ go }: { go: (r: "nutricion" | "suplementos" | "perfil" | "analisis") => void }) {
  const st = useStore(); const ui = useUI(); const date = ui.date; const t = todayISO();
  const tot = dayTotals(st, date); const n = tot.total; const tg = targetsFor(st, date); const type = dayTypeFor(st, date);
  const kcal = n.kcal ?? 0; const remaining = tg.kcal ? tg.kcal - kcal : null;
  const water = waterOn(st, date); const sched = suppSchedule(st, date); const suppDone = sched.filter((r) => r.taken >= r.dose).length;
  const goals = goalsForDay(st, date); const evaluable = goals.filter((g) => g.met !== null); const met = evaluable.filter((g) => g.met).length;
  const lw = latestWeight(st); const wu = useUnits().weight; const wDelta = weightChange(st, 7);
  const spark = weightSeries(st, shiftDate(t, -27), t).map((p) => ({ date: p.date, trend: p.trend }));
  const week = dailySeries(st, shiftDate(date, -6), date);
  const avgK = avg(week.map((d) => forAverage(st, d.date, d.kcal))); const avgP = avg(week.map((d) => forAverage(st, d.date, d.protein))); const logged = week.filter((d) => d.logged).length;
  const meals = MEALS.map((m) => ({ ...m, items: st.entries.filter((e) => e.date === date && e.meal === m.key && !e.planned) })).filter((m) => m.items.length);
  const planned = st.entries.filter((e) => e.date === date && e.planned).length;
  const run = streak(st);
  const weekMax = Math.max(tg.kcal ?? 0, ...week.map((d) => d.kcal ?? 0), 1);
  // Bro & Bun en el héroe: solo reaccionan a si registraste y al tipo de día; nunca a cuánto comiste.
  const mState: MascotState = date !== t ? "resumen" : meals.length === 0 ? (type === "descanso" ? "descanso" : "bienvenida") : run >= 7 && run % 7 === 0 ? "racha" : type === "descanso" ? "descanso" : "registro";
  const who = useMascotWho(date);
  const line = who ? mascotLine(who, mState, date) : null;
  const hour = new Date().getHours(); const hello = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <div>
      <PageTitle title={date === t ? `${hello}${st.settings.name ? ", " + st.settings.name : ""}` : capitalize(dayLabel(date))}
        subtitle={<span className="flex flex-wrap items-center gap-2">{capitalize(fullDate(date))}{run > 1 && <span className="chip h-7 bg-warm/25 font-semibold text-ink"><Flame size={14} className="text-warm-ink" />{run} días registrando</span>}</span>}
        action={<div className="flex items-center gap-2">
          <Segmented size="sm" value={type} onChange={(v) => st.setDayType(date, v)} options={[{ value: "entreno", label: "Entreno" }, { value: "descanso", label: "Descanso" }]} />
          <div className="flex"><Button variant="ghost" size="icon" onClick={() => ui.setDate(shiftDate(date, -1))} aria-label="Día anterior"><ChevronLeft size={18} /></Button>
            <Button variant="ghost" size="icon" disabled={date >= t} onClick={() => ui.setDate(shiftDate(date, 1))} aria-label="Día siguiente"><ChevronRight size={18} /></Button></div>
        </div>} />

      {!hasTargets(st) && (
        <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 border-primary/30 bg-primary/[0.06] p-4">
          <div className="flex items-center gap-3"><Target className="text-primary-ink" size={20} /><div><p className="font-medium">Define tus objetivos</p><p className="text-[13px] text-muted">Captura las calorías y macros que te indicó tu nutriólogo para ver tu avance.</p></div></div>
          <Button variant="primary" onClick={() => go("perfil")}>Configurar<ArrowRight size={16} /></Button>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
        {/* Calorías y macros */}
        {/* Héroe del día: el bloque con más peso visual responde «¿cuánto me queda?» */}
        <section aria-label="Calorías y macronutrientes" className="relative flex min-w-0 flex-col justify-center rounded-3xl bg-hero p-5 text-hero-ink md:p-6">
          {who && <MascotArt who={who} state={mState} size={64} className="absolute right-3 top-3 md:right-4 md:top-4" />}
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
            <Ring value={kcal} max={tg.kcal} size={172} stroke={14} color="rgb(var(--hero-ink))" track="rgb(var(--hero-ink) / 0.22)">
              <div>
                <p className="display text-[40px] font-extrabold leading-none num">{remaining === null ? fmt(kcal) : fmt(Math.abs(remaining))}</p>
                <p className="mt-1 text-[12.5px] font-medium">{remaining === null ? "kcal consumidas" : remaining >= 0 ? "kcal restantes" : "kcal sobre el objetivo"}</p>
              </div>
            </Ring>
            <div className="w-full flex-1 space-y-3">
              <div className="flex items-baseline justify-between"><span className="text-[13px] font-semibold">Consumidas</span><span className="num text-[15px] font-bold">{fmt(kcal)}<span className="font-medium"> / {tg.kcal ? fmt(tg.kcal) : "—"} kcal</span></span></div>
              {MACROS.map((m) => {
                const v = n[m.k] ?? 0; const target = tg[m.k];
                return (
                  <div key={m.k}>
                    <div className="mb-1 flex items-baseline justify-between text-[13px]"><span className="font-medium">{m.label}</span>
                      <span className="num"><b className="font-bold">{fmt(v)}</b><span className="font-medium"> / {target ? fmt(target) : "—"} g</span>{target ? <span className="ml-2 font-medium">{fmt((v / target) * 100)}%</span> : null}</span></div>
                    <Bar value={v} max={target} color="rgb(var(--hero-ink))" track="rgb(var(--hero-ink) / 0.22)" />
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-hero-ink/20 pt-4 [&_p]:!text-hero-ink">
            <MiniStat label="Azúcares" value={`${fmt(n.sugar)} g`} />
            <MiniStat label="Sodio" value={`${fmt(n.sodium)} mg`} sub={tg.sodium ? `límite ${fmt(tg.sodium)}` : undefined} />
            <MiniStat label="Comidas" value={`${meals.length}`} sub={planned ? `${planned} planificado(s)` : "registradas"} />
          </div>
          {line && <p className="mt-4 text-[13px] font-semibold leading-snug">{line.name}: «{line.text}»</p>}
          {tot.estimatedShare > 0 && <p className="mt-3 text-[12px] font-medium">{fmt(tot.estimatedShare * 100)}% de las calorías de hoy vienen de valores estimados (platillos y base de referencia).</p>}
        </section>

        {/* Mosaicos */}
        <div className="grid grid-cols-2 gap-3 md:gap-4">
          <Tile icon={<Droplet size={16} className="text-water" />} label="Agua" onClick={() => ui.open("water")}>
            <div className="flex items-center gap-3">
              <Ring value={water} max={tg.water} size={58} stroke={7} color="rgb(var(--water))"><Droplet size={15} className="text-water" /></Ring>
              <div><p className="text-[20px] font-semibold leading-none num">{fmtFixed(water / 1000, 1)}<span className="ml-0.5 text-[12px] text-muted">L</span></p><p className="mt-1 text-[12px] text-muted">{tg.water ? `de ${fmtFixed(tg.water / 1000, 1)} L` : "sin meta"}</p></div>
            </div>
            <button onClick={(e) => { e.stopPropagation(); st.addWater(date, 250); }} className="mt-3 flex h-11 w-full items-center justify-center gap-1 rounded-lg bg-water/10 text-[13px] font-medium text-water"><Plus size={14} />250 ml</button>
          </Tile>
          <Tile icon={<Pill size={16} className="text-primary-ink" />} label="Suplementos" onClick={() => ui.open("supps")}>
            {sched.length ? <>
              <p className="text-[20px] font-semibold leading-none num">{suppDone}<span className="text-[13px] text-muted"> / {sched.length} tomas</span></p>
              <div className="mt-2 flex flex-wrap gap-1">{sched.map((r) => <span key={r.supp.id + r.slot} className={cn("h-2 flex-1 rounded-full", r.taken >= r.dose ? "bg-primary" : "bg-line")} />)}</div>
              <p className="mt-2 truncate text-[12px] text-muted">{suppDone === sched.length ? "Todo listo por hoy" : `Sigue: ${sched.find((r) => r.taken < r.dose)?.supp.name} · ${sched.find((r) => r.taken < r.dose)?.slot}`}</p>
            </> : <p className="text-[13px] text-muted">Sin suplementos programados.</p>}
          </Tile>
          <Tile icon={<Scale size={16} className="text-muted" />} label="Peso" onClick={() => ui.open("weight")}>
            {lw ? <>
              <p className="text-[20px] font-semibold leading-none num">{fmtFixed(weightIn(lw.kg, wu), 1)}<span className="ml-0.5 text-[12px] text-muted">{wu}</span></p>
              <p className="mt-1 flex items-center gap-1 text-[12px] text-muted">{wDelta === null ? "Tendencia sin datos" : <>{Math.abs(wDelta) < 0.05 ? <Minus size={13} /> : wDelta < 0 ? <TrendingDown size={13} /> : <TrendingUp size={13} />}{wDelta > 0 ? "+" : ""}{fmt(wu === "lb" ? kgToLb(wDelta) : wDelta, 1)} {wu} en 7 días</>}</p>
              <div className="mt-1 h-9"><ResponsiveContainer><LineChart data={spark}><YAxis hide domain={["dataMin - 0.3", "dataMax + 0.3"]} /><Line dataKey="trend" stroke="rgb(var(--muted))" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls /></LineChart></ResponsiveContainer></div>
            </> : <p className="text-[13px] text-muted">Registra tu peso para ver la tendencia.</p>}
          </Tile>
          <Tile icon={<Target size={16} className="text-primary-ink" />} label="Objetivos del día" onClick={() => go("analisis")}>
            {evaluable.length ? <>
              <p className="text-[20px] font-semibold leading-none num">{met}<span className="text-[13px] text-muted"> de {evaluable.length}</span></p>
              <ul className="mt-2 space-y-1">{evaluable.slice(0, 5).map((g) => <li key={g.key} className="flex items-center gap-1.5 text-[12px] text-muted"><span className={cn("grid h-4 w-4 place-items-center rounded-full", g.met ? "bg-primary text-on-primary" : "border border-line")}>{g.met && <Check size={10} strokeWidth={3} />}</span>{g.label}</li>)}</ul>
            </> : <p className="text-[13px] text-muted">Registra comidas y define objetivos para ver tu cumplimiento.</p>}
          </Tile>
        </div>
      </div>

      {/* Acciones rápidas */}
      <div className="mt-4 grid grid-cols-4 gap-2 md:hidden">
        {[{ l: "Alimento", i: UtensilsCrossed, r: () => ui.openFood({ date, meal: "comida", planned: false }) }, { l: "Agua", i: Droplet, r: () => ui.open("water") }, { l: "Suplemento", i: Pill, r: () => ui.open("supps") }, { l: "Peso", i: Scale, r: () => ui.open("weight") }].map((a) => (
          <button key={a.l} onClick={a.r} className="flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-3xl bg-surface text-[12px] font-semibold text-ink transition active:scale-[.96]"><span className="grid h-9 w-9 place-items-center rounded-2xl bg-primary-soft text-primary-ink"><a.i size={18} /></span>{a.l}</button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader title="Últimos 7 días" subtitle={`${logged} de 7 días con registro · los días sin registro no cuentan como cero${week.some((d) => d.date === todayISO()) && !st.settings.includeToday ? " · los promedios no incluyen hoy" : ""}`} action={<Button variant="ghost" size="sm" onClick={() => go("analisis")}>Análisis<ArrowRight size={15} /></Button>} />
          <div className="grid grid-cols-2 gap-4 px-4 pt-3 md:px-5">
            <Mini label="Promedio de calorías" value={avgK} unit="kcal" target={tg.kcal} />
            <Mini label="Promedio de proteína" value={avgP} unit="g" target={tg.protein} />
          </div>
          <div className="h-[150px] px-2 pb-2 pt-3">
            <ResponsiveContainer>
              <BarChart data={week.map((d) => ({ ...d, label: dayLabel(d.date, "tiny"), shown: d.logged ? d.kcal ?? 0 : weekMax * 0.06 }))} margin={{ top: 6, right: 8, left: 8, bottom: 0 }}>
                <XAxis dataKey="label" {...AXIS} interval={0} />
                <YAxis hide domain={[0, weekMax * 1.08]} />
                <Tooltip cursor={{ fill: "rgb(var(--line) / 0.4)" }} content={<ChartTooltip rows={[{ key: "kcal", label: "Calorías", color: "rgb(var(--primary))", unit: "kcal" }, { key: "protein", label: "Proteína", color: "rgb(var(--protein))", unit: "g" }]} />} />
                {tg.kcal && <ReferenceLine y={tg.kcal} stroke="rgb(var(--muted))" strokeDasharray="4 4" />}
                <RBar dataKey="shown" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
                  {week.map((d) => <Cell key={d.date} fill={d.logged ? "rgb(var(--primary))" : "rgb(var(--line))"} fillOpacity={d.logged ? (d.date === date ? 1 : 0.7) : 0.6} />)}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {tg.kcal && <p className="px-5 pb-4 text-[12px] text-faint">Línea punteada: objetivo de calorías. Barras grises: días sin registro.</p>}
        </Card>

        <Card>
          <CardHeader title={date === t ? "Comidas de hoy" : "Comidas del día"} subtitle={planned ? `${planned} alimento(s) planificado(s) pendientes` : undefined} action={<Button variant="ghost" size="sm" onClick={() => go("nutricion")}>Diario<ArrowRight size={15} /></Button>} />
          <div className="px-4 pb-4 pt-2 md:px-5">
            {meals.length ? meals.map((m) => {
              const k = m.items.reduce((a, e) => a + (entryNutrients(e).kcal ?? 0), 0);
              return (
                <button key={m.key} onClick={() => go("nutricion")} className="flex w-full items-center justify-between gap-3 border-b border-line/60 py-2.5 text-left last:border-0">
                  <div className="min-w-0"><p className="text-[14px] font-medium">{m.label}</p><p className="truncate text-[12.5px] text-muted">{m.items.map((e) => e.food.name).join(", ")}</p></div>
                  <span className="shrink-0 text-[14px] font-semibold num">{fmt(k)} <span className="text-[11px] font-normal text-muted">kcal</span></span>
                </button>
              );
            }) : (
              <div className="py-6 text-center"><p className="text-[14px] text-muted">Aún no registras comidas {date === t ? "hoy" : "este día"}.</p>
                <Button variant="primary" className="mt-3" onClick={() => ui.openFood({ date, meal: "desayuno", planned: false })}><Plus size={16} />Registrar alimento</Button></div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function MiniStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <div><p className="text-[12px] text-muted">{label}</p><p className="mt-0.5 text-[15px] font-semibold num">{value}</p>{sub && <p className="text-[11.5px] text-faint">{sub}</p>}</div>;
}
function Tile({ icon, label, children, onClick }: { icon: React.ReactNode; label: string; children: React.ReactNode; onClick: () => void }) {
  return (
    // El mosaico entero responde al toque; para teclado y lectores de pantalla, el título es el botón
    // (así el botón «+250 ml» no queda anidado dentro de otro botón).
    <div onClick={onClick} className="card min-w-0 cursor-pointer p-3.5 shadow-card transition hover:border-line md:p-4">
      <button type="button" onClick={(e) => { e.stopPropagation(); onClick(); }} className="-mt-2 mb-0.5 flex min-h-[44px] w-full items-center gap-1.5 text-left text-[12.5px] font-medium text-muted">{icon}{label}</button>
      {children}
    </div>
  );
}
function Mini({ label, value, unit, target }: { label: string; value: number | null; unit: string; target?: number }) {
  const diff = value !== null && target ? value - target : null;
  return (
    <div>
      <p className="label">{label}</p>
      <p className="mt-1 text-[22px] font-semibold leading-none tracking-tight num">{fmt(value)}<span className="ml-1 text-[12px] font-medium text-muted">{unit}</span></p>
      <p className="mt-1 text-[12px] text-muted">{target ? (diff === null ? "Sin datos" : `${diff >= 0 ? "+" : "−"}${fmt(Math.abs(diff))} ${unit} vs objetivo`) : "Sin objetivo"}</p>
    </div>
  );
}
