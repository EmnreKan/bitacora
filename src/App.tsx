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
import { Onboarding } from "@/features/onboarding/Onboarding";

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
  const shellRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (shellRef.current) shellRef.current.inert = !onboarded; }, [onboarded, hydrated]);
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
      {/* Mientras el primer uso está abierto, la app de fondo queda inerte y fuera del árbol de accesibilidad. */}
      <div className="contents" ref={shellRef} aria-hidden={!onboarded || undefined}>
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
      </div>
      <FoodSheet />
      <WaterSheet />
      <WeightSheet />
      <SuppSheet />
      <Toaster />
      {!onboarded && <Onboarding />}
    </MotionConfig>
  );
}

