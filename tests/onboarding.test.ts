// Fase 2B: frases de Bro & Bun en el primer uso y textos del motor de estimación.
import { describe, expect, it } from "vitest";
import { ONBOARD } from "@/mascots/onboarding";
import { POSES } from "@/mascots/states";
import { GOALS, estimate } from "@/store/energy";

const ALL = Object.values(ONBOARD).flatMap((s) => [s.lines.bro, s.lines.bun]);
// Culpa, juicios sobre el cuerpo o la comida, restricción y presión.
const BANNED = ["culpa", "malo", "mala ", "gord", "flac", "adelgaz", "dieta", "prohib", "castig", "quemar", "pecado", "trampa", "sobrepeso", "obes", "feo", "fea ", "debes", "tienes que", "kilos de más", "engord", "chatarra", "perfecto"];

describe("Bro & Bun en el primer uso", () => {
  it("cada paso tiene una frase para cada personaje y un estado válido", () => {
    expect(Object.keys(ONBOARD)).toHaveLength(12);
    for (const s of Object.values(ONBOARD)) {
      expect(Object.keys(POSES)).toContain(s.state);
      expect(s.lines.bro.trim().length).toBeGreaterThan(0);
      expect(s.lines.bun.trim().length).toBeGreaterThan(0);
    }
  });
  it("son frases cortas (caben en la burbuja de un teléfono)", () => {
    for (const l of ALL) expect(l.length, l).toBeLessThanOrEqual(90);
  });
  it("sin culpa, sin juicios sobre el cuerpo y sin presión", () => {
    const all = ALL.join(" ").toLowerCase();
    for (const w of BANNED) expect(all, w).not.toContain(w);
  });
  it("el peso se presenta como un dato, nunca como calificación", () => {
    expect(ONBOARD.peso.lines.bro.toLowerCase()).toContain("un dato");
    for (const l of ALL.filter((x) => /peso|báscula/i.test(x))) expect(l).not.toMatch(/baj|sub|meta ideal|exceso/i);
  });
  it("sin emojis (la app usa iconos)", () => {
    for (const l of ALL) expect(l).not.toMatch(/\p{Extended_Pictographic}/u);
  });
  it("contraste de personalidad: Bro flojo e irónico, Bun activo", () => {
    const bun = Object.values(ONBOARD).map((s) => s.lines.bun).join(" ");
    const bro = Object.values(ONBOARD).map((s) => s.lines.bro).join(" ");
    expect((bun.match(/¡/g) ?? []).length).toBeGreaterThan((bro.match(/¡/g) ?? []).length);
  });
});

describe("Textos del motor de estimación", () => {
  it("los objetivos no hablan de dietas ni de castigo y la recomposición no es «bajar de peso»", () => {
    const all = Object.values(GOALS).map((g) => `${g.label} ${g.hint}`).join(" ").toLowerCase();
    for (const w of ["dieta", "castig", "quemar", "adelgaz"]) expect(all).not.toContain(w);
    expect(GOALS.recomposicion.hint.toLowerCase()).not.toContain("bajar");
    expect(GOALS.recomposicion.adjust).toBe(0);
  });
  it("los mensajes cuando no se estima son cálidos y sin términos médicos", () => {
    const menor = estimate({ age: 15, heightCm: 160, weightKg: 50, activity: "moderado", goal: "perdida_grasa" });
    const faltan = estimate({ goal: "mantenimiento" });
    for (const e of [menor, faltan]) {
      expect(e.ok).toBe(false);
      if (!e.ok) { expect(e.message.length).toBeGreaterThan(20); expect(e.message.toLowerCase()).not.toMatch(/diagn|enfermedad|tratamiento|peligro/); }
    }
  });
});
