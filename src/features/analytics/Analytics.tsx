import * as React from "react";
import { Bar as RBar, BarChart, CartesianGrid, ComposedChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell, ReferenceLine } from "recharts";
import { useStore } from "@/store/store";
import { adherence, averageNutrients, avg, dailySeries, forAverage, goalsForDay, monthlySpend, rolling, targetsFor, weightSeries, type DayPoint } from "@/store/calc";
import { MICRO_KEYS, NUTRIENT } from "@/data/nutrients";
import { capitalize, cn, dateRange, dayLabel, daysBetween, fmt, money, monthLabel, shiftDate, todayISO, weekStart } from "@/lib/utils";
import { Card, CardHeader, EmptyState, Input, Segmented, Switch } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { AXIS, ChartCard, ChartTooltip, GRID } from "@/features/shared/charts";
import { ChartLine } from "lucide-react";
import { useUnits } from "@/lib/useUnits";
import { kgToLb } from "@/lib/units";

type Period = "7" | "14" | "30" | "90" | "custom";
const C = { kcal: "rgb(var(--primary))", protein: "rgb(var(--protein))", fat: "rgb(var(--fat))", carbs: "rgb(var(--carbs))", fiber: "rgb(var(--fiber))", water: "rgb(var(--water))", muted: "rgb(var(--muted))", micro: "rgb(var(--micro))" };

export function Analytics() {
  const st = useStore(); const t = todayISO();
  const [period, setPeriod] = React.useState<Period>("30");
  const [custom, setCustom] = React.useState({ from: shiftDate(t, -59), to: t });
  const [win, setWin] = React.useState<"7" | "14" | "30" | "90">("7");
  const from = period === "custom" ? (custom.from <= custom.to ? custom.from : custom.to) : shiftDate(t, -(Number(period) - 1));
  const to = period === "custom" ? (custom.to >= custom.from ? custom.to : custom.from) : t;
  const n = daysBetween(from, to) + 1;

  const data = React.useMemo(() => {
    const warm = dailySeries(st, shiftDate(from, -89), to);
    const kRoll = rolling(warm.map((d) => forAverage(st, d.date, d.kcal)), Number(win)); const pRoll = rolling(warm.map((d) => forAverage(st, d.date, d.protein)), Number(win));
    return warm.map((d, i) => ({ ...d, kAvg: kRoll[i], pAvg: pRoll[i], label: dayLabel(d.date, "tiny") })).slice(89);
  }, [st, from, to, win]);
  const logged = data.filter((d) => d.logged);
  const loggedHist = logged.filter((d) => forAverage(st, d.date, 1) !== null); // días con registro que cuentan para promedios
  const avgN = averageNutrients(st, from, to).avg;
  const avgTargets = (key: "kcal" | "protein" | "fat" | "carbs" | "fiber" | "water") => avg(dateRange(from, to).map((d) => targetsFor(st, d)[key] ?? null));
  const adh = adherence(st, from, to);
  const wu = useUnits().weight; const conv = (x: number | null) => (x === null ? null : wu === "lb" ? kgToLb(x) : x);
  // Peso en la unidad elegida (se guarda en kg; aquí solo se convierte para mostrar).
  const wser = weightSeries(st, from, to).map((w) => ({ ...w, kg: conv(w.kg), trend: conv(w.trend) }));
  const wFirst = wser.find((w) => w.trend !== null)?.trend ?? null; const wLast = [...wser].reverse().find((w) => w.trend !== null)?.trend ?? null;
  const spentPeriod = st.purchases.filter((p) => p.date >= from && p.date <= to).reduce((a, p) => a + p.price, 0);
  const goalsAvg = avg(loggedHist.map((d) => (d.goalsTotal ? d.goalsMet / d.goalsTotal : null)));
  const estShare = avg(loggedHist.map((d) => d.estimatedShare));
  const interval = n <= 14 ? 0 : n <= 31 ? 3 : Math.ceil(n / 8);

  if (!st.entries.length && !st.weights.length) {
    return (<div><PageTitle title="Análisis" /><Card><EmptyState icon={<ChartLine size={20} />} title="Todavía no hay datos para analizar" text="Cuando registres comidas, agua, peso y suplementos, aquí verás promedios, tendencias y tu consistencia. También puedes cargar datos de demostración en Perfil." /></Card></div>);
  }

  const macroData = bucket(data, n > 45 ? "week" : "day").map((b) => ({ ...b, pK: b.protein === null ? null : b.protein * 4, fK: b.fat === null ? null : b.fat * 9, cK: b.carbs === null ? null : b.carbs * 4 }));
  const shares = avgN ? (() => { const p = (avgN.protein ?? 0) * 4, f = (avgN.fat ?? 0) * 9, c = (avgN.carbs ?? 0) * 4; const s = p + f + c || 1; return { p: p / s, f: f / s, c: c / s }; })() : null;
  const micros = MICRO_KEYS.map((k) => ({ key: k, label: NUTRIENT[k].label, value: avgN?.[k] ?? null, ref: st.settings.microRefs[k] ?? null })).map((m) => ({ ...m, pct: m.value !== null && m.ref ? (m.value / m.ref) * 100 : null }));
  const spend = monthlySpend(st, 6).map((m) => ({ ...m, label: capitalize(monthLabel(m.month)) }));

  return (
    <div>
      <PageTitle title="Análisis" subtitle={`${capitalize(dayLabel(from, "tiny"))} – ${dayLabel(to, "tiny")} · ${n} días`} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented value={period} onChange={setPeriod} options={[{ value: "7", label: "7 d" }, { value: "14", label: "14 d" }, { value: "30", label: "30 d" }, { value: "90", label: "90 d" }, { value: "custom", label: "Personalizado" }]} />
        <label className="flex min-h-[44px] items-center gap-2 text-[13px] text-muted"><Switch checked={st.settings.includeToday} onCheckedChange={(v) => st.updateSettings({ includeToday: v })} label="Incluir hoy en los promedios" />Incluir hoy en los promedios</label>
        {period === "custom" && <div className="flex flex-wrap items-center gap-2"><Input type="date" value={custom.from} max={t} onChange={(e) => setCustom({ ...custom, from: e.target.value || custom.from })} className="h-10 w-auto" aria-label="Desde" /><span className="text-muted">a</span><Input type="date" value={custom.to} max={t} onChange={(e) => setCustom({ ...custom, to: e.target.value || custom.to })} className="h-10 w-auto" aria-label="Hasta" /></div>}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Calorías promedio" value={fmt(avgN?.kcal)} unit="kcal" sub={vsTarget(avgN?.kcal ?? null, avgTargets("kcal"), "kcal")} />
        <Kpi label="Proteína promedio" value={fmt(avgN?.protein)} unit="g" sub={vsTarget(avgN?.protein ?? null, avgTargets("protein"), "g")} />
        <Kpi label="Días con registro" value={`${logged.length}`} unit={`de ${n}`} sub={`${n - logged.length} sin datos (no cuentan como cero)`} />
        <Kpi label="Objetivos cumplidos" value={goalsAvg === null ? "—" : fmt(goalsAvg * 100)} unit="%" sub="Promedio de días con registro" />
        <Kpi label="Peso (tendencia)" value={wLast === null ? "—" : fmt(wLast, 1)} unit={wu} sub={wFirst !== null && wLast !== null ? `${wLast - wFirst > 0 ? "+" : ""}${fmt(wLast - wFirst, 1)} ${wu} en el periodo` : "Sin registros"} />
        <Kpi label="Suplementación" value={adh.pct === null ? "—" : fmt(adh.pct * 100)} unit="%" sub={`Gasto: ${money(spentPeriod)}`} />
      </div>
      <p className="mt-2 text-[12px] text-faint">{st.settings.includeToday ? "Los promedios incluyen el día en curso. " : "Los promedios no incluyen hoy porque el día aún no termina. "}Datos reales: {logged.length} días · faltantes: {n - logged.length} · {estShare === null ? "" : `${fmt(estShare * 100)}% de las calorías provienen de valores estimados.`}</p>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard title="Calorías diarias" subtitle={`Barras: días con registro · línea: promedio móvil de ${win} días`}
          action={<Segmented size="sm" value={win} onChange={setWin} options={[{ value: "7", label: "7" }, { value: "14", label: "14" }, { value: "30", label: "30" }, { value: "90", label: "90" }]} />}
          legend={[{ label: "Calorías", color: C.kcal }, { label: `Promedio ${win} d`, color: C.muted }, { label: "Objetivo", color: C.muted, dashed: true }]}
          table={{ head: ["Día", "kcal", `Prom. ${win} d`, "Objetivo"], rows: data.map((d) => [d.label, d.kcal === null ? "sin registro" : fmt(d.kcal), fmt(d.kAvg), fmt(d.tKcal)]) }}>
          <div className="h-[240px]"><ResponsiveContainer>
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid {...GRID} /><XAxis dataKey="label" {...AXIS} interval={interval} /><YAxis {...AXIS} width={44} tickFormatter={(v) => fmt(v)} />
              <Tooltip cursor={{ fill: "rgb(var(--line) / 0.35)" }} content={<ChartTooltip rows={[{ key: "kcal", label: "Calorías", color: C.kcal, unit: "kcal" }, { key: "kAvg", label: `Promedio ${win} d`, color: C.muted, unit: "kcal" }, { key: "tKcal", label: "Objetivo", color: C.muted, unit: "kcal" }]} />} />
              <RBar dataKey="kcal" fill={C.kcal} fillOpacity={0.85} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
              <Line dataKey="tKcal" stroke={C.muted} strokeDasharray="4 4" strokeWidth={1.5} dot={false} type="stepAfter" isAnimationActive={false} />
              <Line dataKey="kAvg" stroke="rgb(var(--ink))" strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer></div>
        </ChartCard>

        <ChartCard title="Proteína diaria" subtitle={`Promedio móvil de ${win} días contra tu objetivo`}
          legend={[{ label: "Proteína", color: C.protein }, { label: `Promedio ${win} d`, color: C.muted }, { label: "Objetivo", color: C.muted, dashed: true }]}
          table={{ head: ["Día", "g", `Prom. ${win} d`, "Objetivo"], rows: data.map((d) => [d.label, d.protein === null ? "sin registro" : fmt(d.protein), fmt(d.pAvg), fmt(d.tProtein)]) }}>
          <div className="h-[240px]"><ResponsiveContainer>
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid {...GRID} /><XAxis dataKey="label" {...AXIS} interval={interval} /><YAxis {...AXIS} width={40} />
              <Tooltip cursor={{ fill: "rgb(var(--line) / 0.35)" }} content={<ChartTooltip rows={[{ key: "protein", label: "Proteína", color: C.protein, unit: "g" }, { key: "pAvg", label: `Promedio ${win} d`, color: C.muted, unit: "g" }, { key: "tProtein", label: "Objetivo", color: C.muted, unit: "g" }]} />} />
              <RBar dataKey="protein" fill={C.protein} fillOpacity={0.85} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
              <Line dataKey="tProtein" stroke={C.muted} strokeDasharray="4 4" strokeWidth={1.5} dot={false} type="stepAfter" isAnimationActive={false} />
              <Line dataKey="pAvg" stroke="rgb(var(--ink))" strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer></div>
        </ChartCard>

        <ChartCard title="Distribución de macronutrientes" subtitle={shares ? `Promedio: proteína ${fmt(shares.p * 100)}% · grasa ${fmt(shares.f * 100)}% · carbohidratos ${fmt(shares.c * 100)}% de las calorías` : "Sin datos"}
          legend={[{ label: "Proteína", color: C.protein }, { label: "Grasa", color: C.fat }, { label: "Carbohidratos", color: C.carbs }]}
          table={{ head: [n > 45 ? "Semana" : "Día", "Proteína kcal", "Grasa kcal", "Carbs kcal"], rows: macroData.map((d) => [d.label, fmt(d.pK), fmt(d.fK), fmt(d.cK)]) }}>
          <div className="h-[240px]"><ResponsiveContainer>
            <BarChart data={macroData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid {...GRID} /><XAxis dataKey="label" {...AXIS} interval={n > 45 ? 1 : interval} /><YAxis {...AXIS} width={44} tickFormatter={(v) => fmt(v)} />
              <Tooltip cursor={{ fill: "rgb(var(--line) / 0.35)" }} content={<ChartTooltip rows={[{ key: "pK", label: "Proteína", color: C.protein, unit: "kcal" }, { key: "fK", label: "Grasa", color: C.fat, unit: "kcal" }, { key: "cK", label: "Carbohidratos", color: C.carbs, unit: "kcal" }]} />} />
              <RBar dataKey="pK" stackId="m" fill={C.protein} stroke="rgb(var(--surface))" strokeWidth={1} maxBarSize={26} isAnimationActive={false} />
              <RBar dataKey="fK" stackId="m" fill={C.fat} stroke="rgb(var(--surface))" strokeWidth={1} maxBarSize={26} isAnimationActive={false} />
              <RBar dataKey="cK" stackId="m" fill={C.carbs} stroke="rgb(var(--surface))" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer></div>
        </ChartCard>

        <ChartCard title="Vitaminas y minerales" subtitle="Promedio diario como % de tu referencia (alimentos + suplementos)"
          table={{ head: ["Nutriente", "Promedio", "Referencia", "%"], rows: micros.map((m) => [m.label, m.value === null ? "sin dato" : `${fmt(m.value, NUTRIENT[m.key].decimals)} ${NUTRIENT[m.key].unit}`, m.ref ? `${fmt(m.ref, 1)} ${NUTRIENT[m.key].unit}` : "—", m.pct === null ? "—" : fmt(m.pct) + "%"]) }}>
          <div className="space-y-3 px-3 py-2">
            {micros.map((m) => (
              <div key={m.key}>
                <div className="mb-1 flex justify-between text-[12.5px]"><span className="text-muted">{m.label}</span><span className="num">{m.value === null ? <span className="text-faint">sin dato</span> : `${fmt(m.value, NUTRIENT[m.key].decimals)} ${NUTRIENT[m.key].unit}`}<span className="ml-2 text-faint">{m.pct === null ? "" : fmt(m.pct) + "%"}</span></span></div>
                <div className="relative h-2 rounded-full bg-line/80"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (m.pct ?? 0) / 1.5)}%`, background: C.micro }} /><span className="absolute top-[-3px] h-[14px] w-px bg-muted" style={{ left: `${100 / 1.5}%` }} title="100% de la referencia" /></div>
              </div>
            ))}
            <p className="pt-1 text-[11.5px] text-faint">La marca vertical es el 100% de la referencia. Muchos alimentos de la base no traen todos los micronutrientes, así que el valor real puede ser mayor.</p>
          </div>
        </ChartCard>

        <GoalsTable from={from} to={to} data={data} avgN={avgN} avgTargets={avgTargets} />

        <ChartCard title="Peso corporal" subtitle="Puntos: registros · línea: tendencia de 7 días"
          legend={[{ label: "Registro", color: C.muted }, { label: "Tendencia", color: C.kcal }]}
          table={{ head: ["Día", "Peso", "Tendencia"], rows: wser.filter((w) => w.kg !== null).map((w) => [dayLabel(w.date, "tiny"), fmt(w.kg, 1), fmt(w.trend, 2)]) }}>
          {wser.some((w) => w.kg !== null) ? <div className="h-[240px]"><ResponsiveContainer>
            <LineChart data={wser.map((w) => ({ ...w, label: dayLabel(w.date, "tiny") }))} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid {...GRID} /><XAxis dataKey="label" {...AXIS} interval={interval} /><YAxis {...AXIS} width={42} domain={["dataMin - 0.5", "dataMax + 0.5"]} tickFormatter={(v) => fmt(v, 1)} />
              <Tooltip content={<ChartTooltip rows={[{ key: "kg", label: "Peso", color: C.muted, unit: wu, decimals: 1 }, { key: "trend", label: "Tendencia", color: C.kcal, unit: wu, decimals: 2 }]} />} />
              <Line dataKey="kg" stroke="transparent" dot={{ r: 3, fill: "rgb(var(--muted))", stroke: "rgb(var(--surface))", strokeWidth: 2 }} activeDot={{ r: 5 }} isAnimationActive={false} />
              <Line dataKey="trend" stroke={C.kcal} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
              {st.settings.goalWeight && <ReferenceLine y={conv(st.settings.goalWeight)!} stroke={C.muted} strokeDasharray="4 4" />}
            </LineChart>
          </ResponsiveContainer></div> : <p className="px-3 py-10 text-center text-[13px] text-muted">Sin registros de peso en este periodo.</p>}
        </ChartCard>

        <ChartCard title="Cumplimiento de suplementación" subtitle="Porciones tomadas contra programadas en el periodo"
          table={{ head: ["Suplemento", "Tomadas", "Programadas", "%"], rows: adh.per.map((p) => [p.name, fmt(p.taken), fmt(p.scheduled), p.pct === null ? "—" : fmt(p.pct * 100) + "%"]) }}>
          {adh.per.length ? <div className="space-y-3 px-3 py-2">{adh.per.map((p) => (
            <div key={p.id}><div className="mb-1 flex justify-between text-[13px]"><span>{p.name}</span><span className="num text-muted">{p.pct === null ? "no programado" : `${fmt(p.taken)} de ${fmt(p.scheduled)} · `}<b className="text-ink">{p.pct === null ? "" : fmt(p.pct * 100) + "%"}</b></span></div>
              <div className="h-2 rounded-full bg-line/80"><div className="h-full rounded-full bg-primary" style={{ width: `${(p.pct ?? 0) * 100}%` }} /></div></div>))}</div>
            : <p className="px-3 py-10 text-center text-[13px] text-muted">Sin suplementos registrados.</p>}
        </ChartCard>

        <ChartCard title="Gasto mensual en suplementos" subtitle="Compras registradas, en pesos mexicanos"
          table={{ head: ["Mes", "Gasto"], rows: spend.map((m) => [m.label, money(m.total)]) }}>
          <div className="h-[220px]"><ResponsiveContainer>
            <BarChart data={spend} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
              <CartesianGrid {...GRID} /><XAxis dataKey="label" {...AXIS} /><YAxis {...AXIS} width={52} tickFormatter={(v) => "$" + fmt(v)} />
              <Tooltip cursor={{ fill: "rgb(var(--line) / 0.35)" }} content={({ active, payload }) => active && payload?.length ? <div className="rounded-xl border border-line bg-raised px-3 py-2 text-[12.5px] shadow-xl"><p className="font-medium">{(payload[0].payload as { label: string }).label}</p><p className="num">{money(payload[0].value as number)}</p></div> : null} />
              <RBar dataKey="total" fill={C.kcal} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer></div>
        </ChartCard>
      </div>

      <Heatmap />
      <Comparisons />
    </div>
  );
}

function vsTarget(v: number | null, t: number | null, unit: string) {
  if (v === null) return "Sin datos"; if (!t) return "Sin objetivo";
  const d = v - t; return `${d >= 0 ? "+" : "−"}${fmt(Math.abs(d))} ${unit} vs objetivo (${fmt((v / t) * 100)}%)`;
}
function Kpi({ label, value, unit, sub }: { label: string; value: string; unit?: string; sub: string }) {
  return <Card className="p-3.5 md:p-4"><p className="label">{label}</p><p className="mt-1 text-[22px] font-semibold leading-none tracking-tight num">{value}{unit && <span className="ml-1 text-[12px] font-medium text-muted">{unit}</span>}</p><p className="mt-1.5 text-[11.5px] leading-snug text-muted">{sub}</p></Card>;
}

function bucket(data: (DayPoint & { label: string })[], mode: "day" | "week") {
  if (mode === "day") return data.map((d) => ({ label: d.label, protein: d.protein, fat: d.fat, carbs: d.carbs }));
  const groups = new Map<string, (DayPoint & { label: string })[]>();
  for (const d of data) { const k = weekStart(d.date); groups.set(k, [...(groups.get(k) ?? []), d]); }
  return [...groups].map(([k, ds]) => ({ label: "Sem " + dayLabel(k, "tiny"), protein: avg(ds.map((d) => d.protein)), fat: avg(ds.map((d) => d.fat)), carbs: avg(ds.map((d) => d.carbs)) }));
}

function GoalsTable({ from, to, data, avgN, avgTargets }: { from: string; to: string; data: DayPoint[]; avgN: ReturnType<typeof averageNutrients>["avg"]; avgTargets: (k: "kcal" | "protein" | "fat" | "carbs" | "fiber" | "water") => number | null }) {
  const st = useStore();
  const days = dateRange(from, to).filter((d) => data.find((x) => x.date === d)?.logged && forAverage(st, d, 1) !== null);
  const met = (key: string) => { const g = days.map((d) => goalsForDay(st, d).find((x) => x.key === key)?.met ?? null).filter((x) => x !== null); return g.length ? `${g.filter(Boolean).length}/${g.length}` : "—"; };
  const water = avg(data.map((d) => forAverage(st, d.date, d.water)));
  const rows: { label: string; v: number | null; t: number | null; unit: string; key?: string }[] = [
    { label: "Calorías", v: avgN?.kcal ?? null, t: avgTargets("kcal"), unit: "kcal", key: "kcal" },
    { label: "Proteína", v: avgN?.protein ?? null, t: avgTargets("protein"), unit: "g", key: "protein" },
    { label: "Grasa", v: avgN?.fat ?? null, t: avgTargets("fat"), unit: "g" },
    { label: "Carbohidratos", v: avgN?.carbs ?? null, t: avgTargets("carbs"), unit: "g" },
    { label: "Fibra", v: avgN?.fiber ?? null, t: avgTargets("fiber"), unit: "g", key: "fiber" },
    { label: "Agua", v: water, t: avgTargets("water"), unit: "ml", key: "water" },
  ];
  return (
    <Card>
      <CardHeader title="Objetivos contra resultados" subtitle="Promedios de los días con registro. Superar un objetivo de vez en cuando es normal." />
      <div tabIndex={0} aria-label="Tabla desplazable" className="overflow-x-auto px-4 pb-4 pt-2 md:px-5">
        <table className="w-full min-w-[440px] text-[13px]">
          <thead><tr className="text-muted"><th className="py-1.5 text-left font-medium">Métrica</th><th className="text-right font-medium">Promedio</th><th className="text-right font-medium">Objetivo</th><th className="text-right font-medium">Diferencia</th><th className="text-right font-medium">Días en meta</th></tr></thead>
          <tbody>{rows.map((r) => {
            const pct = r.v !== null && r.t ? r.v / r.t : null;
            return (
              <tr key={r.label} className="border-t border-line/60">
                <td className="py-2.5">{r.label}</td>
                <td className="text-right num">{fmt(r.v)} <span className="text-faint">{r.unit}</span></td>
                <td className="text-right num text-muted">{fmt(r.t)}</td>
                <td className="text-right num"><span className={cn(pct === null ? "text-faint" : "text-ink")}>{pct === null ? "—" : `${pct >= 1 ? "+" : "−"}${fmt(Math.abs(pct * 100 - 100))}%`}</span></td>
                <td className="text-right num text-muted">{r.key ? met(r.key) : "—"}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
    </Card>
  );
}

function Heatmap() {
  const st = useStore(); const t = todayISO(); const weeks = 26;
  const start = shiftDate(weekStart(t), -(weeks - 1) * 7);
  const days = dateRange(start, shiftDate(weekStart(t), 6));
  const series = React.useMemo(() => new Map(dailySeries(st, start, t).map((d) => [d.date, d])), [st, start, t]);
  const level = (d?: DayPoint) => !d || !d.logged ? 0 : d.goalsTotal ? 1 + Math.round((d.goalsMet / d.goalsTotal) * 3) : 1;
  const months: { col: number; label: string }[] = [];
  for (let w = 0; w < weeks; w++) { const d = shiftDate(start, w * 7); if (w === 0 || d.slice(8) <= "07") months.push({ col: w, label: capitalize(monthLabel(d).split(" ")[0]) }); }
  const logged = [...series.values()].filter((d) => d.logged).length;
  return (
    <Card className="mt-4">
      <CardHeader title="Consistencia" subtitle={`${logged} días con registro en las últimas ${weeks} semanas · el color indica cuántos objetivos cumpliste`} />
      <div tabIndex={0} aria-label="Tabla desplazable" className="overflow-x-auto px-4 pb-4 pt-3 md:px-5">
        <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `22px repeat(${weeks}, 14px)`, gridTemplateRows: `14px repeat(7, 14px)` }}>
          <span />
          {Array.from({ length: weeks }, (_, w) => <span key={w} className="text-[10px] leading-[14px] text-muted">{months.find((m) => m.col === w)?.label ?? ""}</span>)}
          {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((l, r) => (
            <React.Fragment key={r}>
              <span className="text-[10px] leading-[14px] text-muted">{l}</span>
              {Array.from({ length: weeks }, (_, w) => {
                const date = days[w * 7 + r]; const d = series.get(date); const lv = level(d); const future = date > t;
                return <span key={w} title={future ? "" : `${dayLabel(date, "tiny")}: ${!d?.logged ? "sin registro" : d.goalsTotal ? `${d.goalsMet} de ${d.goalsTotal} objetivos` : "con registro"}`}
                  className={cn("rounded-[3px]", future ? "opacity-0" : lv === 0 && "bg-line/70")} style={{ gridColumn: w + 2, gridRow: r + 2, ...(lv > 0 ? { background: `rgb(var(--primary) / ${[0, 0.28, 0.5, 0.75, 1][lv]})` } : {}) }} />;
              })}
            </React.Fragment>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">Sin registro<span className="h-3 w-3 rounded-[3px] bg-line/70" />{[0.28, 0.5, 0.75, 1].map((o) => <span key={o} className="h-3 w-3 rounded-[3px]" style={{ background: `rgb(var(--primary) / ${o})` }} />)}Todos los objetivos</div>
      </div>
    </Card>
  );
}

function Comparisons() {
  const st = useStore(); const t = todayISO();
  const ws = weekStart(t); const lastWs = shiftDate(ws, -7);
  const ms = t.slice(0, 8) + "01"; const prevMs = (() => { const [y, m] = t.split("-").map(Number); const d = new Date(y, m - 2, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; })();
  const prevMe = shiftDate(ms, -1);
  const summary = (from: string, to: string) => {
    const s = dailySeries(st, from, to); const a = adherence(st, from, to); const w = weightSeries(st, from, to).filter((x) => x.trend !== null);
    return { kcal: avg(s.map((d) => forAverage(st, d.date, d.kcal))), protein: avg(s.map((d) => forAverage(st, d.date, d.protein))), days: s.filter((d) => d.logged).length, total: s.length, adh: a.pct, weight: w.length ? w[w.length - 1].trend : null };
  };
  const cols = [
    { label: "Esta semana", s: summary(ws, t) }, { label: "Semana pasada", s: summary(lastWs, shiftDate(ws, -1)) },
    { label: "Este mes", s: summary(ms, t) }, { label: "Mes pasado", s: summary(prevMs, prevMe) },
  ];
  const rows: { label: string; get: (s: ReturnType<typeof summary>) => string }[] = [
    { label: "Calorías promedio", get: (s) => fmt(s.kcal) },
    { label: "Proteína promedio (g)", get: (s) => fmt(s.protein) },
    { label: "Días con registro", get: (s) => `${s.days}/${s.total}` },
    { label: "Suplementación", get: (s) => (s.adh === null ? "—" : fmt(s.adh * 100) + "%") },
    { label: "Peso tendencia (kg)", get: (s) => fmt(s.weight, 1) }, // comparativa: siempre en kg
  ];
  return (
    <Card className="mt-4">
      <CardHeader title="Comparativas" subtitle="Semana contra semana y mes contra mes" />
      <div tabIndex={0} aria-label="Tabla desplazable" className="overflow-x-auto px-4 pb-4 pt-2 md:px-5">
        <table className="w-full min-w-[520px] text-[13px]">
          <thead><tr className="text-muted"><th className="py-1.5 text-left font-medium" />{cols.map((c) => <th key={c.label} className="text-right font-medium">{c.label}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.label} className="border-t border-line/60"><td className="py-2.5 text-muted">{r.label}</td>{cols.map((c) => <td key={c.label} className="text-right num">{r.get(c.s)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </Card>
  );
}
