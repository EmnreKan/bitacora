import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, parseISO, addDays, differenceInCalendarDays, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const nfCache = new Map<string, Intl.NumberFormat>();
export function fmt(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  const key = String(decimals);
  let f = nfCache.get(key);
  if (!f) { f = new Intl.NumberFormat("es-MX", { maximumFractionDigits: decimals, minimumFractionDigits: 0 }); nfCache.set(key, f); }
  return f.format(n);
}
export function fmtFixed(n: number | null | undefined, decimals = 1): string {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  return new Intl.NumberFormat("es-MX", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);
}
const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 2 });
export const money = (n: number | null | undefined) => (n === null || n === undefined || !isFinite(n) ? "—" : mxn.format(n));

export const todayISO = () => format(new Date(), "yyyy-MM-dd");
export const nowHM = () => format(new Date(), "HH:mm");
export const shiftDate = (iso: string, days: number) => format(addDays(parseISO(iso), days), "yyyy-MM-dd");
export const daysBetween = (a: string, b: string) => differenceInCalendarDays(parseISO(b), parseISO(a));
export const weekday = (iso: string) => parseISO(iso).getDay();
export const weekStart = (iso: string) => format(startOfWeek(parseISO(iso), { weekStartsOn: 1 }), "yyyy-MM-dd");
export function dateRange(from: string, to: string): string[] {
  const out: string[] = []; let d = from; let guard = 0;
  while (d <= to && guard++ < 800) { out.push(d); d = shiftDate(d, 1); }
  return out;
}
export function dayLabel(iso: string, style: "long" | "short" | "tiny" = "long") {
  const t = todayISO();
  if (style !== "tiny") { if (iso === t) return "Hoy"; if (iso === shiftDate(t, -1)) return "Ayer"; if (iso === shiftDate(t, 1)) return "Mañana"; }
  const d = parseISO(iso);
  if (style === "tiny") return format(d, "d MMM", { locale: es });
  return format(d, style === "long" ? "EEEE d 'de' MMMM" : "EEE d MMM", { locale: es });
}
export const fullDate = (iso: string) => format(parseISO(iso), "EEEE d 'de' MMMM", { locale: es });
export const monthLabel = (iso: string) => format(parseISO(iso), "MMM yyyy", { locale: es });
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Convierte texto capturado por la persona en número. Acepta punto o coma decimal ("2.4", "2,4", ".5", "2.").
 * Devuelve null si el texto está vacío o no es un número completo ("2.4.1", "abc", "1e5").
 */
export function parseDecimal(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().replace(/\s+/g, "");
  if (!s || !/^-?(\d+[.,]?\d*|[.,]\d+)$/.test(s)) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

export function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
export function toCSV(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
