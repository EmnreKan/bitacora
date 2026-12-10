import * as React from "react";
import { useStore } from "@/store/store";
import { cn } from "@/lib/utils";
import { LINES, POSES, pick, type MascotState, type Who } from "./states";

const NAMES: Record<Who, string> = { bro: "Bro", bun: "Bun" };

/** Qué personaje toca según el ajuste. Con «ambos» se alternan de forma estable según la semilla. null = apagados. */
export function useMascotWho(seed: string): Who | null {
  const pref = useStore((s) => s.settings.mascots ?? "ambos");
  if (pref === "ninguno") return null;
  if (pref === "bro" || pref === "bun") return pref;
  return pick<Who>(["bro", "bun"], seed);
}

/**
  Ilustración de Bro o Bun. Decorativa: no recibe foco ni bloquea toques (pointer-events: none).
  El SVG lo genera nuestro propio código (draw.ts), sin datos externos.
*/
export function MascotArt({ who, state, size = 88, className }: { who: Who; state: MascotState; size?: number; className?: string }) {
  const html = React.useMemo(() => POSES[state][who](), [state, who]);
  return <span aria-hidden className={cn("mascot-in pointer-events-none inline-block shrink-0 select-none", className)} style={{ width: size, height: size * 1.1 }} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Frase del personaje para un estado (estable por semilla). */
export function mascotLine(who: Who, state: MascotState, seed: string) {
  return { name: NAMES[who], text: pick(LINES[state][who], seed + state) };
}

/** Personaje + frase. Si el usuario los apagó, no se dibuja nada (ni deja hueco). */
export function Mascot({ state, seed, size = 88, className, bubble = true }: { state: MascotState; seed: string; size?: number; className?: string; bubble?: boolean }) {
  const who = useMascotWho(seed);
  if (!who) return null;
  const line = mascotLine(who, state, seed);
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <MascotArt who={who} state={state} size={size} />
      {bubble && <p className="min-w-0 rounded-2xl rounded-bl-md bg-raised px-3 py-2 text-[13px] leading-snug"><b className="font-semibold">{line.name}:</b> {line.text}</p>}
    </div>
  );
}
