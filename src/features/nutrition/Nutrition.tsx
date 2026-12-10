import * as React from "react";
import * as DM from "@radix-ui/react-dropdown-menu";
import { Check, Copy, CopyPlus, Ellipsis, LayoutTemplate, Plus, CalendarClock, UtensilsCrossed } from "lucide-react";
import { useStore } from "@/store/store";
import { dayTotals, dayTypeFor, entryNutrients, targetsFor } from "@/store/calc";
import { MEALS, type LogEntry, type MealKey } from "@/store/types";
import { useUI } from "@/lib/ui-store";
import { capitalize, cn, fmt, fullDate, shiftDate, todayISO } from "@/lib/utils";
import { MICRO_KEYS, NUTRIENT, type NutrientKey } from "@/data/nutrients";
import { Badge, Bar, Button, Card, CardHeader, EmptyState, Field, Input, Select, Sheet, Switch, toast } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { DateStrip } from "@/features/shared/QuickSheets";

export function Nutrition() {
  const st = useStore(); const ui = useUI(); const date = ui.date;
  const tot = dayTotals(st, date); const n = tot.total; const tg = targetsFor(st, date); const training = dayTypeFor(st, date) === "entreno";
  const dayEntries = st.entries.filter((e) => e.date === date);
  const [copy, setCopy] = React.useState<{ meal: MealKey } | null>(null);
  const [tpl, setTpl] = React.useState<{ meal: MealKey } | null>(null);
  const visibleMeals = MEALS.filter((m) => (m.key === "pre" || m.key === "post" ? training || dayEntries.some((e) => e.meal === m.key) : true));

  return (
    <div>
      <PageTitle title="Nutrición" subtitle={capitalize(fullDate(date))} />
      <Card className="mb-4 p-2"><DateStrip date={date} onChange={ui.setDate} /></Card>

      <Card className="mb-4 p-4 md:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="label">Total del día</p><p className="text-[30px] font-semibold leading-none tracking-tight num">{fmt(n.kcal)}<span className="ml-1 text-[14px] font-medium text-muted">/ {tg.kcal ? fmt(tg.kcal) : "—"} kcal</span></p></div>
          <Badge tone={training ? "brand" : "neutral"}>{training ? "Día de entrenamiento" : "Día de descanso"}</Badge>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 md:grid-cols-4">
          {(["protein", "fat", "carbs", "fiber"] as const).map((k) => (
            <div key={k}>
              <div className="mb-1 flex justify-between text-[12.5px]"><span className="text-muted">{NUTRIENT[k].label}</span><span className="num">{fmt(n[k])}<span className="text-muted"> / {tg[k] ? fmt(tg[k]) : "—"} g</span></span></div>
              <Bar value={n[k] ?? 0} max={tg[k]} color={`rgb(var(--${k}))`} />
            </div>
          ))}
        </div>
      </Card>

      <div className="space-y-3">
        {visibleMeals.map((m) => {
          const items = dayEntries.filter((e) => e.meal === m.key).sort((a, b) => a.time.localeCompare(b.time));
          const real = items.filter((e) => !e.planned); const plannedItems = items.filter((e) => e.planned);
          const k = real.reduce((a, e) => a + (entryNutrients(e).kcal ?? 0), 0);
          const p = real.reduce((a, e) => a + (entryNutrients(e).protein ?? 0), 0);
          return (
            <Card key={m.key}>
              <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3 md:px-5">
                <div className="min-w-0"><h3 className="text-[15px] font-semibold">{m.label}</h3>
                  <p className="text-[12.5px] text-muted num">{real.length ? `${fmt(k)} kcal · ${fmt(p)} g proteína` : plannedItems.length ? `${plannedItems.length} planificado(s)` : "Sin registros"}</p></div>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => ui.openFood({ date, meal: m.key, planned: date > todayISO() })} aria-label={`Agregar a ${m.label}`}><Plus size={16} />Agregar</Button>
                  <MealMenu disabled={!items.length}
                    onCopy={() => setCopy({ meal: m.key })}
                    onFromYesterday={() => { const c = st.copyMeal(shiftDate(date, -1), m.key, date, m.key); toast(c ? `Se copiaron ${c} alimento(s) de ayer.` : "Ayer no hay registros en esta comida.", c ? "ok" : "info"); }}
                    onTemplate={() => setTpl({ meal: m.key })}
                    onEatPlanned={plannedItems.length ? () => { st.markEaten(plannedItems.map((x) => x.id)); toast("Marcado como consumido."); } : undefined} />
                </div>
              </div>
              {items.length > 0 && <div className="px-2 pb-2 md:px-3">{items.map((e) => <EntryRow key={e.id} e={e} onOpen={() => ui.openFood({ date, meal: e.meal, planned: !!e.planned, edit: e })} onEat={() => { st.markEaten([e.id]); toast("Marcado como consumido."); }} />)}</div>}
              {!items.length && <div className="pb-2" />}
            </Card>
          );
        })}
      </div>

      <DayDetails date={date} />

      <CopySheet open={!!copy} meal={copy?.meal} date={date} onClose={() => setCopy(null)} />
      <TemplateSheet open={!!tpl} meal={tpl?.meal} date={date} onClose={() => setTpl(null)} />
    </div>
  );
}

function EntryRow({ e, onOpen, onEat }: { e: LogEntry; onOpen: () => void; onEat: () => void }) {
  const n = entryNutrients(e);
  return (
    <div className={cn("flex items-center gap-2 rounded-xl px-2", e.planned && "border border-dashed border-line")}>
      <button onClick={onOpen} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5"><p className={cn("truncate text-[14.5px] font-medium", e.planned && "text-muted")}>{e.food.name}</p>{e.planned && <Badge>Planificado</Badge>}</div>
          <p className="truncate text-[12.5px] text-muted">{[e.food.brand, e.qty !== 1 ? `${fmt(e.qty, 2)} × ${e.servingLabel}` : e.servingLabel, e.time].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[14px] font-semibold num">{fmt(n.kcal)} <span className="text-[11px] font-normal text-muted">kcal</span></p>
          <p className="text-[11.5px] text-muted num"><span className="text-protein">{fmt(n.protein)}</span> · <span className="text-fat">{fmt(n.fat)}</span> · <span className="text-carbs">{fmt(n.carbs)}</span> g</p>
        </div>
      </button>
      {e.planned && <Button size="icon" variant="ghost" onClick={onEat} aria-label="Marcar como consumido"><Check size={17} /></Button>}
    </div>
  );
}

function MealMenu({ disabled, onCopy, onFromYesterday, onTemplate, onEatPlanned }: { disabled: boolean; onCopy: () => void; onFromYesterday: () => void; onTemplate: () => void; onEatPlanned?: () => void }) {
  const item = "flex h-10 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-[14px] outline-none data-[highlighted]:bg-raised data-[disabled]:opacity-40";
  return (
    <DM.Root>
      <DM.Trigger asChild><Button size="icon" variant="ghost" aria-label="Más acciones"><Ellipsis size={18} /></Button></DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={6} className="z-50 min-w-[220px] rounded-xl border border-line bg-surface p-1 shadow-2xl">
          <DM.Item className={item} onSelect={onFromYesterday}><CopyPlus size={16} />Copiar de ayer</DM.Item>
          <DM.Item className={item} disabled={disabled} onSelect={onCopy}><Copy size={16} />Duplicar en otro día</DM.Item>
          <DM.Item className={item} disabled={disabled} onSelect={onTemplate}><LayoutTemplate size={16} />Guardar como plantilla</DM.Item>
          {onEatPlanned && <DM.Item className={item} onSelect={onEatPlanned}><CalendarClock size={16} />Marcar planificados como consumidos</DM.Item>}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}

function CopySheet({ open, meal, date, onClose }: { open: boolean; meal?: MealKey; date: string; onClose: () => void }) {
  const st = useStore(); const [to, setTo] = React.useState(shiftDate(date, 1)); const [toMeal, setToMeal] = React.useState<MealKey>(meal ?? "comida"); const [planned, setPlanned] = React.useState(true);
  React.useEffect(() => { if (open) { setTo(shiftDate(date, 1)); setToMeal(meal ?? "comida"); setPlanned(true); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!meal) return null;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Duplicar comida" description={`Copia ${MEALS.find((m) => m.key === meal)?.label.toLowerCase()} a otro día.`}
      footer={<Button variant="primary" size="lg" className="w-full" onClick={() => { const c = st.copyMeal(date, meal, to, toMeal, planned); toast(`${c} alimento(s) copiados.`); onClose(); }}>Duplicar</Button>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Comida"><Select value={toMeal} onChange={(e) => setToMeal(e.target.value as MealKey)}>{MEALS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</Select></Field>
      </div>
      <label className="mt-4 flex items-center justify-between rounded-xl border border-line px-3 py-2.5"><span className="text-[14px]">Copiar como planificado</span><Switch checked={planned} onCheckedChange={setPlanned} label="Copiar como planificado" /></label>
    </Sheet>
  );
}

function TemplateSheet({ open, meal, date, onClose }: { open: boolean; meal?: MealKey; date: string; onClose: () => void }) {
  const st = useStore(); const [name, setName] = React.useState("");
  React.useEffect(() => { if (open && meal) setName(`${MEALS.find((m) => m.key === meal)?.label} habitual`); }, [open, meal]);
  if (!meal) return null;
  const items = st.entries.filter((e) => e.date === date && e.meal === meal);
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Guardar como plantilla" description={`${items.length} alimento(s). La podrás aplicar desde el Planificador.`}
      footer={<Button variant="primary" size="lg" className="w-full" disabled={!name.trim()} onClick={() => { st.saveTemplate(name.trim(), items.map((e) => ({ foodId: e.foodId, food: e.food, grams: e.grams, qty: e.qty, servingLabel: e.servingLabel, meal: e.meal }))); toast("Plantilla guardada."); onClose(); }}>Guardar</Button>}>
      <Field label="Nombre"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <ul className="mt-4 space-y-1 text-[13.5px] text-muted">{items.map((e) => <li key={e.id}>• {e.food.name} — {e.servingLabel}</li>)}</ul>
    </Sheet>
  );
}

function DayDetails({ date }: { date: string }) {
  const st = useStore(); const tot = dayTotals(st, date); const refs = st.settings.microRefs;
  const hasAny = st.entries.some((e) => e.date === date && !e.planned) || st.suppLogs.some((l) => l.date === date);
  if (!hasAny) return <Card className="mt-4"><EmptyState icon={<UtensilsCrossed size={20} />} title="Sin registros este día" text="Agrega tu primera comida con el botón de cada sección o con el botón +." /></Card>;
  const rows: NutrientKey[] = ["sugar", "sodium", ...MICRO_KEYS];
  return (
    <Card className="mt-4">
      <CardHeader title="Detalle nutrimental" subtitle="Incluye alimentos y suplementos. Referencias editables en Perfil." />
      <div className="grid gap-x-8 gap-y-2.5 px-4 pb-4 pt-3 md:grid-cols-2 md:px-5">
        {rows.map((k) => {
          const v = tot.total[k]; const ref = refs[k]; const fromSupp = tot.supps[k];
          return (
            <div key={k}>
              <div className="mb-1 flex justify-between text-[13px]"><span className="text-muted">{NUTRIENT[k].label}{k === "sodium" ? " (límite)" : ""}</span>
                <span className="num">{v === undefined ? <span className="text-faint">sin dato</span> : <>{fmt(v, NUTRIENT[k].decimals)} {NUTRIENT[k].unit}</>}{ref ? <span className="text-faint"> / {fmt(ref, 1)}</span> : null}{fromSupp ? <span className="ml-1 text-[11.5px] text-brand">(+supl.)</span> : null}</span></div>
              <Bar value={v ?? 0} max={ref} color="rgb(var(--micro))" height={5} />
            </div>
          );
        })}
      </div>
      <div className="border-t border-line px-4 py-3 md:px-5">
        <p className="label mb-2">Omega-3 (EPA + DHA + DPA)</p>
        <div className="grid grid-cols-3 gap-2">
          {(["epa", "dha", "dpa"] as NutrientKey[]).map((k) => (
            <div key={k} className="rounded-xl border border-line bg-raised px-3 py-2">
              <p className="text-[12px] text-muted">{NUTRIENT[k].label}</p>
              <p className="text-[16px] font-semibold num">{fmt(tot.total[k] ?? 0)} <span className="text-[11px] font-normal text-muted">mg</span></p>
              <p className="text-[11px] text-faint num">Comida {fmt(tot.food[k] ?? 0)} · Supl. {fmt(tot.supps[k] ?? 0)}</p>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
