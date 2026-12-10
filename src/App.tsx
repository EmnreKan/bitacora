import * as React from "react";
import { MotionConfig, motion } from "framer-motion";
import { useStore } from "@/store/store";
import { useUI } from "@/lib/ui-store";
import { AppShell, Logo, useRoute } from "@/components/AppShell";
import { Button, Sheet, Toaster } from "@/components/ui";
import { Overview } from "@/features/overview/Overview";
import { Nutrition } from "@/features/nutrition/Nutrition";
import { FoodSheet } from "@/features/nutrition/FoodSheet";
import { Supplements } from "@/features/supplements/Supplements";
import { Planner } from "@/features/planner/Planner";
import { Analytics } from "@/features/analytics/Analytics";
import { Profile } from "@/features/profile/Profile";
import { SuppSheet, WaterSheet, WeightSheet } from "@/features/shared/QuickSheets";
import { todayISO } from "@/lib/utils";
import { requestPersistence } from "@/lib/storage";
import { RecoveryScreen, useStorageStatus } from "@/features/shared/Recovery";
import { Mascot } from "@/mascots/Mascot";

class Boundary extends React.Component<{ children: React.ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="text-[17px] font-semibold">Algo salió mal en esta pantalla</p>
        <p className="mt-2 text-[14px] text-muted">Tus datos están a salvo. Recarga la app; si se repite, exporta un respaldo desde Perfil.</p>
        <p className="mt-3 break-words text-[12px] text-faint">{this.state.err.message}</p>
        <Button className="mt-5" variant="primary" onClick={() => location.reload()}>Recargar</Button>
      </div>
    );
  }
}

/** Movimiento: respeta la preferencia del sistema o la apaga siempre (ajuste en Perfil). */
function useMotionPref() {
  const motion = useStore((s) => s.settings.motion ?? "sistema");
  React.useEffect(() => { document.documentElement.classList.toggle("reduce-motion", motion === "reducido"); }, [motion]);
  return motion === "reducido" ? "always" : "user";
}

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  React.useEffect(() => {
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#17181C" : "#F5F7FC");
      try { localStorage.setItem("bitacora.theme", theme); } catch { /* sin almacenamiento */ }
    };
    apply();
    if (theme === "system") { const m = matchMedia("(prefers-color-scheme: dark)"); m.addEventListener("change", apply); return () => m.removeEventListener("change", apply); }
  }, [theme]);
}

export function App() {
  const hydrated = useStore((s) => s.hydrated);
  const onboarded = useStore((s) => s.settings.onboarded);
  const [route, go] = useRoute();
  useTheme();
  const reducedMotion = useMotionPref();
  React.useEffect(() => { // si la app queda abierta de un día para otro, regresa a "hoy"
    const id = setInterval(() => { const ui = useUI.getState(); const t = todayISO(); if (ui.date < t && document.visibilityState === "visible" && (window as unknown as { __lastDay?: string }).__lastDay !== t) { (window as unknown as { __lastDay?: string }).__lastDay = t; ui.setDate(t); } }, 60000);
    return () => clearInterval(id);
  }, []);

  const storage = useStorageStatus();
  const hasReal = useStore((s) => s.entries.some((e) => !e.demo) || s.weights.some((w) => !w.demo));
  React.useEffect(() => { // pedir almacenamiento persistente cuando ya hay datos reales o la app está instalada
    if (hydrated && storage.phase === "ready" && (hasReal || matchMedia("(display-mode: standalone)").matches)) void requestPersistence();
  }, [hydrated, storage.phase, hasReal]);

  if (storage.phase === "failed") return <RecoveryScreen error={storage.error} />;
  if (!hydrated) return <div className="grid min-h-dvh place-items-center"><div className="animate-pulse"><Logo size={40} /></div></div>;
  return (
    <MotionConfig reducedMotion={reducedMotion}>
      <AppShell route={route} go={go}>
        <Boundary key={route}>
          {/* Transición entre pantallas: entra con un leve deslizamiento; con movimiento reducido solo aparece. */}
          <motion.div key={route} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
            {route === "resumen" && <Overview go={go} />}
            {route === "nutricion" && <Nutrition />}
            {route === "suplementos" && <Supplements />}
            {route === "planificador" && <Planner />}
            {route === "analisis" && <Analytics />}
            {route === "perfil" && <Profile />}
          </motion.div>
        </Boundary>
      </AppShell>
      <FoodSheet />
      <WaterSheet />
      <WeightSheet />
      <SuppSheet />
      <Toaster />
      {!onboarded && <Welcome go={go} />}
    </MotionConfig>
  );
}

function Welcome({ go }: { go: (r: "perfil") => void }) {
  const st = useStore();
  return (
    <Sheet open onOpenChange={(o) => !o && st.updateSettings({ onboarded: true })} title="Bienvenido a Bitácora" description="Tu registro de nutrición, suplementos y progreso. Todo se guarda solo en este dispositivo.">
      <div className="space-y-3">
        <Mascot state="bienvenida" seed="bienvenida" size={72} className="mb-1" />
        <button onClick={() => { st.updateSettings({ onboarded: true }); go("perfil"); }} className="w-full rounded-3xl bg-primary p-4 text-left text-on-primary [&_p.text-muted]:text-on-primary/90">
          <p className="font-semibold">Configurar mis objetivos</p><p className="mt-0.5 text-[13px] text-muted">Captura las calorías y macros de tu plan para días de entreno y de descanso.</p>
        </button>
        <button onClick={() => st.loadDemo()} className="w-full rounded-3xl bg-raised p-4 text-left">
          <p className="font-semibold">Explorar con datos de demostración</p><p className="mt-0.5 text-[13px] text-muted">12 semanas de ejemplo para ver gráficas y análisis. Se marcan como demo y los borras con un toque.</p>
        </button>
        <button onClick={() => st.updateSettings({ onboarded: true })} className="w-full rounded-2xl p-3 text-center text-[14px] font-medium text-muted">Empezar en blanco</button>
      </div>
    </Sheet>
  );
}
