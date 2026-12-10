import { bro, bun } from "./draw";

/** Los 10 estados oficiales. Cada uno tiene pose de Bro, pose de Bun y frases cortas. */
export type MascotState = "bienvenida" | "celebracion" | "descanso" | "curiosidad" | "sorpresa" | "motivacion" | "racha" | "logro" | "registro" | "resumen";
export type Who = "bro" | "bun";

export const POSES: Record<MascotState, Record<Who, () => string>> = {
  bienvenida: { bro: () => bro({ arms: "wave", mouth: "smirk", eyes: "lidded" }), bun: () => bun({ arms: "up", pose: "jump", mouth: "shout", extras: ["sparkles"] }) },
  celebracion: { bro: () => bro({ arms: "thumb", mouth: "smile", eyes: "happy", extras: ["glasses", "sparkles"] }), bun: () => bun({ arms: "up", pose: "jump", eyes: "happy", mouth: "shout", extras: ["confetti"] }) },
  descanso: { bro: () => bro({ pose: "sit", arms: "stretch", eyes: "closed", mouth: "yawn", extras: ["zzz"] }), bun: () => bun({ arms: "hold", eyes: "happy", mouth: "smile", brow: "up", extras: ["bottle"] }) },
  curiosidad: { bro: () => bro({ arms: "pocket", eyes: "side", brow: "raise", mouth: "flat", extras: ["question"] }), bun: () => bun({ arms: "hips", eyes: "side", brow: "up", mouth: "smile", extras: ["question"] }) },
  sorpresa: { bro: () => bro({ arms: "down", eyes: "wide", mouth: "o", extras: ["bang"] }), bun: () => bun({ arms: "up", eyes: "wide", mouth: "o", brow: "up" }) },
  motivacion: { bro: () => bro({ arms: "hold", eyes: "lidded", mouth: "smirk", extras: ["phone"] }), bun: () => bun({ arms: "point", pose: "run", mouth: "grin", extras: ["stopwatch", "motion"] }) },
  racha: { bro: () => bro({ arms: "pocket", eyes: "wide", brow: "raise", mouth: "smirk" }), bun: () => bun({ arms: "up", mouth: "shout", extras: ["flame"] }) },
  logro: { bro: () => bro({ arms: "thumb", eyes: "wink", mouth: "smile", extras: ["sparkles"] }), bun: () => bun({ arms: "raise", eyes: "happy", mouth: "grin", extras: ["trophy", "sparkles"] }) },
  registro: { bro: () => bro({ arms: "thumb", eyes: "lidded", mouth: "smile" }), bun: () => bun({ arms: "thumb", mouth: "grin", extras: ["check"] }) },
  resumen: { bro: () => bro({ arms: "hold", eyes: "lidded", brow: "flat", mouth: "smirk", extras: ["clipboard"] }), bun: () => bun({ arms: "point", mouth: "grin", extras: ["stopwatch"] }) },
};

/*
  Frases. Reglas (ver CLAUDE.md): sin culpa ni regaños, sin premiar comer menos, bajar de peso,
  entrenar de más ni tomar suplementos. Hablan de registrar, de constancia y de descansar.
  Nunca califican un alimento. Bro es sarcástico pero de tu lado; Bun es entusiasta sin presionar.
*/
export const LINES: Record<MascotState, Record<Who, string[]>> = {
  bienvenida: {
    bro: ["Ah, llegaste. Yo también, técnicamente.", "Bienvenido. No hay prisa, yo tampoco tengo."],
    bun: ["¡Hola! ¡Hoy vamos a registrar como campeones!", "¡Qué gusto verte! ¿Empezamos?"],
  },
  celebracion: {
    bro: ["Mira nada más. Hasta me quité las pantuflas.", "Impresionante. Lo digo en serio, casi."],
    bun: ["¡Eso! ¡Lo lograste!", "¡Día redondo! ¡Choca esa corteza!"],
  },
  descanso: {
    bro: ["Día de descanso. Mi especialidad.", "Descansar también es parte del plan. Te lo digo yo."],
    bun: ["Hoy se recupera. ¡Hidrátate y a recargar!", "Descansar también es entrenar. ¡Bien!"],
  },
  curiosidad: {
    bro: ["Mmm. Interesante. ¿Y si lo revisamos?", "Tengo una pregunta. Bueno, tú la tienes."],
    bun: ["¿Qué hay por aquí? ¡Vamos a ver!", "¡Ooh! Algo nuevo para explorar."],
  },
  sorpresa: {
    bro: ["¿Eso pasó? Me despertaste.", "Vaya. No me lo esperaba."],
    bun: ["¡Wow! ¡No lo vi venir!", "¡Sorpresa total!"],
  },
  motivacion: {
    bro: ["Un registro rápido y me vuelvo a sentar.", "Hoy andamos funcionales… a medias."],
    bun: ["¡Un registro a la vez! ¡Tú puedes!", "¡Vamos, que el día apenas empieza!"],
  },
  racha: {
    bro: ["¿Otra vez registraste? Constante. Sospechoso.", "Tu racha sigue. Yo sigo sentado. Equilibrio."],
    bun: ["¡La racha sigue encendida!", "¡Día tras día! ¡Así se hace!"],
  },
  logro: {
    bro: ["Desbloqueaste algo. Aplaudo desde aquí.", "Logro nuevo. Lo anoto en mi lista de cosas que no hice."],
    bun: ["¡Nuevo logro! ¡A la vitrina!", "¡Trofeo para ti!"],
  },
  registro: {
    bro: ["Anotado. Sin juzgar, lo prometo.", "Listo. Ves, no dolió."],
    bun: ["¡Registrado! ¡Buen ritmo!", "¡Anotado! ¡Sigue así!"],
  },
  resumen: {
    bro: ["Te traje los números. Sin drama.", "Hice el resumen. Bueno, la app lo hizo."],
    bun: ["¡Aquí está tu semana!", "¡Mira todo lo que registraste!"],
  },
};

/** Elección estable (no cambia en cada render): depende de una semilla, p. ej. la fecha. */
export function pick<T>(arr: T[], seed: string): T {
  let h = 0; for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return arr[Math.abs(h) % arr.length];
}
