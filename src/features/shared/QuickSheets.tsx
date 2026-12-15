import * as React from "react";
import { Check, ChevronLeft, ChevronRight, Droplet, Trash2 } from "lucide-react";
import { useStore } from "@/store/store";
import { latestWeight, suppSchedule, targetsFor, waterOn } from "@/store/calc";
import { useUI } from "@/lib/ui-store";
import { cn, dayLabel, fmt, monthLabel, parseDecimal, shiftDate, todayISO, weekStart, capitalize } from "@/lib/utils";
import { Bar, Button, Field, Input, Sheet, toast } from "@/components/ui";
import { useUnits } from "@/lib/useUnits";
import { fmtWeight, weightIn, weightToKg } from "@/lib/units";

export function DateStrip({ date, onChange, allowFuture = true }: { date: string; onChange: (d: string) => void; allowFuture?: boolean }) {
  const start = weekStart(date); const days = Array.from({ length: 7 }, (_, i) => shiftDate(start, i)); const t = todayISO();
  const L = ["L", "M", "M", "J", "V", "S", "D"];
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="label pl-1">{capitalize(monthLabel(start))}</span>
        <div className="flex">
          <Button variant="ghost" size="icon" onClick={() => onChange(shiftDate(date, -7))} aria-label="Semana anterior"><ChevronLeft size={18} /></Button>
          <Button variant="ghost" size="icon" onClick={() => onChange(shiftDate(date, 7))} aria-label="Semana siguiente" disabled={!allowFuture && shiftDate(start, 7) > t}><ChevronRight size={18} /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const dis = !allowFuture && d > t;
          return (
            <button key={d} disabled={dis} onClick={() => onChange(d)} aria-pressed={d === date} aria-label={dayLabel(d)}
              className={cn("flex h-14 flex-col items-center justify-center rounded-xl text-[12px] transition disabled:opacity-30", d === date ? "bg-primary text-on-primary" : "text-muted hover:bg-raised", d === t && d !== date && "ring-1 ring-primary/50 text-ink")}>
              <span className="font-medium">{L[i]}</span><span className="text-[15px] font-semibold num">{Number(d.slice(8))}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WaterSheet() {
  const { sheet, open, date } = useUI(); const st = useStore();
  const total = waterOn(st, date); const target = targetsFor(st, date).water;
  const list = st.water.filter((w) => w.date === date).sort((a, b) => b.time.localeCompare(a.time));
  const [custom, setCustom] = React.useState("");
  const add = (ml: number) => { st.addWater(date, ml); if (target && total < target && total + ml >= target) toast("Meta de agua cumplida."); else toast(`+${fmt(ml)} ml de agua`, "info"); };
  return (
    <Sheet open={sheet === "water"} onOpenChange={(o) => open(o ? "water" : null)} title="Agua" description={capitalize(dayLabel(date))}>
      <div className="flex items-end justify-between">
        <p className="text-[40px] font-semibold leading-none tracking-tight num text-water">{fmt(total / 1000, 2)}<span className="ml-1 text-[16px] text-muted">L</span></p>
        <p className="text-[13px] text-muted">{target ? `Meta ${fmt(target / 1000, 1)} L` : "Sin meta definida"}</p>
      </div>
      <Bar value={total} max={target} color="rgb(var(--water))" className="mt-3" height={8} />
      <div className="mt-4 grid grid-cols-3 gap-2">
        {[250, 500, 600, 750, 1000].map((ml) => <Button key={ml} onClick={() => add(ml)} className="h-14 flex-col gap-0"><Droplet size={16} className="text-water" /><span className="text-[13px]">{ml >= 1000 ? "1 L" : ml + " ml"}</span></Button>)}
        <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); const v = Math.round(parseDecimal(custom) ?? NaN); if (v > 0 && v < 5000) { add(v); setCustom(""); } else toast("Escribe los mililitros (1 a 4999).", "warn"); }}>
          <Input inputMode="numeric" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="ml" className="h-14 text-center" aria-label="Mililitros" />
        </form>
      </div>
      {list.length > 0 && <div className="mt-5"><p className="label mb-2">Registros del día</p>
        {list.map((w) => <div key={w.id} className="flex items-center justify-between border-b border-line/60 py-2 text-[14px]"><span className="num">{w.time} · {fmt(w.ml)} ml</span><Button variant="ghost" size="icon" onClick={() => st.deleteWater(w.id)} aria-label="Eliminar"><Trash2 size={15} /></Button></div>)}</div>}
    </Sheet>
  );
}

export function WeightSheet() {
  const { sheet, open, date } = useUI(); const st = useStore();
  const u = useUnits().weight; const [lo, hi] = u === "kg" ? [30, 300] : [66, 661];
  const last = latestWeight(st); const [kg, setKg] = React.useState(""); const [d, setD] = React.useState(date); const [err, setErr] = React.useState("");
  React.useEffect(() => { if (sheet === "weight") { setKg(last ? String(weightIn(last.kg, u)) : ""); setD(todayISO()); setErr(""); } }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => { const v = parseDecimal(kg) ?? NaN; if (!(v >= lo && v <= hi)) { setErr(`Escribe un peso entre ${lo} y ${hi} ${u}.`); return; } st.addWeight(d, Math.round(weightToKg(v, u) * 100) / 100); toast(`Peso registrado: ${fmt(v, 1)} ${u}`); open(null); };
  const recent = [...st.weights].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  return (
    <Sheet open={sheet === "weight"} onOpenChange={(o) => open(o ? "weight" : null)} title="Peso corporal" description="Mejor en ayunas y a la misma hora."
      footer={<Button variant="primary" size="lg" className="w-full" onClick={save}>Guardar peso</Button>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Peso (${u})`} error={err}><Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} className="text-[20px] font-semibold" autoFocus /></Field>
        <Field label="Fecha"><Input type="date" value={d} max={todayISO()} onChange={(e) => setD(e.target.value)} /></Field>
      </div>
      {recent.length > 0 && <div className="mt-5"><p className="label mb-2">Últimos registros</p>
        {recent.map((w) => <div key={w.id} className="flex items-center justify-between border-b border-line/60 py-2 text-[14px]"><span>{capitalize(dayLabel(w.date, "short"))}</span><span className="flex items-center gap-2 num">{fmtWeight(w.kg, u)}<Button variant="ghost" size="icon" onClick={() => st.deleteWeight(w.id)} aria-label="Eliminar"><Trash2 size={15} /></Button></span></div>)}</div>}
    </Sheet>
  );
}

export function SuppCheckList({ date, compact }: { date: string; compact?: boolean }) {
  const st = useStore(); const rows = suppSchedule(st, date);
  if (!rows.length) return <p className={cn("text-[13.5px] text-muted", compact ? "py-2" : "py-6 text-center")}>No hay suplementos programados para este día.</p>;
  return (
    <div className="divide-y divide-line/60">
      {rows.map((r) => {
        const done = r.taken >= r.dose;
        return (
          <div key={r.supp.id + r.slot} className="flex items-center gap-3 py-2.5">
            <button onClick={() => { if (done) r.logIds.forEach((id) => st.deleteSuppLog(id)); else { st.logSupplement(r.supp.id, date, r.dose - r.taken, r.slot); toast(`${r.supp.name}: tomado`); } }}
              aria-pressed={done} aria-label={done ? `Desmarcar ${r.supp.name}` : `Marcar ${r.supp.name} como tomado`}
              className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 transition", done ? "border-primary bg-primary text-on-primary" : "border-line text-transparent hover:border-primary/60")}>
              <Check size={17} strokeWidth={3} className={done ? "pop" : ""} />
            </button>
            <div className="min-w-0 flex-1">
              <p className={cn("truncate text-[14.5px] font-medium", done && "text-muted line-through decoration-line")}>{r.supp.name}</p>
              <p className="text-[12.5px] text-muted">{r.slot} · {fmt(r.dose)} × {r.supp.servingLabel}{r.supp.brand ? ` · ${r.supp.brand}` : ""}</p>
            </div>
            {!done && r.slot < new Date().toTimeString().slice(0, 5) && date === todayISO() && <span className="text-[12px] font-medium text-warn">Pendiente</span>}
          </div>
        );
      })}
    </div>
  );
}

export function SuppSheet() {
  const { sheet, open, date } = useUI();
  return (
    <Sheet open={sheet === "supps"} onOpenChange={(o) => open(o ? "supps" : null)} title="Suplementos" description={capitalize(dayLabel(date))}>
      <SuppCheckList date={date} />
      <Button variant="ghost" className="mt-3 w-full" onClick={() => { open(null); location.hash = "suplementos"; }}>Administrar suplementos</Button>
    </Sheet>
  );
}
