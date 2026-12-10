import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { motion } from "framer-motion";
import { create } from "zustand";
import { X, Check, AlertTriangle, Info } from "lucide-react";
import { cn, parseDecimal } from "@/lib/utils";

// ---------- Botones ----------
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-primary text-on-primary font-semibold hover:brightness-105 active:scale-[.97]",
  secondary: "bg-raised text-ink hover:bg-line/70 active:scale-[.97]",
  outline: "border border-line text-ink hover:bg-raised",
  ghost: "text-muted hover:text-ink hover:bg-raised",
  danger: "bg-danger/10 text-danger hover:bg-danger/20 active:scale-[.97]",
};
export const Button = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" | "lg" | "icon" }>(
  ({ className, variant = "secondary", size = "md", ...p }, ref) => (
    <button ref={ref} className={cn("inline-flex select-none items-center justify-center gap-2 rounded-2xl font-medium transition duration-150 ease-out disabled:pointer-events-none disabled:opacity-40",
      size === "sm" && "h-11 px-3 text-[13px]", size === "md" && "h-11 px-4 text-[14px]", size === "lg" && "h-12 px-5 text-[15px]", size === "icon" && "h-11 w-11 shrink-0",
      BTN[variant], className)} {...p} />
  ));
Button.displayName = "Button";

export function Card({ className, children, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("card min-w-0", className)} {...p}>{children}</div>;
}
export function CardHeader({ title, subtitle, action, className }: { title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 pt-4 md:px-5 md:pt-5", className)}>
      <div className="min-w-0"><h3 className="font-display text-[17px] font-bold tracking-tight text-ink">{title}</h3>{subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}</div>
      {action}
    </div>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: "neutral" | "brand" | "warn" | "danger" | "info"; className?: string }) {
  const t = { neutral: "bg-raised text-muted border-line", brand: "bg-primary/10 text-primary-ink border-primary/25", warn: "bg-warn/10 text-warn border-warn/30", danger: "bg-danger/10 text-danger border-danger/30", info: "bg-water/10 text-water border-water/30" }[tone];
  return <span className={cn("inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-[11.5px] font-medium", t, className)}>{children}</span>;
}

// ---------- Hoja inferior / panel ----------
export function Sheet({ open, onOpenChange, title, description, children, footer, wide }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <Dialog.Content aria-describedby={description ? undefined : undefined}
          className={cn("sheet-content fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-[28px] border border-line bg-surface shadow-float outline-none",
            "md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[86dvh] md:w-[560px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl", wide && "md:w-[760px]")}>
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line md:hidden" />
          <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-3 md:pt-5">
            <div><Dialog.Title className="font-display text-[21px] font-bold tracking-tight">{title}</Dialog.Title>
              {description ? <Dialog.Description className="mt-0.5 text-[13px] text-muted">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}</div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Cerrar"><X size={18} /></Button></Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
          {footer && <div className="border-t border-line px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ---------- Controles ----------
export function Segmented<T extends string>({ value, onChange, options, className, size = "md" }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; className?: string; size?: "sm" | "md" }) {
  return (
    <div role="radiogroup" className={cn("inline-flex rounded-xl border border-line bg-raised p-0.5", className)}>
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
          className={cn("relative min-w-[44px] rounded-[10px] px-3 font-medium transition", size === "sm" ? "h-11 text-[12.5px]" : "h-11 text-[13px]", o.value === value ? "text-ink" : "text-muted hover:text-ink")}>
          {o.value === value && <motion.span layoutId={"seg-" + options.map((x) => x.value).join("")} className="absolute inset-0 rounded-[10px] bg-surface shadow-sm ring-1 ring-line" transition={{ type: "spring", bounce: 0.15, duration: 0.35 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onCheckedChange, label, id }: { checked: boolean; onCheckedChange: (v: boolean) => void; label?: string; id?: string }) {
  return (
    <SwitchPrimitive.Root id={id} aria-label={label} checked={checked} onCheckedChange={onCheckedChange}
      className="group grid h-11 w-12 shrink-0 place-items-center rounded-full">
      {/* El área táctil es de 44 × 48 px; el interruptor visible conserva su tamaño. */}
      <span className="relative flex h-6 w-10 items-center rounded-full bg-line transition group-data-[state=checked]:bg-primary">
        <SwitchPrimitive.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-white shadow transition data-[state=checked]:translate-x-[18px]" />
      </span>
    </SwitchPrimitive.Root>
  );
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: React.ReactNode; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="label mb-1.5 block">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[12px] text-danger">{error}</span> : hint ? <span className="mt-1 block text-[12px] text-faint">{hint}</span> : null}
    </label>
  );
}
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} className={cn("field", className)} {...p} />);
Input.displayName = "Input";
/**
 * Campo numérico ligado a un valor guardado. Conserva lo que la persona va escribiendo ("2.", "0,") y solo
 * guarda cuando el texto es un número completo dentro del rango. Acepta punto o coma decimal.
 * Si al salir del campo el texto no es válido, muestra el error y no cambia el valor guardado.
 */
export function NumberInput({ value, onValue, min, max, allowEmpty = true, errorText, className, ...p }:
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: number | null | undefined; onValue: (v: number | undefined) => void; min?: number; max?: number; allowEmpty?: boolean; errorText?: string }) {
  const show = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  const [txt, setTxt] = React.useState(show(value)); const [bad, setBad] = React.useState(false);
  const last = React.useRef(value);
  React.useEffect(() => { // cambios externos (p. ej. «Restaurar») reemplazan el texto
    if (value !== last.current) { last.current = value; const n = parseDecimal(txt); if (n !== value) { setTxt(show(value)); setBad(false); } }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const ok = (n: number | null) => n !== null && (min === undefined || n >= min) && (max === undefined || n <= max);
  const onChange = (raw: string) => {
    setTxt(raw);
    if (raw.trim() === "") { setBad(!allowEmpty); if (allowEmpty) { last.current = undefined; onValue(undefined); } return; }
    const n = parseDecimal(raw);
    if (ok(n)) { setBad(false); if (n !== value) { last.current = n!; onValue(n!); } }
  };
  const onBlur = () => { const n = parseDecimal(txt); setBad(txt.trim() === "" ? !allowEmpty : !ok(n)); };
  return (
    <>
      <input inputMode="decimal" autoComplete="off" className={cn("field", bad && "border-danger focus:border-danger", className)} value={txt} aria-invalid={bad || undefined}
        onChange={(e) => onChange(e.target.value)} onBlur={onBlur} {...p} />
      {bad && <span role="alert" className="mt-1 block text-[12px] text-danger">{errorText ?? (min !== undefined && max !== undefined ? `Escribe un número entre ${min} y ${max}.` : "Escribe un número válido.")}</span>}
    </>
  );
}
export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn("field appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...p}>{children}</select>;
}

export function EmptyState({ icon, title, text, action }: { icon: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-line bg-raised text-muted">{icon}</div>
      <p className="font-medium text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-[13px] text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ---------- Indicadores ----------
export function Ring({ value, max, size = 120, stroke = 10, color = "rgb(var(--primary))", children, track = "rgb(var(--line))" }: { value: number; max: number | null | undefined; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  const pct = max ? Math.max(0, Math.min(1, value / max)) : 0; const done = !!max && value >= max;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} opacity={0.7} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
        {done && <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke + 6} opacity={0} initial={{ opacity: 0.45 }} animate={{ opacity: 0 }} transition={{ duration: 1.2 }} />}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
export function Bar({ value, max, color, track, className, height = 6 }: { value: number; max: number | null | undefined; color: string; track?: string; className?: string; height?: number }) {
  const pct = max ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className={cn("w-full overflow-hidden rounded-full", !track && "bg-line/80", className)} style={{ height, background: track }}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
    </div>
  );
}
export function Dot({ color, className }: { color: string; className?: string }) { return <span className={cn("inline-block h-2 w-2 shrink-0 rounded-full", className)} style={{ background: color }} />; }

// ---------- Avisos (toasts) ----------
interface Toast { id: number; text: string; tone: "ok" | "warn" | "info"; action?: { label: string; run: () => void } }
const useToasts = create<{ list: Toast[]; push: (t: Omit<Toast, "id">) => void; drop: (id: number) => void }>((set) => ({
  list: [], push: (t) => { const id = Date.now() + Math.random(); set((s) => ({ list: [...s.list.slice(-2), { ...t, id }] })); setTimeout(() => set((s) => ({ list: s.list.filter((x) => x.id !== id) })), 4200); },
  drop: (id) => set((s) => ({ list: s.list.filter((x) => x.id !== id) })),
}));
export const toast = (text: string, tone: Toast["tone"] = "ok", action?: Toast["action"]) => useToasts.getState().push({ text, tone, action });
export function Toaster() {
  const { list, drop } = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:pr-6">
      {list.map((t) => (
        <motion.div key={t.id} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-raised px-4 py-3 text-[14px] shadow-2xl">
          <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full", t.tone === "ok" ? "bg-primary/15 text-primary-ink" : t.tone === "warn" ? "bg-warn/15 text-warn" : "bg-water/15 text-water")}>
            {t.tone === "ok" ? <Check size={14} /> : t.tone === "warn" ? <AlertTriangle size={14} /> : <Info size={14} />}
          </span>
          <span className="text-ink">{t.text}</span>
          {t.action && <button className="ml-1 min-h-[44px] px-1 font-semibold text-primary-ink" onClick={() => { t.action!.run(); drop(t.id); }}>{t.action.label}</button>}
        </motion.div>
      ))}
    </div>
  );
}

export function Stat({ label, value, unit, sub, className }: { label: string; value: React.ReactNode; unit?: string; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="label">{label}</p>
      <p className="mt-1 text-[22px] font-semibold leading-none tracking-tight num">{value}{unit && <span className="ml-1 text-[13px] font-medium text-muted">{unit}</span>}</p>
      {sub && <div className="mt-1.5 text-[12.5px] text-muted">{sub}</div>}
    </div>
  );
}
