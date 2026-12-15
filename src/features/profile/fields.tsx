// Controles del perfil compartidos por el primer uso y la pantalla de perfil.
// Todos son controlados: reciben el valor y devuelven el nuevo. Pesos en kg y estaturas en cm internamente.
import * as React from "react";
import { Check, Info } from "lucide-react";
import type { ActivityLevel, DietPref, GoalKey, MetabolicSex, Targets } from "@/store/types";
import { ACTIVITY, GOALS, type EstimateResult } from "@/store/energy";
import { cmToFtIn, ftInToCm, weightIn, weightToKg, type HeightUnit, type WeightUnit } from "@/lib/units";
import { cn, fmt } from "@/lib/utils";
import { Field, Input, NumberInput, Segmented } from "@/components/ui";

/** Tarjeta elegible (radio o casilla) con texto y descripción. 56 px de alto mínimo. */
export function Choice({ on, onClick, title, hint, role = "radio", badge }: { on: boolean; onClick: () => void; title: string; hint?: string; role?: "radio" | "checkbox"; badge?: string }) {
  return (
    <button type="button" role={role} aria-checked={on} onClick={onClick}
      className={cn("flex min-h-[56px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition active:scale-[.99]",
        on ? "border-primary bg-primary-soft" : "border-line bg-surface hover:bg-raised")}>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[15px] font-semibold">{title}{badge && <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] font-medium text-muted">{badge}</span>}</span>
        {hint && <span className="mt-0.5 block text-[13px] text-muted">{hint}</span>}
      </span>
      <span className={cn("grid h-6 w-6 shrink-0 place-items-center border-2 transition", role === "radio" ? "rounded-full" : "rounded-lg", on ? "border-primary bg-primary text-on-primary" : "border-line")}>{on && <Check size={14} strokeWidth={3} />}</span>
    </button>
  );
}

export function AgeInput({ age, onAge }: { age?: number; onAge: (a?: number) => void }) {
  return (
    <Field label="Edad (años)" hint="Entre 13 y 100 años.">
      <NumberInput inputMode="numeric" value={age} min={13} max={100} onValue={(v) => onAge(v === undefined ? undefined : Math.round(v))} errorText="Escribe una edad entre 13 y 100." aria-label="Edad en años" />
    </Field>
  );
}

export function SexPicker({ sex, onSex }: { sex?: MetabolicSex; onSex: (s?: MetabolicSex) => void }) {
  return (
    <div role="radiogroup" aria-label="Sexo para las estimaciones" className="space-y-2">
      <Choice on={sex === "femenino"} onClick={() => onSex("femenino")} title="Femenino" />
      <Choice on={sex === "masculino"} onClick={() => onSex("masculino")} title="Masculino" />
      <Choice on={sex === undefined} onClick={() => onSex(undefined)} title="Prefiero no decirlo" hint="Usamos un promedio; la estimación es un poco menos precisa." />
      <p className="flex gap-2 pt-1 text-[12.5px] leading-snug text-muted"><Info size={15} className="mt-0.5 shrink-0" />Las ecuaciones de gasto energético se publicaron con datos de sexo biológico. Solo las usamos para estimar tu energía; no aparece en ninguna otra parte.</p>
    </div>
  );
}

export function HeightInput({ cm, unit, onCm, onUnit }: { cm?: number; unit: HeightUnit; onCm: (v?: number) => void; onUnit: (u: HeightUnit) => void }) {
  const fi = cm ? cmToFtIn(cm) : undefined;
  return (
    <div className="space-y-3">
      <Segmented size="sm" value={unit} onChange={onUnit} options={[{ value: "cm", label: "cm" }, { value: "ftin", label: "pies y pulgadas" }]} />
      {unit === "cm" ? (
        <Field label="Estatura (cm)"><NumberInput inputMode="decimal" value={cm} min={100} max={250} onValue={onCm} errorText="Escribe una estatura entre 100 y 250 cm." aria-label="Estatura en centímetros" /></Field>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pies"><NumberInput inputMode="numeric" value={fi?.ft} min={3} max={8} onValue={(ft) => onCm(ft === undefined ? undefined : ftInToCm(ft, fi?.inch ?? 0))} errorText="Entre 3 y 8." aria-label="Pies" /></Field>
          <Field label="Pulgadas"><NumberInput inputMode="numeric" value={fi?.inch} min={0} max={11} onValue={(inch) => onCm(ftInToCm(fi?.ft ?? 5, inch ?? 0))} errorText="Entre 0 y 11." aria-label="Pulgadas" /></Field>
        </div>
      )}
    </div>
  );
}

export function WeightInput({ kg, unit, onKg, onUnit, label = "Peso", min = 20, max = 400 }: { kg?: number; unit: WeightUnit; onKg: (v?: number) => void; onUnit?: (u: WeightUnit) => void; label?: string; min?: number; max?: number }) {
  const [lo, hi] = unit === "kg" ? [min, max] : [Math.round(weightIn(min, "lb")), Math.round(weightIn(max, "lb"))];
  return (
    <div className="space-y-3">
      {onUnit && <Segmented size="sm" value={unit} onChange={onUnit} options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} />}
      <Field label={`${label} (${unit})`}>
        <NumberInput key={unit} inputMode="decimal" value={kg === undefined ? undefined : weightIn(kg, unit)} min={lo} max={hi}
          onValue={(v) => onKg(v === undefined ? undefined : Math.round(weightToKg(v, unit) * 100) / 100)} errorText={`Escribe un valor entre ${lo} y ${hi} ${unit}.`} aria-label={`${label} en ${unit}`} />
      </Field>
    </div>
  );
}

export const GOAL_ORDER: GoalKey[] = ["perdida_grasa", "ganar_musculo", "recomposicion", "mantenimiento", "habitos", "rendimiento", "aumento_peso", "personalizado"];
export function GoalPicker({ goal, secondary, custom, onChange }: { goal?: GoalKey; secondary: GoalKey[]; custom?: string; onChange: (p: { goal?: GoalKey; secondaryGoals: GoalKey[]; customGoal?: string }) => void }) {
  return (
    <div className="space-y-5">
      <div role="radiogroup" aria-label="Objetivo principal" className="space-y-2">
        {GOAL_ORDER.map((k) => <Choice key={k} on={goal === k} title={GOALS[k].label} hint={GOALS[k].hint}
          onClick={() => onChange({ goal: k, secondaryGoals: secondary.filter((x) => x !== k), customGoal: custom })} />)}
      </div>
      {goal === "personalizado" && <Field label="Describe tu objetivo (opcional)"><Input value={custom ?? ""} maxLength={80} onChange={(e) => onChange({ goal, secondaryGoals: secondary, customGoal: e.target.value })} placeholder="Ej. preparar un medio maratón" /></Field>}
      {goal && (
        <div>
          <p className="label mb-2">Objetivos secundarios (opcional)</p>
          <div className="flex flex-wrap gap-2">
            {GOAL_ORDER.filter((k) => k !== goal && k !== "personalizado").map((k) => {
              const on = secondary.includes(k);
              return <button key={k} type="button" aria-pressed={on} onClick={() => onChange({ goal, customGoal: custom, secondaryGoals: on ? secondary.filter((x) => x !== k) : [...secondary, k] })}
                className={cn("chip min-h-[44px]", on && "bg-primary-soft font-semibold text-primary-ink")}>{on && <Check size={14} />}{GOALS[k].label}</button>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function ActivityPicker({ value, onChange }: { value?: ActivityLevel; onChange: (a: ActivityLevel) => void }) {
  return (
    <div role="radiogroup" aria-label="Nivel de actividad" className="space-y-2">
      {(Object.keys(ACTIVITY) as ActivityLevel[]).map((k) => <Choice key={k} on={value === k} onClick={() => onChange(k)} title={ACTIVITY[k].label} hint={ACTIVITY[k].hint} />)}
    </div>
  );
}

export function TrainingPicker({ value, onChange }: { value?: number; onChange: (d: number) => void }) {
  return (
    <div>
      <div role="radiogroup" aria-label="Días de entrenamiento por semana" className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {Array.from({ length: 8 }, (_, d) => (
          <button key={d} type="button" role="radio" aria-checked={value === d} onClick={() => onChange(d)}
            className={cn("display h-14 rounded-2xl border text-[22px] font-bold transition active:scale-95", value === d ? "border-primary bg-primary text-on-primary" : "border-line bg-surface")}>{d}</button>
        ))}
      </div>
      <p className="mt-3 text-[13px] text-muted">{value === undefined ? "Días por semana." : value === 0 ? "Sin entrenamiento por ahora. Está bien." : `${value} ${value === 1 ? "día" : "días"} por semana. Armamos tu semana tipo y la puedes ajustar en Perfil.`}</p>
    </div>
  );
}

export const DIET: Record<DietPref, string> = {
  vegetariano: "Vegetariano", vegano: "Vegano", pescetariano: "Pescetariano", sin_lactosa: "Sin lactosa", sin_gluten: "Sin gluten",
  sin_cerdo: "Sin cerdo", sin_mariscos: "Sin mariscos", sin_nueces: "Sin nueces", bajo_sodio: "Bajo en sodio",
};
export function DietPicker({ prefs, avoid, onChange }: { prefs: DietPref[]; avoid?: string; onChange: (d: { prefs: DietPref[]; avoid?: string }) => void }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Preferencias y restricciones">
        {(Object.keys(DIET) as DietPref[]).map((k) => {
          const on = prefs.includes(k);
          return <button key={k} type="button" aria-pressed={on} onClick={() => onChange({ avoid, prefs: on ? prefs.filter((x) => x !== k) : [...prefs, k] })}
            className={cn("chip min-h-[44px]", on && "bg-primary-soft font-semibold text-primary-ink")}>{on && <Check size={14} />}{DIET[k]}</button>;
        })}
      </div>
      <Field label="Alergias o alimentos que evitas (opcional)" hint="Solo para tus sugerencias futuras. No se comparte.">
        <Input value={avoid ?? ""} maxLength={120} onChange={(e) => onChange({ prefs, avoid: e.target.value || undefined })} placeholder="Ej. cacahuate, chile habanero" />
      </Field>
    </div>
  );
}

export const TARGET_ROWS: { k: keyof Targets; label: string; unit: string; max: number }[] = [
  { k: "kcal", label: "Calorías", unit: "kcal", max: 10000 }, { k: "protein", label: "Proteína", unit: "g", max: 600 },
  { k: "fat", label: "Grasa", unit: "g", max: 500 }, { k: "carbs", label: "Carbohidratos", unit: "g", max: 1500 },
  { k: "fiber", label: "Fibra", unit: "g", max: 150 }, { k: "water", label: "Agua", unit: "ml", max: 10000 },
];
/** Seis objetivos editables (iguales para entreno y descanso; en Perfil se pueden afinar por tipo de día). */
export function TargetsForm({ value, onChange }: { value: Targets; onChange: (t: Targets) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {TARGET_ROWS.map((r) => (
        <Field key={r.k} label={`${r.label} (${r.unit})`}>
          <NumberInput inputMode="decimal" value={value[r.k]} min={0} max={r.max} onValue={(v) => onChange({ ...value, [r.k]: v })} errorText={`Entre 0 y ${fmt(r.max)}.`} aria-label={`${r.label} en ${r.unit}`} />
        </Field>
      ))}
    </div>
  );
}

/** Explicación de la estimación: números redondeados, rango y método, con lenguaje claro. */
export function EstimateExplain({ e }: { e: Extract<EstimateResult, { ok: true }> }) {
  const m = e.method === "katch" ? "Katch-McArdle (con tu % de grasa)" : e.method === "mifflin" ? "Mifflin-St Jeor" : "Mifflin-St Jeor (promedio, sin sexo)";
  return (
    <details className="rounded-2xl bg-raised px-4 py-3 text-[13px] leading-relaxed text-muted">
      <summary className="min-h-[44px] cursor-pointer content-center font-semibold text-ink">¿Cómo lo calculamos?</summary>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        <li>Metabolismo basal ≈ {fmt(e.bmr)} kcal ({m}).</li>
        <li>Gasto diario ≈ {fmt(e.tdee)} kcal (basal × tu nivel de actividad).</li>
        <li>Calorías: según tu objetivo, entre {fmt(e.kcalRange[0])} y {fmt(e.kcalRange[1])} kcal; usamos {fmt(e.kcal)}.</li>
        <li>Proteína por kg según el objetivo, grasa ≈ 27 % de la energía, carbohidratos el resto, fibra 14 g por cada 1000 kcal y agua ≈ 35 ml por kg.</li>
        {e.notes.map((n) => <li key={n}>{n}</li>)}
      </ul>
      <p className="mt-2">Es una estimación para empezar, no una indicación médica. Las fórmulas tienen un margen de error de alrededor de ±10 %; ajusta según cómo te sientas y lo que te indique tu nutriólogo. No aplica en embarazo, lactancia ni con alguna enfermedad: en esos casos captura los objetivos de tu nutriólogo o médico.</p>
    </details>
  );
}
