// Perfil personal (Fase 2B): datos, objetivo, peso y su evolución, preferencias, unidades y estimación.
// Nada aquí cambia registros pasados: los objetivos nuevos valen desde hoy (historial en settings.targetsHistory).
import * as React from "react";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Calculator, Pencil, Ruler, Scale, Sparkles, UtensilsCrossed, X } from "lucide-react";
import { useStore } from "@/store/store";
import { useUI } from "@/lib/ui-store";
import { latestWeight, weightSeries } from "@/store/calc";
import { ACTIVITY, GOALS, ageFromBirthYear, estimate, inputFromProfile, profileCompleteness, toTargets, weekPatternFor } from "@/store/energy";
import type { Profile, TargetsSource } from "@/store/types";
import { fmtHeight, fmtWeight, kgToLb, weightIn } from "@/lib/units";
import { capitalize, dayLabel, fmt, shiftDate, todayISO } from "@/lib/utils";
import { Badge, Button, Card, CardHeader, Field, Input, NumberInput, Segmented, Sheet, toast } from "@/components/ui";
import { MascotArt, useMascotWho } from "@/mascots/Mascot";
import { AXIS, ChartTooltip } from "@/features/shared/charts";
import { ActivityPicker, AgeInput, DietPicker, DIET, EstimateExplain, GoalPicker, HeightInput, SexPicker, TrainingPicker, WeightInput } from "./fields";

export const SOURCE_LABEL: Record<TargetsSource, string> = { estimado: "Estimados por Bitácora", personalizado: "Personalizados por ti", nutriologo: "De tu nutriólogo" };

/** Encabezado del perfil: quién eres, tu objetivo y lo que falta completar. */
export function ProfileHero({ onEdit }: { onEdit: () => void }) {
  const st = useStore(); const s = st.settings; const p = s.profile; const lw = latestWeight(st);
  const who = useMascotWho("perfil");
  const c = profileCompleteness(p, s.name, !!lw);
  const age = ageFromBirthYear(p.birthYear);
  const facts: [string, string][] = [
    ["Edad", age ? `${age} años` : "—"], ["Estatura", p.heightCm ? fmtHeight(p.heightCm, p.units.height) : "—"],
    ["Peso actual", lw ? fmtWeight(lw.kg, p.units.weight) : "—"], ["Actividad", p.activity ? ACTIVITY[p.activity].label : "—"],
    ["Entrenamiento", p.trainingDays !== undefined ? `${p.trainingDays} ${p.trainingDays === 1 ? "día" : "días"} por semana` : "—"],
  ];
  return (
    <section aria-label="Tu perfil" className="relative overflow-hidden rounded-3xl bg-hero p-5 text-hero-ink md:p-6 lg:col-span-2">
      <div className="flex items-start gap-4">
        <span aria-hidden className="display grid h-16 w-16 shrink-0 place-items-center rounded-[22px] bg-hero-ink/15 text-[28px] font-extrabold">{(s.name.trim()[0] ?? "B").toUpperCase()}</span>
        <div className="min-w-0 flex-1 pr-16">
          <h2 className="display truncate text-[26px] font-extrabold leading-tight">{s.name.trim() || "Tu perfil"}</h2>
          <p className="mt-0.5 text-[14px] font-medium">{p.goal ? (p.goal === "personalizado" && p.customGoal ? p.customGoal : GOALS[p.goal].label) : "Sin objetivo todavía"}
            {p.secondaryGoals.length > 0 && <span> · también {p.secondaryGoals.map((g) => GOALS[g].label.toLowerCase()).join(", ")}</span>}</p>
        </div>
        {who && <MascotArt who={who} state={c.done === c.total ? "logro" : "curiosidad"} size={60} className="absolute right-4 top-4" />}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
        {facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[12px] font-medium">{k}</dt><dd className="truncate text-[15px] font-bold num">{v}</dd></div>)}
      </dl>
      {c.done < c.total && !p.hidePrompt && (
        <div className="mt-5 rounded-2xl border border-hero-ink/40 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[14px] font-semibold">Completa tu perfil · {c.done} de {c.total}</p>
            <Button variant="ghost" size="icon" aria-label="Ocultar este aviso" className="text-hero-ink hover:bg-hero-ink/10 hover:text-hero-ink" onClick={() => st.updateProfile({ hidePrompt: true })}><X size={18} /></Button>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-hero-ink/20"><div className="h-full rounded-full bg-hero-ink" style={{ width: `${(c.done / c.total) * 100}%` }} /></div>
          <p className="mt-2 text-[13px] font-medium">Falta: {c.missing.join(", ")}. Con eso podemos estimar tus objetivos.</p>
        </div>
      )}
      <Button className="mt-5 bg-hero-ink font-semibold text-hero hover:bg-hero-ink hover:brightness-95" onClick={onEdit}><Pencil size={16} />Editar perfil</Button>
    </section>
  );
}

/** Hoja para editar los datos personales. Cada cambio se guarda al momento. */
export function ProfileEditSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const st = useStore(); const s = st.settings; const p = s.profile; const up = (x: Partial<Profile>) => st.updateProfile(x);
  const [tab, setTab] = React.useState<"datos" | "objetivo" | "actividad">("datos");
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Editar perfil" description="Los cambios se guardan al momento. Tus registros pasados no cambian." wide
      footer={<Button variant="primary" size="lg" className="w-full" onClick={() => onOpenChange(false)}>Listo</Button>}>
      <Segmented className="mb-5" value={tab} onChange={setTab} options={[{ value: "datos", label: "Datos" }, { value: "objetivo", label: "Objetivo" }, { value: "actividad", label: "Actividad" }]} />
      {tab === "datos" && (
        <div className="space-y-5">
          <Field label="Nombre o apodo"><Input value={s.name} maxLength={30} onChange={(e) => st.updateSettings({ name: e.target.value.slice(0, 30) })} /></Field>
          <AgeInput age={ageFromBirthYear(p.birthYear)} onAge={(a) => up({ birthYear: a ? new Date().getFullYear() - a : undefined })} />
          <div><p className="label mb-2">Sexo para las estimaciones</p><SexPicker sex={p.sex} onSex={(sex) => up({ sex })} /></div>
          <HeightInput cm={p.heightCm} unit={p.units.height} onCm={(heightCm) => up({ heightCm })} onUnit={(height) => up({ units: { ...p.units, height } })} />
          <Field label="Grasa corporal (%, opcional)" hint="Solo si la mediste (báscula de bioimpedancia, DEXA o plicometría). Mejora la estimación.">
            <BodyFat value={p.bodyFatPct} onValue={(bodyFatPct) => up({ bodyFatPct })} />
          </Field>
        </div>
      )}
      {tab === "objetivo" && (
        <div className="space-y-5">
          <GoalPicker goal={p.goal} secondary={p.secondaryGoals} custom={p.customGoal} onChange={(g) => up(g)} />
          <div>
            <WeightInput kg={s.goalWeight} unit={p.units.weight} onKg={(goalWeight) => st.updateSettings({ goalWeight })} label="Peso meta (opcional)" min={30} max={300} />
            {p.goal === "recomposicion" && <p className="mt-2 text-[13px] text-muted">En recomposición no hace falta un peso meta: lo importante es la composición, no la báscula.</p>}
          </div>
        </div>
      )}
      {tab === "actividad" && (
        <div className="space-y-6">
          <div><p className="label mb-2">Nivel de actividad diaria</p><ActivityPicker value={p.activity} onChange={(activity) => up({ activity })} /></div>
          <div><p className="label mb-2">Días de entrenamiento por semana</p>
            <TrainingPicker value={p.trainingDays} onChange={(trainingDays) => { up({ trainingDays }); st.updateSettings({ weekPattern: weekPatternFor(trainingDays) }); }} /></div>
        </div>
      )}
    </Sheet>
  );
}
function BodyFat({ value, onValue }: { value?: number; onValue: (v?: number) => void }) {
  return <NumberInput inputMode="decimal" value={value} min={3} max={70} onValue={onValue} errorText="Entre 3 y 70 %." aria-label="Grasa corporal en porcentaje" />;
}

/** Origen de los objetivos + botón para estimarlos o recalcularlos. */
export function TargetsSourceBar() {
  const st = useStore(); const p = st.settings.profile; const [open, setOpen] = React.useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 pt-3 md:px-5">
      {p.targetsSource ? <Badge tone={p.targetsSource === "estimado" ? "brand" : "neutral"}>{SOURCE_LABEL[p.targetsSource]}</Badge> : <Badge>Sin definir</Badge>}
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}><Calculator size={16} />{p.estimate ? "Recalcular estimación" : "Estimar mis objetivos"}</Button>
      {p.targetsSource && p.targetsSource !== "estimado" && (
        <Button size="sm" variant="ghost" onClick={() => st.updateProfile({ targetsSource: p.targetsSource === "nutriologo" ? "personalizado" : "nutriologo" })}>
          {p.targetsSource === "nutriologo" ? "No son de mi nutriólogo" : "Son de mi nutriólogo"}
        </Button>
      )}
      <EstimateSheet open={open} onOpenChange={setOpen} />
    </div>
  );
}

/** Estimación a partir del perfil, comparada con los objetivos actuales. Aplicarla solo afecta de hoy en adelante. */
export function EstimateSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const st = useStore(); const s = st.settings; const lw = latestWeight(st);
  const e = estimate(inputFromProfile(s.profile, lw?.kg));
  const cur = s.targets.entreno;
  const rows: [string, number | undefined, number | undefined, string][] = e.ok ? [
    ["Calorías", cur.kcal, e.kcal, "kcal"], ["Proteína", cur.protein, e.protein, "g"], ["Grasa", cur.fat, e.fat, "g"],
    ["Carbohidratos", cur.carbs, e.carbs, "g"], ["Fibra", cur.fiber, e.fiber, "g"], ["Agua", cur.water, e.water, "ml"],
  ] : [];
  const apply = () => {
    if (!e.ok) return;
    st.setTargets(toTargets(e), "estimado", { at: new Date().toISOString(), method: e.method, bmr: e.bmr, tdee: e.tdee, targets: toTargets(e).entreno });
    toast("Objetivos estimados aplicados desde hoy. Los días anteriores conservan los suyos."); onOpenChange(false);
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Estimar mis objetivos" description="Con tu perfil y tu último peso. Es un punto de partida: ajústalo cuando quieras."
      footer={e.ok ? <Button variant="primary" size="lg" className="w-full" onClick={apply}><Sparkles size={17} />Usar en entreno y descanso</Button> : undefined}>
      {!e.ok ? (
        <div className="space-y-3"><p className="rounded-2xl bg-warm/15 p-4 text-[14px]">{e.message}</p>
          {e.reason === "faltan" && <p className="text-[13px] text-muted">Complétalos en «Editar perfil» (o registra tu peso) y vuelve aquí.</p>}</div>
      ) : (
        <div className="space-y-4">
          {s.profile.targetsSource === "nutriologo" && <p className="rounded-2xl bg-warm/15 p-4 text-[14px]">Tus objetivos actuales son de tu nutriólogo. Te sugerimos conservarlos; la estimación es solo una referencia.</p>}
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full text-[14px]">
              <thead><tr className="text-left text-[12px] text-muted"><th className="px-3 py-2 font-medium">Objetivo</th><th className="px-3 py-2 text-right font-medium">Actual</th><th className="px-3 py-2 text-right font-medium">Estimado</th></tr></thead>
              <tbody>{rows.map(([l, a, b, u]) => <tr key={l} className="border-t border-line/70"><td className="px-3 py-2">{l}</td><td className="px-3 py-2 text-right num text-muted">{a ? `${fmt(a)} ${u}` : "—"}</td><td className="px-3 py-2 text-right font-semibold num">{fmt(b)} {u}</td></tr>)}</tbody>
            </table>
          </div>
          <EstimateExplain e={e} />
        </div>
      )}
    </Sheet>
  );
}

/** Peso actual, cambio y evolución de los últimos 90 días, con la unidad elegida. */
export function WeightCard() {
  const st = useStore(); const ui = useUI(); const u = st.settings.profile.units.weight; const lw = latestWeight(st);
  const t = todayISO(); const from = shiftDate(t, -89);
  const data = weightSeries(st, from, t).map((w) => ({ date: w.date, label: dayLabel(w.date, "tiny"), kg: w.kg === null ? null : weightIn(w.kg, u), trend: w.trend === null ? null : Math.round(weightIn(w.trend, u) * 100) / 100 }));
  const pts = data.filter((d) => d.trend !== null);
  const weighIns = data.filter((d) => d.kg !== null).length; // la tendencia se extiende 7 días: cuenta pesajes reales
  const delta = weighIns > 1 ? pts[pts.length - 1].trend! - pts[0].trend! : null;
  const goal = st.settings.goalWeight;
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><Scale size={17} className="text-primary-ink" />Peso y evolución</span>} subtitle="Tendencia de 7 días en los últimos 90. Es un dato, no una calificación."
        action={<Button size="sm" variant="primary" onClick={() => ui.open("weight")}>Registrar peso</Button>} />
      <div className="px-4 pb-4 pt-3 md:px-5">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <div><p className="label">Último</p><p className="display text-[26px] font-extrabold num">{lw ? fmtWeight(lw.kg, u) : "—"}</p>{lw && <p className="text-[12px] text-muted">{capitalize(dayLabel(lw.date, "short"))}</p>}</div>
          <div><p className="label">Cambio en el periodo</p><p className="display text-[26px] font-extrabold num">{delta === null ? "—" : `${delta > 0 ? "+" : ""}${fmt(delta, 1)} ${u}`}</p></div>
          {goal && <div><p className="label">Meta</p><p className="display text-[26px] font-extrabold num">{fmtWeight(goal, u)}</p></div>}
        </div>
        {weighIns > 1 ? (
          <div className="mt-3 h-[160px]"><ResponsiveContainer>
            <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" minTickGap={40} />
              <YAxis {...AXIS} domain={["dataMin - 1", "dataMax + 1"]} width={44} allowDecimals={false} tickFormatter={(v: number) => fmt(v, 0)} />
              <Tooltip content={<ChartTooltip rows={[{ key: "kg", label: "Peso", color: "rgb(var(--muted))", unit: u, decimals: 1 }, { key: "trend", label: "Tendencia", color: "rgb(var(--primary))", unit: u, decimals: 1 }]} />} />
              {goal && <ReferenceLine y={weightIn(goal, u)} ifOverflow="extendDomain" stroke="rgb(var(--muted))" strokeDasharray="4 4" />}
              <Line dataKey="kg" stroke="transparent" dot={{ r: 3, fill: "rgb(var(--muted))", stroke: "rgb(var(--surface))", strokeWidth: 2 }} isAnimationActive={false} />
              <Line dataKey="trend" stroke="rgb(var(--primary))" strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer></div>
        ) : <p className="mt-3 text-[13px] text-muted">Con dos pesajes o más verás aquí tu tendencia.</p>}
        {u === "lb" && <p className="mt-2 text-[12px] text-muted">Se guarda en kg; aquí se muestra en libras (1 kg = {fmt(kgToLb(1), 2)} lb).</p>}
      </div>
    </Card>
  );
}

export function DietCard() {
  const st = useStore(); const d = st.settings.profile.diet;
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><UtensilsCrossed size={17} className="text-primary-ink" />Preferencias alimentarias</span>}
        subtitle={d.prefs.length ? d.prefs.map((k) => DIET[k]).join(" · ") : "Opcional. Se usarán para sugerencias en próximas versiones."} />
      <div className="px-4 pb-4 pt-3 md:px-5"><DietPicker prefs={d.prefs} avoid={d.avoid} onChange={(diet) => st.updateProfile({ diet })} /></div>
    </Card>
  );
}

export function UnitsCard() {
  const st = useStore(); const u = st.settings.profile.units;
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><Ruler size={17} className="text-primary-ink" />Unidades</span>} subtitle="Cambia cómo se muestran y capturan. Tus datos se guardan igual." />
      <div className="space-y-4 px-4 pb-4 pt-3 md:px-5">
        <div><p className="label mb-2">Peso</p><Segmented value={u.weight} onChange={(weight) => st.updateProfile({ units: { ...u, weight } })} options={[{ value: "kg", label: "Kilogramos" }, { value: "lb", label: "Libras" }]} /></div>
        <div><p className="label mb-2">Estatura</p><Segmented value={u.height} onChange={(height) => st.updateProfile({ units: { ...u, height } })} options={[{ value: "cm", label: "Centímetros" }, { value: "ftin", label: "Pies y pulgadas" }]} /></div>
        <p className="text-[12.5px] text-muted">Energía en kcal, alimentos en gramos y agua en ml.</p>
      </div>
    </Card>
  );
}

