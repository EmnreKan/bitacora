// Primer uso (Fase 2B): pantallas breves con progreso, «Atrás» y «Omitir». Cada paso se guarda al continuar,
// así que cerrar la app a la mitad no pierde lo capturado. Nada es obligatorio y todo se edita después en Perfil.
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft } from "lucide-react";
import { useStore } from "@/store/store";
import type { Targets } from "@/store/types";
import { latestWeight } from "@/store/calc";
import { estimate, inputFromProfile, toTargets, weekPatternFor, ageFromBirthYear } from "@/store/energy";
import { todayISO } from "@/lib/utils";
import { Button, Field, Input, Segmented, toast } from "@/components/ui";
import { MascotArt, useMascotWho } from "@/mascots/Mascot";
import { ONBOARD, type OnboardStep } from "@/mascots/onboarding";
import { LogoMark } from "@/design/LogoMark";
import { ActivityPicker, AgeInput, DietPicker, EstimateExplain, GoalPicker, HeightInput, SexPicker, TargetsForm, TrainingPicker, WeightInput } from "@/features/profile/fields";

const STEPS: OnboardStep[] = ["intro", "nombre", "edad", "sexo", "estatura", "peso", "objetivo", "meta", "actividad", "entreno", "comida", "resultado"];
const TITLES: Record<OnboardStep, string> = {
  intro: "Bienvenido a Bitácora", nombre: "¿Cómo te llamas?", edad: "¿Cuántos años tienes?", sexo: "Sexo para las estimaciones",
  estatura: "¿Cuánto mides?", peso: "¿Cuánto pesas hoy?", objetivo: "¿Qué quieres lograr?", meta: "¿Tienes un peso meta?",
  actividad: "¿Qué tan activo es tu día?", entreno: "¿Cuántos días entrenas?", comida: "Preferencias y restricciones", resultado: "Tu punto de partida",
};

export function Onboarding() {
  const st = useStore(); const s = st.settings; const p = s.profile;
  const [i, setI] = React.useState(0); const [dir, setDir] = React.useState(1);
  const step = STEPS[i];
  // borrador del paso actual (se guarda al continuar)
  const lw = latestWeight(st);
  const [name, setName] = React.useState(s.name);
  const [age, setAge] = React.useState<number | undefined>(ageFromBirthYear(p.birthYear));
  const [weightKg, setWeightKg] = React.useState<number | undefined>(lw?.kg);
  const [mode, setMode] = React.useState<"estimado" | "nutriologo">("estimado");
  const est = React.useMemo(() => estimate({ ...inputFromProfile(p, weightKg), age }), [p, weightKg, age]);
  const [targets, setTargets] = React.useState<Targets>({});
  React.useEffect(() => { if (step === "resultado") setTargets(mode === "estimado" && est.ok ? toTargets(est).entreno : {}); }, [step, mode, est]);
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { titleRef.current?.focus(); }, [i]);

  const commit = () => { // guarda lo del paso actual
    if (step === "nombre") st.updateSettings({ name: name.trim().slice(0, 30) });
    if (step === "edad") st.updateProfile({ birthYear: age ? new Date().getFullYear() - age : undefined });
    if (step === "peso" && weightKg !== undefined && weightKg !== lw?.kg) st.addWeight(todayISO(), weightKg);
  };
  const go = (d: number) => { if (d > 0) commit(); setDir(d); setI((x) => Math.max(0, Math.min(STEPS.length - 1, x + d))); };
  const finish = (how: "completo" | "despues") => {
    commit();
    st.updateSettings({ onboarded: true });
    st.updateProfile({ setupAt: new Date().toISOString() });
    if (how === "completo") {
      const t = { ...targets };
      const any = Object.values(t).some((v) => typeof v === "number" && v > 0);
      if (any) {
        const pair = { entreno: t, descanso: { ...t } };
        const same = est.ok && JSON.stringify(toTargets(est).entreno) === JSON.stringify(t);
        st.setTargets(pair, mode === "nutriologo" ? "nutriologo" : same ? "estimado" : "personalizado",
          est.ok && mode === "estimado" ? { at: new Date().toISOString(), method: est.method, bmr: est.bmr, tdee: est.tdee, targets: toTargets(est).entreno } : undefined);
      }
      toast(any ? "Perfil listo. Tus objetivos ya están en el Resumen." : "Perfil listo. Puedes definir objetivos cuando quieras en Perfil.");
    } else toast("Listo. Completa tu perfil cuando quieras desde Perfil.");
  };

  const skippable = step !== "intro" && step !== "resultado";
  const progress = i / (STEPS.length - 1);
  const who = useMascotWho("onboarding-" + (i % 2 ? "b" : "a"));
  const line = who ? ONBOARD[step].lines[who] : null;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="ob-title" className="fixed inset-0 z-50 flex flex-col overflow-y-auto overscroll-contain bg-bg">
      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
        {/* barra superior: atrás, progreso, omitir */}
        <div className="sticky top-0 z-10 -mx-5 flex h-14 items-center gap-2 bg-bg px-5">
          {i > 0 ? <Button variant="ghost" size="icon" aria-label="Paso anterior" onClick={() => go(-1)}><ChevronLeft size={22} /></Button> : <LogoMark size={32} />}
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Progreso" aria-valuemin={0} aria-valuemax={STEPS.length - 1} aria-valuenow={i}>
            <motion.div className="h-full rounded-full bg-primary" animate={{ width: `${progress * 100}%` }} transition={{ duration: 0.3 }} />
          </div>
          {skippable ? <Button variant="ghost" size="sm" onClick={() => go(1)}>Omitir</Button> : <span className="w-11" />}
        </div>

        {/* acompañante */}
        {who && line && (
          <div className="mt-4 flex items-end gap-3">
            <MascotArt key={step} who={who} state={ONBOARD[step].state} size={step === "intro" ? 96 : 68} />
            <p className="mb-2 min-w-0 rounded-2xl rounded-bl-md bg-surface px-3.5 py-2.5 text-[14px] leading-snug shadow-card"><b className="font-semibold">{who === "bro" ? "Bro" : "Bun"}:</b> {line}</p>
          </div>
        )}

        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.section key={step} custom={dir} initial={{ opacity: 0, x: dir * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -24 }} transition={{ duration: 0.2 }} className="mt-5 flex-1">
            <h1 id="ob-title" ref={titleRef} tabIndex={-1} className="display text-[28px] font-extrabold leading-tight outline-none">{TITLES[step]}</h1>
            <div className="mt-4">
              {step === "intro" && (
                <div className="space-y-3">
                  <p className="text-[15px] text-muted">Te hacemos unas preguntas para personalizar tus objetivos. Todo es opcional, se guarda solo en este teléfono y lo puedes cambiar después.</p>
                  <Button variant="primary" size="lg" className="mt-2 w-full" onClick={() => go(1)}>Empezar</Button>
                  <button onClick={() => { st.loadDemo(); st.updateProfile({ setupAt: new Date().toISOString() }); }} className="w-full rounded-3xl bg-raised p-4 text-left">
                    <p className="font-semibold">Explorar con datos de demostración</p><p className="mt-0.5 text-[13px] text-muted">12 semanas de ejemplo para ver gráficas y análisis. Se marcan como demo y los borras con un toque.</p>
                  </button>
                  <button onClick={() => finish("despues")} className="min-h-[44px] w-full rounded-2xl p-3 text-center text-[14px] font-medium text-muted">Empezar en blanco</button>
                </div>
              )}
              {step === "nombre" && <Field label="Nombre o apodo"><Input autoFocus value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="Ej. Alex" autoComplete="nickname" /></Field>}
              {step === "edad" && <AgeInput age={age} onAge={setAge} />}
              {step === "sexo" && <SexPicker sex={p.sex} onSex={(sex) => st.updateProfile({ sex })} />}
              {step === "estatura" && <HeightInput cm={p.heightCm} unit={p.units.height} onCm={(heightCm) => st.updateProfile({ heightCm })} onUnit={(height) => st.updateProfile({ units: { ...p.units, height } })} />}
              {step === "peso" && <div className="space-y-2"><WeightInput kg={weightKg} unit={p.units.weight} onKg={setWeightKg} onUnit={(weight) => st.updateProfile({ units: { ...p.units, weight } })} label="Peso actual" /><p className="text-[13px] text-muted">Se guarda como tu primer registro de peso de hoy.</p></div>}
              {step === "objetivo" && <GoalPicker goal={p.goal} secondary={p.secondaryGoals} custom={p.customGoal} onChange={(g) => st.updateProfile(g)} />}
              {step === "meta" && (
                <div className="space-y-3">
                  <WeightInput kg={s.goalWeight} unit={p.units.weight} onKg={(goalWeight) => st.updateSettings({ goalWeight })} label="Peso meta" min={30} max={300} />
                  <p className="text-[13px] text-muted">{p.goal === "recomposicion" ? "En recomposición la báscula puede quedarse igual mientras cambia tu composición. No hace falta un peso meta." : "Es opcional. Puedes dejarlo vacío y seguir."}</p>
                </div>
              )}
              {step === "actividad" && <ActivityPicker value={p.activity} onChange={(activity) => st.updateProfile({ activity })} />}
              {step === "entreno" && <TrainingPicker value={p.trainingDays} onChange={(trainingDays) => { st.updateProfile({ trainingDays }); st.updateSettings({ weekPattern: weekPatternFor(trainingDays) }); }} />}
              {step === "comida" && <DietPicker prefs={p.diet.prefs} avoid={p.diet.avoid} onChange={(diet) => st.updateProfile({ diet })} />}
              {step === "resultado" && (
                <div className="space-y-4">
                  <Segmented value={mode} onChange={setMode} options={[{ value: "estimado", label: "Estimación" }, { value: "nutriologo", label: "De mi nutriólogo" }]} />
                  {mode === "estimado" && !est.ok && <p className="rounded-2xl bg-warm/15 p-4 text-[14px]">{est.message} {est.reason === "faltan" ? "Puedes regresar a completarlos o capturar tus objetivos a mano." : ""}</p>}
                  {mode === "estimado" && est.ok && (
                    <div className="rounded-3xl bg-hero p-5 text-hero-ink">
                      <p className="text-[13px] font-semibold">Estimación para empezar</p>
                      <p className="display mt-1 text-[40px] font-extrabold leading-none num">{est.kcal.toLocaleString("es-MX")} <span className="text-[18px]">kcal</span></p>
                      <p className="mt-1 text-[13px] font-medium">Rango razonable: {est.kcalRange[0].toLocaleString("es-MX")}–{est.kcalRange[1].toLocaleString("es-MX")} kcal</p>
                    </div>
                  )}
                  {mode === "nutriologo" && <p className="text-[14px] text-muted">Captura los objetivos que te dio tu nutriólogo. Se usan tal cual.</p>}
                  <TargetsForm value={targets} onChange={setTargets} />
                  {mode === "estimado" && est.ok && <EstimateExplain e={est} />}
                </div>
              )}
            </div>
          </motion.section>
        </AnimatePresence>

        {/* acciones inferiores */}
        {step !== "intro" && (
          <div className="sticky bottom-0 mt-6 space-y-2 bg-bg pt-3">
            {step === "resultado" ? <>
              <Button variant="primary" size="lg" className="w-full" onClick={() => finish("completo")}>Guardar y empezar</Button>
              <button onClick={() => finish("despues")} className="min-h-[44px] w-full rounded-2xl text-[14px] font-medium text-muted">Lo decido después</button>
            </> : <Button variant="primary" size="lg" className="w-full" onClick={() => go(1)}>Continuar</Button>}
          </div>
        )}
      </div>
    </div>
  );
}
