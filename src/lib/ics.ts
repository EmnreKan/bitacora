import type { DataState } from "@/store/types";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** Genera un calendario iCalendar con recordatorios diarios (suplementos, agua y comidas). */
export function buildICS(st: DataState): { text: string; count: number } {
  const now = new Date(); const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const events: { uid: string; time: string; title: string; body: string; days?: number[] }[] = [];
  const r = st.settings.reminders;
  if (r.supplements) for (const s of st.supplements.filter((x) => x.active)) for (const t of s.times) events.push({ uid: `s-${s.id}-${t}`, time: t, title: `Tomar ${s.name}`, body: `${s.dosePerIntake} × ${s.servingLabel}`, days: s.days.length < 7 ? s.days : undefined });
  if (r.water) for (let h = 9; h <= 21; h += 2) events.push({ uid: `w-${h}`, time: `${pad(h)}:00`, title: "Toma agua", body: "Regístralo en Bitácora." });
  if (r.meals) ["Desayuno", "Comida", "Cena"].forEach((m, i) => r.mealTimes[i] && events.push({ uid: `m-${i}`, time: r.mealTimes[i], title: `Hora de ${m.toLowerCase()}`, body: "Come a tus horas y regístralo." }));
  if (r.backup) events.push({ uid: "backup-semanal", time: "10:00", title: "Respaldar Bitácora", body: "Abre Bitácora > Perfil > Respaldo completo y guarda el archivo fuera del teléfono.", days: [0] });
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bitacora//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const e of events) {
    const hm = e.time.replace(":", "");
    lines.push("BEGIN:VEVENT", `UID:${e.uid.replace(/[^a-z0-9-]/gi, "")}-${hm}@bitacora`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${hm}00`, "DURATION:PT10M",
      e.days ? `RRULE:FREQ=WEEKLY;BYDAY=${e.days.map((d) => BYDAY[d]).join(",")}` : "RRULE:FREQ=DAILY",
      `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(e.body)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return { text: lines.join("\r\n") + "\r\n", count: events.length };
}
