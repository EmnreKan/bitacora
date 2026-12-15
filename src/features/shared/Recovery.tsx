// Protección y recuperación: error global, datos dañados, copias de rescate, almacenamiento persistente y aviso de respaldo.
// La pantalla de recuperación no depende del store: lee y escribe IndexedDB directamente para funcionar aunque la app esté rota.
import * as React from "react";
import { AlertTriangle, Download, LifeBuoy, RefreshCw, ShieldCheck, ShieldAlert, Upload } from "lucide-react";
import { useStore } from "@/store/store";
import { backupDue, daysSinceBackup } from "@/store/calc";
import { BackupError, DATA_VERSION, STORE_KEY, migrateData, parseBackup, repairData } from "@/store/schema";
import { getPendingNotice, isPersisted, listRescueCopies, onStorageStatus, readKey, readRawStore, requestPersistence, saveRescueCopy, setPendingNotice, storageStatus, writeKey } from "@/lib/storage";
import { exportBackup } from "@/lib/backup";
import { download, shiftDate, todayISO } from "@/lib/utils";
import { Button, toast } from "@/components/ui";

const btn = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-[14px] font-medium";

/** Descarga lo que haya en el almacenamiento tal cual, sin validar (copia de emergencia). */
async function downloadRaw() {
  const raw = await readRawStore();
  download(`bitacora-emergencia-${todayISO()}.json`, typeof raw === "string" ? raw : JSON.stringify(raw ?? null), "application/json");
}
/** Repara lo guardado: copia intacta → migración → reparación → escritura. Luego recarga. */
async function repairStored() {
  const raw = await readRawStore();
  await saveRescueCopy("Reparación manual desde la pantalla de recuperación.", raw);
  let parsed: { state?: unknown; version?: number } = {};
  try { parsed = typeof raw === "string" ? JSON.parse(raw) : (raw as typeof parsed) ?? {}; } catch { parsed = {}; }
  let state: unknown = parsed.state ?? {};
  try { state = migrateData(state, typeof parsed.version === "number" ? parsed.version : 1); } catch { /* versión futura: se repara lo que se pueda */ }
  const { data } = repairData(state);
  await writeKey(STORE_KEY, JSON.stringify({ state: data, version: DATA_VERSION }));
  location.reload();
}
/** Reemplaza lo guardado por un respaldo válido (se guarda antes una copia de lo actual). */
async function restoreFromFile(f: File) {
  const parsed = parseBackup(await f.text());
  await saveRescueCopy("Copia previa a restaurar un respaldo desde la pantalla de recuperación.", await readRawStore());
  const { data } = repairData(parsed.data);
  await writeKey(STORE_KEY, JSON.stringify({ state: { ...data, settings: { ...data.settings, onboarded: true } }, version: DATA_VERSION }));
  location.reload();
}

export function RecoveryScreen({ error }: { error?: string }) {
  const fileRef = React.useRef<HTMLInputElement>(null); const [msg, setMsg] = React.useState<string | null>(null); const [busy, setBusy] = React.useState(false);
  const run = async (f: () => Promise<void>) => { setBusy(true); setMsg(null); try { await f(); } catch (e) { setMsg(e instanceof BackupError ? `${e.message} ${e.details.slice(0, 3).join(" · ")}` : (e as Error).message || "No se pudo completar."); } finally { setBusy(false); } };
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-warn/15 text-warn"><LifeBuoy size={24} /></div>
      <h1 className="text-[24px] font-semibold tracking-tight">Algo salió mal</h1>
      <p className="mt-2 text-[14.5px] text-muted">Tus datos no se borraron. Primero descarga una copia de emergencia; después prueba recargar o reparar.</p>
      {error && <p className="mt-3 break-words rounded-xl border border-line bg-raised p-3 text-[12.5px] text-muted">Detalle técnico: {error}</p>}
      <div className="mt-6 grid gap-2">
        <button className={`${btn} bg-primary text-on-primary`} disabled={busy} onClick={() => run(downloadRaw)}><Download size={17} />Descargar copia de emergencia</button>
        <button className={`${btn} border border-line bg-raised`} disabled={busy} onClick={() => location.reload()}><RefreshCw size={17} />Recargar</button>
        <button className={`${btn} border border-line bg-raised`} disabled={busy} onClick={() => run(repairStored)}><ShieldCheck size={17} />Reparar mis datos</button>
        <button className={`${btn} border border-line bg-raised`} disabled={busy} onClick={() => fileRef.current?.click()}><Upload size={17} />Restaurar desde un respaldo</button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void run(() => restoreFromFile(f)); }} />
      </div>
      <p className="mt-4 text-[12.5px] text-muted">«Reparar» conserva todo lo válido y aparta lo dañado en una copia dentro del teléfono; no inventa datos. «Restaurar» guarda antes una copia de lo que hay ahora.</p>
      {msg && <p role="alert" className="mt-3 text-[13px] text-danger">{msg}</p>}
    </div>
  );
}

/** Protección global: si cualquier parte de la app falla al dibujarse, muestra la pantalla de recuperación. */
export class RootBoundary extends React.Component<{ children: React.ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { console.error("Bitácora:", err); }
  render() { return this.state.err ? <RecoveryScreen error={this.state.err.message} /> : this.props.children; }
}

/** Si la lectura inicial del almacenamiento falla, no se dibuja la app (no hay riesgo de sobrescribir). */
export function useStorageStatus() { return React.useSyncExternalStore(onStorageStatus, storageStatus); }
function usePendingNotice() { return React.useSyncExternalStore(onStorageStatus, getPendingNotice); }

/** Aviso cuando al abrir la app se repararon datos dañados. */
export function RecoveryBanner() {
  const n = usePendingNotice(); const [open, setOpen] = React.useState(false);
  if (!n) return null;
  const save = async () => { const v = await readKey(n.key); download(`${n.key}.json`, String(v), "application/json"); };
  return (
    <div role="status" className="border-b border-warn/40 bg-warn/10 px-4 py-2 text-[13px] text-ink">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-4">
        <p className="flex w-full items-start gap-2 pt-1 sm:w-auto sm:flex-1"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn" /><span>Encontramos datos dañados y los reparamos{n.removed ? `: ${n.removed} ${n.removed === 1 ? "registro quedó apartado" : "registros quedaron apartados"}` : ""}. Guardamos una copia intacta.</span></p>
        <button className="min-h-[44px] font-semibold underline underline-offset-2" onClick={() => void save()}>Descargar copia</button>
        <button className="min-h-[44px] font-semibold underline underline-offset-2" onClick={() => setOpen((o) => !o)}>{open ? "Ocultar" : "Detalles"}</button>
        <button className="min-h-[44px] px-2 text-muted" onClick={() => setPendingNotice(null)} aria-label="Cerrar aviso">Cerrar</button>
      </div>
      {open && <ul className="mx-auto mt-1 max-w-[1180px] list-disc pl-8 text-[12.5px] text-muted">{n.issues.slice(0, 10).map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul>}
    </div>
  );
}

/** Recordatorio semanal de respaldo (solo con datos reales). */
export function BackupBanner() {
  const st = useStore(); if (!backupDue(st)) return null;
  const days = daysSinceBackup(st);
  return (
    <div role="status" className="border-b border-water/30 bg-water/10 px-4 py-1 text-[13px] text-ink">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-3">
        <span className="w-full pt-2 sm:w-auto sm:flex-1 sm:py-2">{st.settings.lastBackupAt ? `Han pasado ${days} días desde tu último respaldo.` : "Aún no tienes un respaldo de tus datos."} Tus datos solo viven en este teléfono.</span>
        <button className="min-h-[44px] font-semibold underline underline-offset-2" onClick={exportBackup}>Descargar respaldo</button>
        <button className="min-h-[44px] px-2 text-muted" onClick={() => st.updateSettings({ backupSnoozeUntil: shiftDate(todayISO(), 7) })}>En una semana</button>
      </div>
    </div>
  );
}

/** Estado del almacenamiento persistente en Perfil. */
export function StorageStatus() {
  const [p, setP] = React.useState<boolean | null | "…">("…");
  React.useEffect(() => { void isPersisted().then(setP); }, []);
  const ask = async () => { const r = await requestPersistence(); setP(r); toast(r ? "El navegador protegerá tus datos." : "El navegador no concedió la protección. Instala la app y haz respaldos.", r ? "ok" : "warn"); };
  if (p === "…") return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3">
      {p ? <ShieldCheck size={18} className="text-primary-ink" /> : <ShieldAlert size={18} className="text-warn" />}
      <p className="min-w-0 flex-1 text-[13px]">{p === null ? "Este navegador no informa si protege tus datos." : p ? "Almacenamiento protegido: el navegador no borrará tus datos por falta de espacio." : "Almacenamiento sin protección: el navegador podría borrar tus datos si le falta espacio."}</p>
      {p === false && <Button size="sm" onClick={() => void ask()}>Proteger</Button>}
    </div>
  );
}

/** Copias de rescate guardadas en el teléfono (se crean antes de reparar o restaurar). */
export function RescueCopies() {
  const [keys, setKeys] = React.useState<string[]>([]);
  React.useEffect(() => { void listRescueCopies().then(setKeys); }, []);
  if (!keys.length) return null;
  const save = async (k: string) => { const v = await readKey(k); download(`${k}.json`, String(v), "application/json"); };
  return (
    <div className="mt-3 rounded-2xl border border-line p-3">
      <p className="text-[13px] font-medium">Copias de rescate</p>
      <p className="text-[12px] text-muted">Se guardan antes de reparar o restaurar datos. Contienen los datos originales tal como estaban.</p>
      <ul className="mt-2 space-y-1">{keys.slice(0, 5).map((k) => <li key={k} className="flex items-center justify-between gap-2 text-[12.5px]"><span className="truncate num">{k.startsWith("bitacora-antes-de-v") ? `Antes de actualizar a la versión ${k.slice(19)}` : k.replace("bitacora-rescate-", "")}</span><Button size="sm" variant="ghost" onClick={() => void save(k)}><Download size={15} />Descargar</Button></li>)}</ul>
    </div>
  );
}
