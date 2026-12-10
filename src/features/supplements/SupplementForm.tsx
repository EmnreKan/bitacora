import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { NUTRIENT, type NutrientKey } from "@/data/nutrients";
import { useStore } from "@/store/store";
import type { IngredientUnit, SuppIngredient, Supplement } from "@/store/types";
import { cn, parseDecimal, todayISO, uid } from "@/lib/utils";
import { Button, Field, Input, NumberInput, Select, Sheet, Switch, toast } from "@/components/ui";

type Tpl = { label: string; s: Partial<Supplement> };
const TEMPLATES: Tpl[] = [
  { label: "Omega-3", s: { name: "Omega-3", form: "cápsula", servingLabel: "1 cápsula", totalPerServing: { amount: 1000, unit: "mg", label: "Aceite de pescado" }, ingredients: [{ key: "epa", name: "EPA", amount: 180, unit: "mg" }, { key: "dha", name: "DHA", amount: 120, unit: "mg" }, { key: "dpa", name: "DPA", amount: 0, unit: "mg" }] } },
  { label: "Creatina", s: { name: "Creatina monohidratada", form: "polvo", servingLabel: "1 porción (5 g)", ingredients: [{ key: "custom", name: "Creatina", amount: 5, unit: "g" }] } },
  { label: "Proteína whey", s: { name: "Proteína whey", form: "polvo", servingLabel: "1 scoop (30 g)", ingredients: [{ key: "kcal", name: "Calorías", amount: 120, unit: "kcal" }, { key: "protein", name: "Proteína", amount: 24, unit: "g" }, { key: "carbs", name: "Carbohidratos", amount: 3, unit: "g" }, { key: "fat", name: "Grasa", amount: 1.5, unit: "g" }] } },
  { label: "Magnesio", s: { name: "Magnesio", form: "cápsula", servingLabel: "1 cápsula", ingredients: [{ key: "magnesium", name: "Magnesio", amount: 200, unit: "mg" }] } },
  { label: "Vitamina D", s: { name: "Vitamina D3", form: "cápsula", servingLabel: "1 cápsula", ingredients: [{ key: "vitD", name: "Vitamina D3", amount: 1000, unit: "UI" }] } },
  { label: "Multivitamínico", s: { name: "Multivitamínico", form: "tableta", servingLabel: "1 tableta", ingredients: [{ key: "vitC", name: "Vitamina C", amount: 60, unit: "mg" }, { key: "vitD", name: "Vitamina D", amount: 10, unit: "µg" }, { key: "vitB12", name: "Vitamina B12", amount: 6, unit: "µg" }, { key: "magnesium", name: "Magnesio", amount: 50, unit: "mg" }] } },
];
const KEYS: (NutrientKey | "custom")[] = ["epa", "dha", "dpa", "vitD", "vitC", "vitB12", "magnesium", "calcium", "iron", "potassium", "protein", "carbs", "fat", "kcal", "custom"];
const UNITS: IngredientUnit[] = ["mg", "g", "µg", "UI", "kcal"];
const DAYS = ["D", "L", "M", "M", "J", "V", "S"];

const blank = (): Supplement => ({ id: uid(), brand: "", name: "", form: "cápsula", servingLabel: "1 cápsula", ingredients: [], dosePerIntake: 1, times: ["08:00"], days: [0, 1, 2, 3, 4, 5, 6], startDate: todayISO(), inventory: 0, reorderDays: 7, active: true, createdAt: Date.now() });

export function SupplementForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Supplement }) {
  const st = useStore();
  const [s, setS] = React.useState<Supplement>(blank()); const [tried, setTried] = React.useState(false); const [buy, setBuy] = React.useState(true);
  const [txt, setTxt] = React.useState({ price: "", per: "", inv: "", dose: "1", total: "", reorder: "7" });
  React.useEffect(() => {
    if (!open) return; const b = initial ?? blank(); setS(b); setTried(false); setBuy(!initial);
    setTxt({ price: b.price ? String(b.price) : "", per: b.servingsPerContainer ? String(b.servingsPerContainer) : "", inv: initial ? String(b.inventory) : "", dose: String(b.dosePerIntake), total: b.totalPerServing ? String(b.totalPerServing.amount) : "", reorder: String(b.reorderDays) });
  }, [open, initial]);
  const up = (p: Partial<Supplement>) => setS((x) => ({ ...x, ...p }));
  const num = (v: string) => { if (v.trim() === "") return undefined; const n = parseDecimal(v); return n !== null && n >= 0 ? n : NaN; };

  const errors: Record<string, string> = {};
  if (!s.name.trim()) errors.name = "Escribe el nombre comercial.";
  const dose = num(txt.dose); if (!dose || isNaN(dose)) errors.dose = "La dosis debe ser mayor a 0.";
  if (!s.times.length) errors.times = "Agrega al menos un horario.";
  if (!s.days.length) errors.days = "Elige al menos un día.";
  if ([num(txt.price), num(txt.per), num(txt.inv), num(txt.reorder)].some((x) => Number.isNaN(x))) errors.inv = "Revisa los números de inventario y precio.";
  if (s.ingredients.some((i) => !(i.amount >= 0) || (i.key === "custom" && !i.name.trim()))) errors.ing = "Completa cada ingrediente activo.";
  if (s.expiryDate && s.expiryDate < s.startDate) errors.exp = "La caducidad es anterior al inicio.";

  const save = () => {
    setTried(true); if (Object.keys(errors).length) return;
    const per = num(txt.per); const price = num(txt.price); const inv = num(txt.inv);
    const total = num(txt.total);
    const final: Supplement = { ...s, name: s.name.trim(), brand: s.brand.trim(), dosePerIntake: dose!, price, servingsPerContainer: per,
      inventory: inv ?? per ?? 0, reorderDays: num(txt.reorder) ?? 7, totalPerServing: s.totalPerServing && total !== undefined ? { ...s.totalPerServing, amount: total } : undefined, times: [...new Set(s.times)].sort() };
    st.upsertSupplement(final);
    if (!initial && buy && price && per) st.addPurchase({ suppId: final.id, date: final.startDate, price, servings: per }, false);
    toast(initial ? "Suplemento actualizado." : "Suplemento agregado."); onClose();
  };
  const ingRow = (i: SuppIngredient, k: number) => (
    <div key={k} className="grid grid-cols-[1fr_88px_80px_40px] items-end gap-2">
      <Field label={k === 0 ? "Ingrediente" : ""}>
        {i.key === "custom"
          ? <div className="flex gap-1"><Select className="w-24 shrink-0 px-2" value={i.key} onChange={(e) => setIng(k, { key: e.target.value as NutrientKey })}>{KEYS.map((x) => <option key={x} value={x}>{x === "custom" ? "Otro" : NUTRIENT[x].label}</option>)}</Select><Input value={i.name} onChange={(e) => setIng(k, { name: e.target.value })} placeholder="Nombre" /></div>
          : <Select value={i.key} onChange={(e) => { const key = e.target.value as NutrientKey | "custom"; setIng(k, { key, name: key === "custom" ? "" : NUTRIENT[key].label, unit: key === "custom" ? i.unit : key === "vitD" ? "UI" : (NUTRIENT[key].unit as IngredientUnit) }); }}>{KEYS.map((x) => <option key={x} value={x}>{x === "custom" ? "Otro (escribir)" : NUTRIENT[x].label}</option>)}</Select>}
      </Field>
      <Field label={k === 0 ? "Cantidad" : ""}><NumberInput value={i.amount} min={0} allowEmpty={false} onValue={(v) => setIng(k, { amount: v ?? 0 })} aria-label={`Cantidad de ${i.name || "ingrediente"}`} /></Field>
      <Field label={k === 0 ? "Unidad" : ""}><Select value={i.unit} onChange={(e) => setIng(k, { unit: e.target.value as IngredientUnit })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</Select></Field>
      <Button variant="ghost" size="icon" onClick={() => up({ ingredients: s.ingredients.filter((_, j) => j !== k) })} aria-label="Quitar ingrediente"><Trash2 size={15} /></Button>
    </div>
  );
  function setIng(k: number, p: Partial<SuppIngredient>) { up({ ingredients: s.ingredients.map((x, j) => (j === k ? { ...x, ...p } : x)) }); }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title={initial ? "Editar suplemento" : "Nuevo suplemento"} description="Copia los datos de la etiqueta. La dosis la decides tú con tu médico o nutriólogo." wide
      footer={<Button variant="primary" size="lg" className="w-full" onClick={save}>{initial ? "Guardar cambios" : "Agregar suplemento"}</Button>}>
      {!initial && <div className="scroll-x mb-4">{TEMPLATES.map((t) => <button key={t.label} onClick={() => { setS((x) => ({ ...x, ...t.s })); setTxt((v) => ({ ...v, total: t.s.totalPerServing ? String(t.s.totalPerServing.amount) : "" })); }} className="chip shrink-0 hover:text-ink">{t.label}</button>)}</div>}
      {!initial && <p className="-mt-2 mb-4 text-[12px] text-faint">Las plantillas traen valores de ejemplo: cámbialos por los de tu producto.</p>}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Field label="Nombre comercial" error={tried ? errors.name : undefined} className="col-span-2 md:col-span-1"><Input value={s.name} onChange={(e) => up({ name: e.target.value })} /></Field>
        <Field label="Marca"><Input value={s.brand} onChange={(e) => up({ brand: e.target.value })} /></Field>
        <Field label="Presentación"><Select value={s.form} onChange={(e) => up({ form: e.target.value as Supplement["form"] })}>{["cápsula", "tableta", "polvo", "líquido", "gomita"].map((f) => <option key={f}>{f}</option>)}</Select></Field>
        <Field label="Porción"><Input value={s.servingLabel} onChange={(e) => up({ servingLabel: e.target.value })} /></Field>
        {s.totalPerServing ? <Field label={`${s.totalPerServing.label} por porción (${s.totalPerServing.unit})`} hint="Cantidad total, no es lo mismo que EPA + DHA."><Input inputMode="decimal" value={txt.total} onChange={(e) => setTxt({ ...txt, total: e.target.value })} /></Field>
          : <div className="flex items-end"><Button variant="ghost" size="sm" onClick={() => up({ totalPerServing: { amount: 0, unit: "mg", label: "Contenido total" } })}><Plus size={15} />Contenido total</Button></div>}
      </section>

      <h4 className="mb-2 mt-6 text-[14px] font-semibold">Ingredientes activos por porción</h4>
      <div className="space-y-2">{s.ingredients.map(ingRow)}</div>
      {tried && errors.ing && <p className="mt-1 text-[12px] text-danger">{errors.ing}</p>}
      <Button variant="ghost" size="sm" className="mt-2" onClick={() => up({ ingredients: [...s.ingredients, { key: "custom", name: "", amount: 0, unit: "mg" }] })}><Plus size={15} />Agregar ingrediente</Button>
      <p className="mt-1 text-[12px] text-faint">Los ingredientes que también son nutrientes (EPA, DHA, vitamina D, magnesio, proteína…) se suman a tus totales del día junto con la comida.</p>

      <h4 className="mb-2 mt-6 text-[14px] font-semibold">Dosis y horario</h4>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Field label="Porciones por toma" error={tried ? errors.dose : undefined}><Input inputMode="decimal" value={txt.dose} onChange={(e) => setTxt({ ...txt, dose: e.target.value })} /></Field>
        <Field label="Inicio"><Input type="date" value={s.startDate} onChange={(e) => up({ startDate: e.target.value || todayISO() })} /></Field>
        <Field label="Caducidad" error={tried ? errors.exp : undefined}><Input type="date" value={s.expiryDate ?? ""} onChange={(e) => up({ expiryDate: e.target.value || undefined })} /></Field>
      </div>
      <p className="label mb-1.5 mt-3">Horarios</p>
      <div className="flex flex-wrap items-center gap-2">
        {s.times.map((t, k) => <div key={k} className="flex items-center gap-1"><Input type="time" value={t} onChange={(e) => up({ times: s.times.map((x, j) => (j === k ? e.target.value : x)) })} className="w-[120px]" />{s.times.length > 1 && <Button variant="ghost" size="icon" onClick={() => up({ times: s.times.filter((_, j) => j !== k) })} aria-label="Quitar horario"><Trash2 size={15} /></Button>}</div>)}
        <Button variant="ghost" size="sm" onClick={() => up({ times: [...s.times, "20:00"] })}><Plus size={15} />Horario</Button>
      </div>
      {tried && errors.times && <p className="mt-1 text-[12px] text-danger">{errors.times}</p>}
      <p className="label mb-1.5 mt-3">Frecuencia</p>
      <div className="grid max-w-[340px] grid-cols-7 gap-0.5">{DAYS.map((d, i) => <button key={i} onClick={() => up({ days: s.days.includes(i) ? s.days.filter((x) => x !== i) : [...s.days, i].sort() })} aria-pressed={s.days.includes(i)} className={cn("h-11 min-w-[44px] rounded-xl border text-[13px] font-semibold", s.days.includes(i) ? "border-primary bg-primary/15 text-primary-ink" : "border-line text-muted")}>{d}</button>)}</div>
      {tried && errors.days && <p className="mt-1 text-[12px] text-danger">{errors.days}</p>}

      <h4 className="mb-2 mt-6 text-[14px] font-semibold">Inventario y costo</h4>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Field label="Precio (MXN)"><Input inputMode="decimal" value={txt.price} onChange={(e) => setTxt({ ...txt, price: e.target.value })} placeholder="0.00" /></Field>
        <Field label="Porciones por envase"><Input inputMode="numeric" value={txt.per} onChange={(e) => setTxt({ ...txt, per: e.target.value })} /></Field>
        <Field label="Porciones restantes" hint={!initial ? "Vacío = envase nuevo" : undefined}><Input inputMode="numeric" value={txt.inv} onChange={(e) => setTxt({ ...txt, inv: e.target.value })} /></Field>
        <Field label="Avisar con (días)"><Input inputMode="numeric" value={txt.reorder} onChange={(e) => setTxt({ ...txt, reorder: e.target.value })} /></Field>
      </div>
      {tried && errors.inv && <p className="mt-1 text-[12px] text-danger">{errors.inv}</p>}
      {!initial && <label className="mt-3 flex items-center justify-between rounded-xl border border-line px-3 py-2.5"><span className="text-[14px]">Registrar como compra (para tu gasto mensual)</span><Switch checked={buy} onCheckedChange={setBuy} label="Registrar compra" /></label>}
      <Field label="Notas" className="mt-3"><Input value={s.notes ?? ""} onChange={(e) => up({ notes: e.target.value })} placeholder="Ej. tomar con comida" /></Field>
    </Sheet>
  );
}
