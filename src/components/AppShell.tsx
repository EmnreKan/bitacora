import * as React from "react";
import { LayoutDashboard, UtensilsCrossed, Pill, CalendarRange, ChartLine, UserRound, Plus, Droplet, Scale, Ellipsis } from "lucide-react";
import { LogoMark } from "@/design/LogoMark";
import { cn } from "@/lib/utils";
import { useUI } from "@/lib/ui-store";
import { useStore } from "@/store/store";
import { MEALS } from "@/store/types";
import { Sheet } from "./ui";
import { BackupBanner, RecoveryBanner } from "@/features/shared/Recovery";

export type Route = "resumen" | "nutricion" | "suplementos" | "planificador" | "analisis" | "perfil";
export const ROUTES: { key: Route; label: string; icon: React.ElementType }[] = [
  { key: "resumen", label: "Resumen", icon: LayoutDashboard },
  { key: "nutricion", label: "Nutrición", icon: UtensilsCrossed },
  { key: "suplementos", label: "Suplementos", icon: Pill },
  { key: "planificador", label: "Planificador", icon: CalendarRange },
  { key: "analisis", label: "Análisis", icon: ChartLine },
  { key: "perfil", label: "Perfil", icon: UserRound },
];
export function useRoute(): [Route, (r: Route) => void] {
  const read = () => { const h = location.hash.replace(/^#\/?/, "") as Route; return ROUTES.some((r) => r.key === h) ? h : "resumen"; };
  const [route, setRoute] = React.useState<Route>(read);
  React.useEffect(() => { const on = () => { setRoute(read()); window.scrollTo({ top: 0 }); }; window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, []);
  return [route, (r) => { if (location.hash !== "#" + r) location.hash = r; }];
}

function guessMeal() {
  const h = new Date().getHours();
  return h < 10 ? "desayuno" : h < 13 ? "almuerzo" : h < 17 ? "comida" : h < 19 ? "snack" : "cena";
}

export function AppShell({ route, go, children }: { route: Route; go: (r: Route) => void; children: React.ReactNode }) {
  const { sheet, open, openFood, date } = useUI();
  const demo = useStore((s) => s.entries.some((e) => e.demo) || s.supplements.some((x) => x.demo));
  const clearDemo = useStore((s) => s.clearDemo);
  const preview = /claude|anthropic/.test(location.hostname);
  const quick = [
    { label: "Alimento", icon: UtensilsCrossed, run: () => openFood({ date, meal: guessMeal() as (typeof MEALS)[number]["key"], planned: false }) },
    { label: "Agua", icon: Droplet, run: () => open("water") },
    { label: "Suplemento", icon: Pill, run: () => open("supps") },
    { label: "Peso", icon: Scale, run: () => open("weight") },
  ];
  const primary: Route[] = ["resumen", "nutricion", "suplementos"];
  return (
    <div className="min-h-dvh md:pl-[248px]">
      {/* Barra lateral (escritorio) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-surface/60 px-3 py-5 backdrop-blur md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-3"><Logo /><span className="display text-[21px] font-extrabold">Bitácora</span></div>
        <nav className="flex flex-col gap-0.5" aria-label="Módulos">
          {ROUTES.map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => go(key)} aria-current={route === key ? "page" : undefined}
              className={cn("flex h-11 items-center gap-3 rounded-2xl px-3 text-[14px] font-medium transition", route === key ? "bg-primary-soft font-semibold text-primary-ink" : "text-muted hover:bg-raised hover:text-ink")}>
              <Icon size={19} />{label}
            </button>
          ))}
        </nav>
        <div className="mt-8 px-3"><p className="label mb-2">Registro rápido</p>
          <div className="grid grid-cols-2 gap-2">{quick.map((q) => <button key={q.label} onClick={q.run} className="flex h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-raised text-[12.5px] font-medium text-muted transition hover:text-ink active:scale-[.97]"><q.icon size={17} />{q.label}</button>)}</div>
        </div>
        <p className="mt-auto px-3 text-[11.5px] leading-snug text-faint">Tus datos se guardan solo en este dispositivo.</p>
      </aside>

      {preview && <div className="border-b border-line bg-raised px-4 py-2 text-center text-[12.5px] text-muted">Vista previa. Para usarla a diario, instálala desde tu enlace de GitHub Pages: ahí tus datos se guardan de forma permanente en tu teléfono.</div>}
      <RecoveryBanner />
      <BackupBanner />
      {demo && (
        <div className="sticky top-0 z-20 flex items-center justify-center gap-3 border-b border-warm/40 bg-[rgb(var(--warm)/0.22)] px-4 text-[12.5px] text-ink backdrop-blur">
          <span>Estás viendo <b>datos de demostración</b>.</span>
          <button className="min-h-[44px] font-semibold underline underline-offset-2" onClick={() => clearDemo()}>Eliminarlos</button>
        </div>
      )}

      <main className="mx-auto max-w-[1180px] px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))] md:px-8 md:pb-12 md:pt-8">{children}</main>

      {/* Navegación inferior (móvil) */}
      <nav aria-label="Módulos" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-5 items-center">
          {primary.slice(0, 2).map((k) => <NavBtn key={k} r={ROUTES.find((x) => x.key === k)!} active={route === k} onClick={() => go(k)} />)}
          <div className="grid place-items-center"><button aria-label="Registro rápido" onClick={() => open("quick")} className="-mt-6 grid h-14 w-14 place-items-center rounded-[20px] bg-primary text-on-primary shadow-float transition active:scale-95"><Plus size={26} strokeWidth={2.4} /></button></div>
          <NavBtn r={ROUTES[2]} active={route === "suplementos"} onClick={() => go("suplementos")} />
          <NavBtn r={{ key: "perfil", label: "Más", icon: Ellipsis }} active={["planificador", "analisis", "perfil"].includes(route)} onClick={() => open("more")} />
        </div>
      </nav>

      <Sheet open={sheet === "quick"} onOpenChange={(o) => open(o ? "quick" : null)} title="Registro rápido">
        <div className="grid grid-cols-2 gap-3">{quick.map((q) => <button key={q.label} onClick={q.run} className="flex h-24 flex-col items-center justify-center gap-2 rounded-3xl bg-raised text-[14px] font-semibold transition active:scale-[.97]"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-primary-soft text-primary-ink"><q.icon size={21} /></span>{q.label}</button>)}</div>
      </Sheet>
      <Sheet open={sheet === "more"} onOpenChange={(o) => open(o ? "more" : null)} title="Más módulos">
        <div className="grid gap-2">{ROUTES.slice(3).map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => { open(null); go(key); }} className="flex h-14 items-center gap-3 rounded-2xl bg-raised px-4 text-[15px] font-semibold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-primary-ink"><Icon size={18} /></span>{label}</button>
        ))}</div>
      </Sheet>
    </div>
  );
}
function NavBtn({ r, active, onClick }: { r: (typeof ROUTES)[number]; active: boolean; onClick: () => void }) {
  const Icon = r.icon;
  // Indicador tipo píldora detrás del icono activo (Material); el texto conserva contraste en ambos temas.
  return (
    <button onClick={onClick} aria-current={active ? "page" : undefined} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition", active ? "font-semibold text-ink" : "text-muted")}>
      <span className={cn("grid h-8 w-14 place-items-center rounded-full transition-colors duration-200", active && "bg-primary-soft text-primary-ink")}><Icon size={21} /></span>{r.label}
    </button>
  );
}
export function Logo({ size = 28 }: { size?: number }) {
  return <LogoMark size={size} />;
}
export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="display text-[30px] font-extrabold leading-[1.05] md:text-[36px]">{title}</h1>{subtitle && <p className="mt-1 text-[14px] text-muted">{subtitle}</p>}</div>
      {action}
    </div>
  );
}
