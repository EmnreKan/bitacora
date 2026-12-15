// Frases de Bro & Bun en el primer uso. Bro: flojo e irónico. Bun: disciplinado y entusiasta.
// Reglas: frases cortas, sin infantilizar, sin culpa por comer y sin comentarios sobre el peso o el cuerpo
// (el peso es «un dato», nunca una calificación). Prueba en tests/onboarding.test.ts.
import type { MascotState, Who } from "./states";

export type OnboardStep = "intro" | "nombre" | "edad" | "sexo" | "estatura" | "peso" | "objetivo" | "meta" | "actividad" | "entreno" | "comida" | "resultado";

export const ONBOARD: Record<OnboardStep, { state: MascotState; lines: Record<Who, string> }> = {
  intro: { state: "bienvenida", lines: { bro: "Soy Bro. Él es Bun. Uno de los dos es demasiado intenso.", bun: "¡Soy Bun! Armamos tu perfil en un par de minutos." } },
  nombre: { state: "curiosidad", lines: { bro: "¿Cómo te digo? Prometo aprenderlo… eventualmente.", bun: "¿Cómo te llamamos? Un apodo también vale." } },
  edad: { state: "curiosidad", lines: { bro: "Solo es para las fórmulas. No va a haber pastel.", bun: "Tu edad ajusta las estimaciones. ¡Rápido y seguimos!" } },
  sexo: { state: "curiosidad", lines: { bro: "Esto solo lo usan las fórmulas. Puedes saltarlo; yo salto todo.", bun: "Las ecuaciones de energía lo usan. Si prefieres no decirlo, también funciona." } },
  estatura: { state: "motivacion", lines: { bro: "Yo mido lo que mide un brócoli. ¿Y tú?", bun: "¡Estatura! Para calcular mejor tu energía." } },
  peso: { state: "motivacion", lines: { bro: "Es un dato, no una calificación. Siguiente.", bun: "Lo usamos como punto de partida, nada más." } },
  objetivo: { state: "motivacion", lines: { bro: "Elige uno principal. Los demás, si quieres, al rato.", bun: "¿Qué quieres lograr? ¡Elige tu objetivo principal!" } },
  meta: { state: "curiosidad", lines: { bro: "Opcional. Hay metas que no caben en una báscula.", bun: "Si tienes una meta, anótala. Si no, ¡seguimos!" } },
  actividad: { state: "descanso", lines: { bro: "Sé honesto. Yo marcaría «sedentario» con orgullo.", bun: "¿Cuánto te mueves en un día normal, sin contar el entrenamiento?" } },
  entreno: { state: "motivacion", lines: { bro: "Bajar las escaleras no cuenta. Bueno, un poquito.", bun: "¿Cuántos días entrenas por semana? ¡Cada uno suma!" } },
  comida: { state: "curiosidad", lines: { bro: "¿Algo que no comas? Yo no tengo ese problema: soy comida.", bun: "Cuéntanos tus preferencias para sugerirte mejor después." } },
  resultado: { state: "celebracion", lines: { bro: "Hice cuentas. Bueno, la app. Puedes cambiarlas cuando quieras.", bun: "¡Listo! Este es tu punto de partida, no una regla." } },
};
