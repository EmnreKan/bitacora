import * as React from "react";
import { AlertTriangle, CalendarX, Ellipsis, PackagePlus, Pause, Pencil, Pill, Play, Plus, Trash2, History } from "lucide-react";
import * as DM from "@radix-ui/react-dropdown-menu";
import { useStore } from "@/store/store";
import { adherence, convert, costPerDay, costPerServing, dayTotals, daysLeft, scheduledOn, suppDailyServings } from "@/store/calc";
import type { Supplement } from "@/store/types";
import { NUTRIENT, type NutrientKey } from "@/data/nutrients";
import { useUI } from "@/lib/ui-store";
import { capitalize, cn, dayLabel, daysBetween, fmt, money, parseDecimal, shiftDate, todayISO } from "@/lib/utils";
import { Badge, Bar, Button, Card, CardHeader, EmptyState, Field, Input, Sheet, toast } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { SuppCheckList } from "@/features/shared/QuickSheets";
import { SupplementForm } from "./SupplementForm";

export function Supplements() {
  const st = useStore(); const ui = useUI(); const t = todayISO(); const date = ui.date;
  const [form, setForm] = React.useState<{ open: boolean; s?: Supplement }>({ open: false });
  const [buy, setBuy] = React.useState<Supplement | null>(null); const [hist, setHist] = React.useState<Supplement | null>(null);
  const [confirmDel, setConfirmDel] = React.useState<Supplement | null>(null);
  const list = [...st.supplements].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  const monthly = list.filter((s) => s.active).reduce((a, s) => a + (costPerDay(s) ?? 0) * 30.4, 0);
  const adh = adherence(st, shiftDate(t, -29), t);
  const alerts = list.filter((s) => s.active).flatMap((s) => {
    const out: { s: Supplement; text: string; tone: "warn" | "danger" }[] = []; const dl = daysLeft(s);
    if (dl !== null && dl <= s.reorderDays) out.push({ s, text: dl < 1 ? `${s.name}: se terminó el inventario` : `${s.name}: quedan ~${fmt(Math.floor(dl))} días, considera reponer`, tone: dl < 3 ? "danger" : "warn" });
    if (s.expiryDate) { const d = daysBetween(t, s.expiryDate); if (d <= 45) out.push({ s, text: d < 0 ? `${s.name}: caducó el ${dayLabel(s.expiryDate, "tiny")}` : `${s.name}: caduca en ${d} días`, tone: d < 0 ? "danger" : "warn" }); }
    return out;
  });

  return (
    <div>
      <PageTitle title="Suplementos" subtitle="Tomas del día, inventario, costos e ingredientes activos." action={<Button variant="primary" onClick={() => setForm({ open: true })}><Plus size={17} />Agregar</Button>} />

      {!list.length ? (
        <Card><EmptyState icon={<Pill size={20} />} title="Aún no agregas suplementos" text="Registra tu Omega-3, creatina o vitaminas con sus datos de etiqueta: la app te recordará las tomas, el inventario y el costo." action={<Button variant="primary" onClick={() => setForm({ open: true })}><Plus size={16} />Agregar suplemento</Button>} /></Card>
      ) : (
        <>
          {alerts.length > 0 && <div className="mb-4 space-y-2">{alerts.map((a, i) => (
            <div key={i} className={cn("flex items-center gap-3 rounded-2xl border px-4 py-3 text-[13.5px]", a.tone === "danger" ? "border-danger/40 bg-danger/10 text-ink" : "border-warm/50 bg-warm/15 text-ink")}>
              {a.text.includes("caduc") ? <CalendarX size={17} className={a.tone === "danger" ? "text-danger" : "text-warn"} /> : <AlertTriangle size={17} className={a.tone === "danger" ? "text-danger" : "text-warn"} />}<span className="flex-1">{a.text}</span>
              {!a.text.includes("caduc") && <Button size="sm" variant="ghost" className="text-current" onClick={() => setBuy(a.s)}>Registrar compra</Button>}
            </div>))}</div>}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr]">
            <Card>
              <CardHeader title={date === t ? "Tomas de hoy" : `Tomas · ${dayLabel(date)}`} subtitle={adh.pct === null ? undefined : `Cumplimiento de 30 días: ${fmt(adh.pct * 100)}%`} />
              <div className="px-4 pb-3 md:px-5"><SuppCheckList date={date} compact /></div>
            </Card>
            <ActiveIngredients date={date} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Card className="p-4"><p className="label">Costo mensual estimado</p><p className="mt-1 text-[22px] font-semibold num">{money(monthly)}</p><p className="text-[12px] text-muted">Suplementos activos</p></Card>
            <Card className="p-4"><p className="label">Costo diario</p><p className="mt-1 text-[22px] font-semibold num">{money(monthly / 30.4)}</p><p className="text-[12px] text-muted">Según precio y porciones</p></Card>
            <Card className="col-span-2 p-4 md:col-span-1"><p className="label">Activos</p><p className="mt-1 text-[22px] font-semibold num">{list.filter((s) => s.active).length}<span className="text-[13px] text-muted"> de {list.length}</span></p><p className="text-[12px] text-muted">Pausados no cuentan en el costo</p></Card>
          </div>

          <h2 className="mb-3 mt-7 text-[17px] font-semibold tracking-tight">Mis suplementos</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {list.map((s) => <SuppCard key={s.id} s={s} onEdit={() => setForm({ open: true, s })} onBuy={() => setBuy(s)} onHistory={() => setHist(s)} onDelete={() => setConfirmDel(s)} />)}
          </div>
        </>
      )}

      <SupplementForm open={form.open} initial={form.s} onClose={() => setForm({ open: false })} />
      <PurchaseSheet s={buy} onClose={() => setBuy(null)} />
      <HistorySheet s={hist} onClose={() => setHist(null)} />
      <Sheet open={!!confirmDel} onOpenChange={(o) => !o && setConfirmDel(null)} title="¿Eliminar suplemento?" description="Se borran también su historial de tomas y compras. Si solo dejaste de tomarlo, mejor páusalo."
        footer={<div className="flex gap-2"><Button className="flex-1" onClick={() => setConfirmDel(null)}>Cancelar</Button><Button variant="danger" className="flex-1" onClick={() => { st.deleteSupplement(confirmDel!.id); setConfirmDel(null); toast("Suplemento eliminado."); }}>Eliminar</Button></div>}>
        <p className="text-[14px]">{confirmDel?.name}</p>
      </Sheet>
    </div>
  );
}

function SuppCard({ s, onEdit, onBuy, onHistory, onDelete }: { s: Supplement; onEdit: () => void; onBuy: () => void; onHistory: () => void; onDelete: () => void }) {
  const st = useStore(); const t = todayISO(); const dl = daysLeft(s); const cps = costPerServing(s); const cpd = costPerDay(s);
  const containerDays = s.servingsPerContainer && suppDailyServings(s) ? s.servingsPerContainer / suppDailyServings(s) : null;
  const last14 = Array.from({ length: 14 }, (_, i) => shiftDate(t, i - 13)).map((d) => {
    if (!scheduledOn(s, d)) return { d, v: null as number | null };
    const need = s.times.length * s.dosePerIntake; const got = st.suppLogs.filter((l) => l.suppId === s.id && l.date === d).reduce((a, l) => a + l.servings, 0);
    return { d, v: Math.min(1, got / need) };
  });
  const item = "flex h-10 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-[14px] outline-none data-[highlighted]:bg-raised";
  return (
    <Card className={cn("p-4 md:p-5", !s.active && "opacity-60")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5"><h3 className="text-[16px] font-semibold tracking-tight">{s.name}</h3>{!s.active && <Badge>Pausado</Badge>}{s.demo && <Badge tone="warn">Demo</Badge>}</div>
          <p className="text-[12.5px] text-muted">{[s.brand, capitalize(s.form), s.servingLabel].filter(Boolean).join(" · ")}</p>
        </div>
        <DM.Root>
          <DM.Trigger asChild><Button size="icon" variant="ghost" aria-label="Acciones"><Ellipsis size={18} /></Button></DM.Trigger>
          <DM.Portal><DM.Content align="end" sideOffset={6} className="z-50 min-w-[210px] rounded-xl border border-line bg-surface p-1 shadow-2xl">
            <DM.Item className={item} onSelect={onEdit}><Pencil size={16} />Editar</DM.Item>
            <DM.Item className={item} onSelect={onBuy}><PackagePlus size={16} />Registrar compra</DM.Item>
            <DM.Item className={item} onSelect={onHistory}><History size={16} />Historial</DM.Item>
            <DM.Item className={item} onSelect={() => st.setSupplementActive(s.id, !s.active)}>{s.active ? <Pause size={16} /> : <Play size={16} />}{s.active ? "Pausar" : "Reanudar"}</DM.Item>
            <DM.Item className={cn(item, "text-danger")} onSelect={onDelete}><Trash2 size={16} />Eliminar</DM.Item>
          </DM.Content></DM.Portal>
        </DM.Root>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {s.totalPerServing && s.totalPerServing.amount > 0 && <span className="chip h-7 text-[12px]">{s.totalPerServing.label}: {fmt(s.totalPerServing.amount)} {s.totalPerServing.unit}</span>}
        {s.ingredients.map((i, k) => <span key={k} className="chip h-7 text-[12px] text-ink">{i.key === "custom" ? i.name : i.name || NUTRIENT[i.key].label} <b className="num">{fmt(i.amount, 1)} {i.unit}</b></span>)}
      </div>
      {s.totalPerServing && s.ingredients.some((i) => ["epa", "dha", "dpa"].includes(i.key)) && (() => {
        const o3 = s.ingredients.filter((i) => ["epa", "dha", "dpa"].includes(i.key)).reduce((a, i) => a + (convert(i.amount, i.unit, i.key as NutrientKey) ?? 0), 0);
        const totalMg = convert(s.totalPerServing.amount, s.totalPerServing.unit, "epa") ?? 0;
        return totalMg ? <p className="mt-2 text-[12px] text-muted">Omega-3 real por porción: <b className="text-ink num">{fmt(o3)} mg</b> de {fmt(totalMg)} mg de aceite ({fmt((o3 / totalMg) * 100)}%).</p> : null;
      })()}

      <div className="mt-4 grid grid-cols-3 gap-3 text-[12.5px]">
        <div><p className="text-muted">Dosis</p><p className="font-medium num">{fmt(s.dosePerIntake)} × {s.times.length}/día</p><p className="text-faint num">{s.times.join(" · ")}</p></div>
        <div><p className="text-muted">Por porción</p><p className="font-medium num">{money(cps)}</p><p className="text-faint">al día {money(cpd)}</p></div>
        <div><p className="text-muted">Al mes</p><p className="font-medium num">{money(cpd === null ? null : cpd * 30.4)}</p><p className="text-faint">{s.days.length === 7 ? "Diario" : `${s.days.length} días/sem`}</p></div>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex justify-between text-[12.5px]"><span className="text-muted">Inventario: <b className="text-ink num">{fmt(s.inventory)}</b> porciones</span><span className={cn("num", dl !== null && dl <= s.reorderDays ? "text-warn" : "text-muted")}>{dl === null ? "—" : `~${fmt(Math.floor(dl))} días`}</span></div>
        <Bar value={dl ?? 0} max={containerDays ?? dl ?? 1} color={dl !== null && dl <= s.reorderDays ? "rgb(var(--warn))" : "rgb(var(--primary))"} />
        {s.expiryDate && <p className="mt-1.5 text-[12px] text-faint">Caduca: {dayLabel(s.expiryDate, "tiny")} {s.expiryDate.slice(0, 4)}</p>}
      </div>

      <div className="mt-4">
        <p className="mb-1.5 text-[12px] text-muted">Últimos 14 días</p>
        <div className="flex gap-1">{last14.map((x) => <span key={x.d} title={`${dayLabel(x.d, "tiny")}: ${x.v === null ? "no programado" : fmt(x.v * 100) + "%"}`}
          className={cn("h-5 flex-1 rounded-[4px]", x.v === null && "hatch")} style={x.v === null ? undefined : { background: x.v > 0 ? `rgb(var(--primary) / ${0.25 + x.v * 0.75})` : "rgb(var(--line))" }} />)}</div>
      </div>
      {s.notes && <p className="mt-3 text-[12.5px] text-muted">{s.notes}</p>}
    </Card>
  );
}

function ActiveIngredients({ date }: { date: string }) {
  const st = useStore(); const tot = dayTotals(st, date);
  const keys = Array.from(new Set(st.supplements.flatMap((s) => s.ingredients.filter((i) => i.key !== "custom").map((i) => i.key as NutrientKey))));
  const customs = new Map<string, { amount: number; unit: string }>();
  for (const l of st.suppLogs.filter((x) => x.date === date)) {
    const s = st.supplements.find((x) => x.id === l.suppId); if (!s) continue;
    for (const i of s.ingredients) if (i.key === "custom") { const c = customs.get(i.name) ?? { amount: 0, unit: i.unit }; c.amount += i.amount * l.servings; customs.set(i.name, c); }
  }
  return (
    <Card>
      <CardHeader title="Ingredientes activos del día" subtitle="Suplementos + comida, sin contar dos veces." />
      <div className="px-4 pb-4 pt-2 md:px-5">
        {!keys.length && !customs.size ? <p className="py-4 text-[13px] text-muted">Agrega ingredientes activos a tus suplementos para verlos aquí.</p> : (
          <table className="w-full text-[13px]">
            <thead><tr className="text-muted"><th className="py-1.5 text-left font-medium">Ingrediente</th><th className="text-right font-medium">Suplementos</th><th className="text-right font-medium">Comida</th><th className="text-right font-medium">Total</th></tr></thead>
            <tbody>
              {keys.map((k) => <tr key={k} className="border-t border-line/60"><td className="py-2">{NUTRIENT[k].label}</td><td className="text-right num">{fmt(tot.supps[k] ?? 0, NUTRIENT[k].decimals)}</td><td className="text-right num text-muted">{tot.food[k] === undefined ? "—" : fmt(tot.food[k], NUTRIENT[k].decimals)}</td><td className="text-right font-semibold num">{fmt(tot.total[k] ?? 0, NUTRIENT[k].decimals)} <span className="font-normal text-faint">{NUTRIENT[k].unit}</span></td></tr>)}
              {[...customs].map(([name, c]) => <tr key={name} className="border-t border-line/60"><td className="py-2">{name}</td><td className="text-right num">{fmt(c.amount, 1)}</td><td className="text-right text-muted">—</td><td className="text-right font-semibold num">{fmt(c.amount, 1)} <span className="font-normal text-faint">{c.unit}</span></td></tr>)}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}

function PurchaseSheet({ s, onClose }: { s: Supplement | null; onClose: () => void }) {
  const st = useStore(); const [price, setPrice] = React.useState(""); const [per, setPer] = React.useState(""); const [date, setDate] = React.useState(todayISO()); const [err, setErr] = React.useState("");
  React.useEffect(() => { if (s) { setPrice(s.price ? String(s.price) : ""); setPer(s.servingsPerContainer ? String(s.servingsPerContainer) : ""); setDate(todayISO()); setErr(""); } }, [s]);
  const save = () => { const p = parseDecimal(price) ?? NaN; const n = parseDecimal(per) ?? NaN; if (!(p >= 0) || !(n > 0)) { setErr("Escribe el precio y las porciones del envase."); return; } st.addPurchase({ suppId: s!.id, date, price: p, servings: n }); toast(`Compra registrada: +${n} porciones`); onClose(); };
  return (
    <Sheet open={!!s} onOpenChange={(o) => !o && onClose()} title="Registrar compra" description={s?.name} footer={<Button variant="primary" size="lg" className="w-full" onClick={save}>Guardar compra</Button>}>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Precio (MXN)"><Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <Field label="Porciones"><Input inputMode="numeric" value={per} onChange={(e) => setPer(e.target.value)} /></Field>
        <Field label="Fecha"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      {err && <p className="mt-2 text-[12px] text-danger">{err}</p>}
      <p className="mt-3 text-[12.5px] text-muted">Se suman al inventario y cuentan en tu gasto mensual.</p>
    </Sheet>
  );
}

function HistorySheet({ s, onClose }: { s: Supplement | null; onClose: () => void }) {
  const st = useStore();
  const logs = s ? st.suppLogs.filter((l) => l.suppId === s.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 60) : [];
  const buys = s ? st.purchases.filter((p) => p.suppId === s.id).sort((a, b) => b.date.localeCompare(a.date)) : [];
  return (
    <Sheet open={!!s} onOpenChange={(o) => !o && onClose()} title="Historial" description={s?.name}>
      <p className="label mb-2">Compras</p>
      {buys.length ? buys.map((p) => <div key={p.id} className="flex justify-between border-b border-line/60 py-2 text-[13.5px]"><span>{capitalize(dayLabel(p.date, "short"))}</span><span className="num">{money(p.price)} · {fmt(p.servings)} porciones</span></div>) : <p className="text-[13px] text-muted">Sin compras registradas.</p>}
      <p className="label mb-2 mt-5">Tomas</p>
      {logs.length ? logs.map((l) => <div key={l.id} className="flex items-center justify-between border-b border-line/60 py-1.5 text-[13.5px]"><span>{capitalize(dayLabel(l.date, "short"))} · {l.time}</span><span className="flex items-center gap-2 num">{fmt(l.servings)} porción(es)<Button variant="ghost" size="icon" onClick={() => st.deleteSuppLog(l.id)} aria-label="Deshacer toma"><Trash2 size={14} /></Button></span></div>) : <p className="text-[13px] text-muted">Sin tomas registradas.</p>}
    </Sheet>
  );
}
