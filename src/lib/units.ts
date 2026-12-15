// Unidades de medida para mostrar y capturar. Internamente TODO se guarda en kg y cm (los respaldos no cambian).
import { fmtFixed } from "./utils";

export type WeightUnit = "kg" | "lb";
export type HeightUnit = "cm" | "ftin";
export const LB_PER_KG = 2.2046226218;

export const kgToLb = (kg: number) => kg * LB_PER_KG;
export const lbToKg = (lb: number) => lb / LB_PER_KG;
/** Peso en la unidad elegida, redondeado a 1 decimal. */
export const weightIn = (kg: number, u: WeightUnit) => Math.round((u === "lb" ? kgToLb(kg) : kg) * 10) / 10;
export const weightToKg = (v: number, u: WeightUnit) => (u === "lb" ? lbToKg(v) : v);
export const fmtWeight = (kg: number, u: WeightUnit) => `${fmtFixed(weightIn(kg, u), 1)} ${u}`;

export function cmToFtIn(cm: number) {
  const totalIn = cm / 2.54; let ft = Math.floor(totalIn / 12); let inch = Math.round(totalIn - ft * 12);
  if (inch === 12) { ft += 1; inch = 0; }
  return { ft, inch };
}
export const ftInToCm = (ft: number, inch: number) => Math.round((ft * 12 + inch) * 2.54 * 10) / 10;
export const fmtHeight = (cm: number, u: HeightUnit) => { if (u === "cm") return `${fmtFixed(cm, 0)} cm`; const { ft, inch } = cmToFtIn(cm); return `${ft} ft ${inch} in`; };
