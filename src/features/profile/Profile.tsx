import * as React from "react";
import { BellRing, Database, Download, FlaskConical, Moon, ShieldCheck, Sun, Target, Trash2, Upload, Monitor, CalendarDays } from "lucide-react";
import { useStore } from "@/store/store";
import type { DayType, Targets } from "@/store/types";
import { MEAL_LABEL } from "@/store/types";
import { DEFAULT_MICRO_REFS, MICRO_KEYS, NUTRIENT, type NutrientKey } from "@/data/nutrients";
import { entryNutrients } from "@/store/calc";
import { buildICS } from "@/lib/ics";
import { cn, dayLabel, download, fmt, todayISO, toCSV } from "@/lib/utils";
import { BackupError, parseBackup } from "@/store/schema";
import { exportBackup, undoImport } from "@/lib/backup";
import { RescueCopies, StorageStatus } from "@/features/shared/Recovery";
import { Button, Card, CardHeader, Field, Input, NumberInput, Segmented, Sheet, Switch, toast } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { MascotArt } from "@/mascots/Mascot";
import { DietCard, ProfileEditSheet, ProfileHero, TargetsSourceBar, UnitsCard, WeightCard } from "./ProfileCards";

const TARGET_FIELDS: { k: keyof Targets; label: string; unit: string }[] = [
  { k: "kcal", label: "Calorías", unit: "kcal" }, { k: "protein", label: "Proteína", unit: "g" }, { k: "fat", label: "Grasa", unit: "g" },
  { k: "carbs", label: "Carbohidratos", unit: "g" }, { k: "fiber", label: "Fibra", unit: "g" }, { k: "water", label: "Agua", unit: "ml" }, { k: "sodium", label: "Sodio máximo", unit: "mg" },
];

export function Profile() {
  const st = useStore(); const s = st.settings; const [edit, setEdit] = React.useState(false);
  return (
    <div>
      <PageTitle title="Perfil" subtitle="Tus datos, objetivos, preferencias y la app." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ProfileHero onEdit={() => setEdit(true)} />
        <ProfileEditSheet open={edit} onOpenChange={setEdit} />
        <Card className="lg:col-span-2">
          <CardHeader title={<span className="flex items-center gap-2"><Target size={17} className="text-primary-ink" />Objetivos diarios</span>} subtitle="Puedes estimarlos con tu perfil, capturar los de tu nutriólogo o ajustarlos a mano. Los cambios valen desde hoy." />
          <TargetsSourceBar />
          <TargetsEditor />
        </Card>

        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><CalendarDays size={17} className="text-primary-ink" />Semana tipo</span>} subtitle="Qué días suelen ser de entrenamiento. Puedes cambiar un día específico desde el Resumen." />
          <div className="flex flex-wrap gap-2 px-4 pb-4 pt-3 md:px-5">
            {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((d, i) => {
              const on = s.weekPattern[i] === "entreno";
              return <button key={i} aria-pressed={on} onClick={() => st.updateSettings({ weekPattern: s.weekPattern.map((x, j) => (j === i ? (on ? "descanso" : "entreno") : x)) as DayType[] })}
                className={cn("h-11 min-w-[52px] rounded-xl border px-2 text-[13px] font-medium", on ? "border-primary bg-primary/10 text-primary-ink" : "border-line text-muted")}>{d}</button>;
            })}
          </div>
        </Card>

        <WeightCard />
        <DietCard />
        <UnitsCard />

        <Card>
          <CardHeader title="Apariencia" />
          <div className="px-4 pb-4 pt-3 md:px-5">
            <p className="label mb-2">Tema</p>
            <Segmented value={s.theme} onChange={(v) => st.updateSettings({ theme: v })} options={[{ value: "dark", label: <span className="flex items-center gap-1.5"><Moon size={14} />Oscuro</span> }, { value: "light", label: <span className="flex items-center gap-1.5"><Sun size={14} />Claro</span> }, { value: "system", label: <span className="flex items-center gap-1.5"><Monitor size={14} />Sistema</span> }]} />
            <p className="mt-2 text-[12.5px] text-muted">Claro «Electric Blue» u oscuro «Solar Energy». «Sistema» cambia solo según tu teléfono.</p>
            <p className="label mb-2 mt-5">Animaciones</p>
            <Segmented value={s.motion ?? "sistema"} onChange={(v) => st.updateSettings({ motion: v })} options={[{ value: "sistema", label: "Como mi teléfono" }, { value: "reducido", label: "Reducidas" }]} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Bro & Bun" subtitle="Te acompañan con frases cortas. No juzgan lo que comes y puedes apagarlos." />
          <div className="px-4 pb-4 pt-3 md:px-5">
            <div className="mb-3 flex items-end gap-2">{s.mascots !== "ninguno" && s.mascots !== "bun" && <MascotArt who="bro" state="bienvenida" size={72} />}{s.mascots !== "ninguno" && s.mascots !== "bro" && <MascotArt who="bun" state="bienvenida" size={72} />}{s.mascots === "ninguno" && <p className="text-[13px] text-muted">Apagados. No aparecerán en ninguna pantalla.</p>}</div>
            <Segmented value={s.mascots ?? "ambos"} onChange={(v) => st.updateSettings({ mascots: v })} options={[{ value: "ambos", label: "Ambos" }, { value: "bro", label: "Bro" }, { value: "bun", label: "Bun" }, { value: "ninguno", label: "Ninguno" }]} />
          </div>
        </Card>

        <MicroRefs />
        <Reminders />
        <DataCard />

        <Card className="lg:col-span-2">
          <CardHeader title={<span className="flex items-center gap-2"><ShieldCheck size={17} className="text-primary-ink" />Privacidad y fuentes</span>} />
          <div className="space-y-2 px-4 pb-5 pt-2 text-[13px] leading-relaxed text-muted md:px-5">
            <p>Tus registros se guardan solo en este dispositivo (IndexedDB del navegador). No hay cuentas, servidores ni analítica. Si borras los datos del navegador o cambias de teléfono, recupéralos con un respaldo.</p>
            <p>Los valores de la base de alimentos son aproximados por 100 g, redondeados a partir de tablas de composición de referencia (USDA FoodData Central y el Sistema Mexicano de Alimentos Equivalentes). Los platillos se calculan con su receta típica y se marcan como «estimado». Los productos de marca vienen de Open Food Facts o de lo que tú captures de la etiqueta.</p>
            <p>Las referencias de vitaminas y minerales son las Ingestas Dietéticas de Referencia (NASEM) para un hombre adulto de 19 a 30 años; cámbialas si tu médico o nutriólogo te indica otras. Esta app no da recomendaciones médicas ni dosis.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}

function TargetsEditor() {
  const st = useStore(); const t = st.settings.targets;
  const set = (type: DayType, k: keyof Targets, v: number | undefined) => {
    const cur = useStore.getState().settings.targets; // estado más reciente (varios campos pueden cambiar seguidos)
    const src = useStore.getState().settings.profile.targetsSource;
    // editar a mano: si eran estimados pasan a «personalizados»; si eran del nutriólogo, lo siguen siendo
    st.setTargets({ ...cur, [type]: { ...cur[type], [k]: v } }, src === "nutriologo" ? "nutriologo" : "personalizado");
  };
  return (
    <div className="grid gap-4 px-4 pb-4 pt-3 md:grid-cols-2 md:px-5">
      {(["entreno", "descanso"] as DayType[]).map((type) => {
        const x = t[type]; const macroK = (x.protein ?? 0) * 4 + (x.carbs ?? 0) * 4 + (x.fat ?? 0) * 9;
        return (
          <div key={type} className="rounded-2xl border border-line p-4">
            <div className="mb-3 flex items-center justify-between"><p className="font-semibold">{type === "entreno" ? "Día de entrenamiento" : "Día de descanso"}</p>
              {type === "descanso" && <Button size="sm" variant="ghost" onClick={() => st.setTargets({ ...t, descanso: { ...t.entreno } }, st.settings.profile.targetsSource === "nutriologo" ? "nutriologo" : st.settings.profile.targetsSource ?? "personalizado")}>Copiar de entreno</Button>}</div>
            <div className="grid grid-cols-2 gap-3">
              {TARGET_FIELDS.map((f) => <Field key={f.k} label={`${f.label} (${f.unit})`}><NumberInput value={x[f.k]} min={0} max={f.k === "water" || f.k === "sodium" ? 20000 : 10000} onValue={(v) => set(type, f.k, v)} placeholder="—" aria-label={`${f.label} (${f.unit}) · ${type === "entreno" ? "entreno" : "descanso"}`} /></Field>)}
            </div>
            {x.kcal && macroK > 0 && <p className={cn("mt-3 text-[12px]", Math.abs(macroK - x.kcal) > x.kcal * 0.08 ? "text-warn" : "text-faint")}>Tus macros suman {fmt(macroK)} kcal (proteína y carbohidratos a 4 kcal/g, grasa a 9 kcal/g){Math.abs(macroK - x.kcal) > x.kcal * 0.08 ? "; no coinciden con las calorías objetivo." : "."}</p>}
          </div>
        );
      })}
    </div>
  );
}

function MicroRefs() {
  const st = useStore(); const refs = st.settings.microRefs;
  const keys: NutrientKey[] = [...MICRO_KEYS, "sodium", "fiber"];
  return (
    <Card>
      <CardHeader title="Referencias de vitaminas y minerales" subtitle="Se usan en el detalle del día y en Análisis." action={<Button size="sm" variant="ghost" onClick={() => st.updateSettings({ microRefs: { ...DEFAULT_MICRO_REFS } })}>Restaurar</Button>} />
      <div className="grid grid-cols-2 gap-3 px-4 pb-4 pt-3 md:grid-cols-3 md:px-5">
        {keys.map((k) => <Field key={k} label={`${NUTRIENT[k].label} (${NUTRIENT[k].unit})`}><NumberInput value={refs[k]} min={0.001} max={100000} onValue={(v) => { const cur = useStore.getState().settings.microRefs; st.updateSettings({ microRefs: { ...cur, [k]: v } }); }} errorText="Escribe un número mayor a 0." /></Field>)}
      </div>
    </Card>
  );
}

function Reminders() {
  const st = useStore(); const r = st.settings.reminders; const up = (p: Partial<typeof r>) => st.updateSettings({ reminders: { ...r, ...p } });
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><BellRing size={17} className="text-primary-ink" />Recordatorios</span>} subtitle="Se agregan al calendario de tu teléfono y te avisan aunque la app esté cerrada." />
      <div className="space-y-1 px-4 pb-4 pt-2 md:px-5">
        {([["supplements", "Suplementos, a la hora de cada toma"], ["water", "Agua, cada 2 horas de 9:00 a 21:00"], ["meals", "Horas de comida"], ["backup", "Respaldo semanal (domingo 10:00)"]] as const).map(([k, l]) => (
          <label key={k} className="flex min-h-[48px] items-center justify-between gap-3 border-b border-line/60"><span className="text-[14px]">{l}</span><Switch checked={r[k]} onCheckedChange={(v) => up({ [k]: v })} label={l} /></label>
        ))}
        {r.meals && <div className="grid grid-cols-3 gap-2 pt-3">{["desayuno", "comida", "cena"].map((m, i) => <Field key={m} label={MEAL_LABEL[m as "desayuno"]}><Input type="time" value={r.mealTimes[i] ?? ""} onChange={(e) => up({ mealTimes: r.mealTimes.map((x, j) => (j === i ? e.target.value : x)) })} /></Field>)}</div>}
        <Button variant="primary" className="mt-4 w-full" onClick={() => { const { text, count } = buildICS(st); if (!count) { toast("Activa al menos un recordatorio.", "warn"); return; } download("bitacora-recordatorios.ics", text, "text/calendar"); toast(`Archivo con ${count} recordatorios: ábrelo con tu app de Calendario.`, "info"); }}>
          <Download size={16} />Agregar a mi calendario
        </Button>
        <p className="pt-2 text-[12px] text-faint">Si cambias horarios, descarga el archivo de nuevo; tu calendario actualiza los mismos eventos.</p>
      </div>
    </Card>
  );
}

function DataCard() {
  const st = useStore(); const fileRef = React.useRef<HTMLInputElement>(null); const [reset, setReset] = React.useState(false); const [confirm, setConfirm] = React.useState("");
  const [importErr, setImportErr] = React.useState<{ msg: string; details: string[] } | null>(null);
  const demo = st.entries.some((e) => e.demo) || st.supplements.some((s) => s.demo);
  const exportCSV = (kind: "diario" | "suplementos" | "peso" | "agua") => {
    let rows: (string | number | null | undefined)[][] = [];
    if (kind === "diario") rows = [["fecha", "hora", "comida", "alimento", "marca", "cantidad", "porcion", "gramos_ml", "kcal", "proteina_g", "grasa_g", "carbohidratos_g", "fibra_g", "azucares_g", "sodio_mg", "planificado", "calidad"],
      ...[...st.entries].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map((e) => { const n = entryNutrients(e); const r = (v?: number) => (v === undefined ? "" : Math.round(v * 10) / 10);
        return [e.date, e.time, MEAL_LABEL[e.meal], e.food.name, e.food.brand ?? "", e.qty, e.servingLabel, Math.round(e.grams), r(n.kcal), r(n.protein), r(n.fat), r(n.carbs), r(n.fiber), r(n.sugar), r(n.sodium), e.planned ? "sí" : "no", e.food.quality]; })];
    if (kind === "suplementos") rows = [["fecha", "hora", "suplemento", "marca", "porciones", "horario"], ...st.suppLogs.map((l) => { const s = st.supplements.find((x) => x.id === l.suppId); return [l.date, l.time, s?.name ?? "", s?.brand ?? "", l.servings, l.slot ?? ""]; })];
    if (kind === "peso") rows = [["fecha", "peso_kg"], ...[...st.weights].sort((a, b) => a.date.localeCompare(b.date)).map((w) => [w.date, w.kg])];
    if (kind === "agua") rows = [["fecha", "hora", "ml"], ...st.water.map((w) => [w.date, w.time, w.ml])];
    download(`bitacora-${kind}-${todayISO()}.csv`, toCSV(rows), "text/csv;charset=utf-8"); toast("CSV descargado.");
  };
  const exportJSON = () => exportBackup();
  const importJSON = async (f: File) => {
    let parsed;
    try { parsed = parseBackup(await f.text()); }
    catch (e) { setImportErr(e instanceof BackupError ? { msg: e.message, details: e.details } : { msg: "No se pudo leer el archivo.", details: [] }); return; }
    try {
      const { added } = await st.importData(parsed.data);
      toast(`Respaldo cargado: ${added} registros nuevos.`, "ok", { label: "Deshacer", run: () => void undoImport() });
    } catch (e) { setImportErr({ msg: "No se importó nada: " + (e as Error).message, details: [] }); }
  };
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><Database size={17} className="text-primary-ink" />Tus datos</span>} subtitle="Exporta en CSV para Excel, o haz un respaldo completo." />
      <div className="px-4 pb-4 pt-3 md:px-5">
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => exportCSV("diario")}><Download size={15} />Diario CSV</Button>
          <Button onClick={() => exportCSV("suplementos")}><Download size={15} />Suplementos CSV</Button>
          <Button onClick={() => exportCSV("peso")}><Download size={15} />Peso CSV</Button>
          <Button onClick={() => exportCSV("agua")}><Download size={15} />Agua CSV</Button>
          <Button onClick={exportJSON}><Download size={15} />Respaldo completo</Button>
          <Button onClick={() => fileRef.current?.click()}><Upload size={15} />Cargar respaldo</Button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importJSON(f); e.target.value = ""; }} />
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-line p-3">
          <div className="flex items-center gap-3"><FlaskConical size={18} className="text-warn" /><div><p className="text-[14px] font-medium">Datos de demostración</p><p className="text-[12px] text-muted">{demo ? "Cargados y marcados como demo." : "12 semanas de ejemplo para probar."}</p></div></div>
          {demo ? <Button variant="danger" size="sm" onClick={() => { st.clearDemo(); toast("Datos de demostración eliminados."); }}>Eliminar</Button> : <Button size="sm" onClick={() => { st.loadDemo(); toast("Datos de demostración cargados.", "info"); }}>Cargar</Button>}
        </div>
        <p className="mt-3 text-[12px] text-muted">{st.settings.lastBackupAt ? `Último respaldo: ${dayLabel(st.settings.lastBackupAt.slice(0, 10))}.` : "Aún no descargas ningún respaldo."} El respaldo se valida antes de importarlo: si tiene un error, no se carga nada.</p>
        <StorageStatus />
        <RescueCopies />
        <Button variant="ghost" className="mt-3 w-full text-danger" onClick={() => { setConfirm(""); setReset(true); }}><Trash2 size={15} />Borrar todos mis datos</Button>
        <Sheet open={!!importErr} onOpenChange={(o) => !o && setImportErr(null)} title="No se cargó el respaldo" description="Tus datos actuales no cambiaron.">
          <p className="text-[14px]">{importErr?.msg}</p>
          {!!importErr?.details.length && <ul className="mt-3 max-h-60 space-y-1 overflow-y-auto rounded-xl border border-line p-3 text-[12.5px] text-muted">{importErr.details.map((d, i) => <li key={i} className="break-words">{d}</li>)}</ul>}
        </Sheet>
      </div>
      <Sheet open={reset} onOpenChange={setReset} title="Borrar todos los datos" description="Se eliminan comidas, suplementos, peso, agua, plantillas y objetivos de este dispositivo. No se puede deshacer."
        footer={<Button variant="danger" className="w-full" disabled={confirm.trim().toUpperCase() !== "BORRAR"} onClick={() => { st.resetAll(); setReset(false); toast("Datos borrados."); }}>Borrar definitivamente</Button>}>
        <p className="mb-3 text-[13.5px] text-muted">Te recomendamos descargar un respaldo antes. Para confirmar, escribe <b className="text-ink">BORRAR</b>.</p>
        <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Escribe BORRAR para confirmar" />
      </Sheet>
    </Card>
  );
}
