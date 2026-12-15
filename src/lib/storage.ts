// Capa de almacenamiento: IndexedDB con protecciones para no perder datos.
// - No escribe nada hasta que la lectura inicial terminó bien (evita sobrescribir datos que no se pudieron leer).
// - Si lo guardado está dañado, guarda una copia intacta ("rescate") antes de reparar.
// - Pide almacenamiento persistente al navegador cuando es posible.
import { get as idbGet, set as idbSet, del as idbDel, keys as idbKeys } from "idb-keyval";
import type { PersistStorage, StorageValue } from "zustand/middleware";
import { DATA_VERSION, STORE_KEY } from "@/store/schema";

export const RESCUE_PREFIX = "bitacora-rescate-";
export const PREIMPORT_KEY = "bitacora-antes-de-importar";
/** Copia intacta antes de migrar a una versión nueva de datos (p. ej. bitacora-antes-de-v3). Nunca se sobrescribe. */
export const premigrationKey = (v: number) => `bitacora-antes-de-v${v}`;

type Status = { phase: "loading" | "ready" | "failed"; error?: string };
let status: Status = { phase: "loading" };
let lastRaw: unknown = undefined;
const listeners = new Set<() => void>();
export const storageStatus = () => status;
export const onStorageStatus = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };
function setStatus(s: Status) { status = s; listeners.forEach((f) => f()); }

/** Marca el fin de la lectura inicial. Si falló, la app queda en modo de solo lectura hasta recargar. */
export function finishHydration(error?: unknown) {
  setStatus(error ? { phase: "failed", error: error instanceof Error ? error.message : String(error) } : { phase: "ready" });
}

/** Guarda una copia intacta de lo que había en el almacenamiento antes de repararlo. Devuelve la clave usada. */
export async function saveRescueCopy(reason: string, raw: unknown = lastRaw): Promise<string> {
  const key = RESCUE_PREFIX + new Date().toISOString().replace(/[:.]/g, "-");
  await idbSet(key, JSON.stringify({ app: "bitacora-rescate", reason, savedAt: new Date().toISOString(), raw: typeof raw === "string" ? raw : JSON.stringify(raw) }));
  return key;
}
export async function listRescueCopies(): Promise<string[]> {
  try { return (await idbKeys()).map(String).filter((k) => k.startsWith(RESCUE_PREFIX) || k.startsWith("bitacora-antes-de-v")).sort().reverse(); } catch { return []; }
}
export async function readKey(key: string): Promise<unknown> { return idbGet(key); }
export async function deleteKey(key: string) { await idbDel(key); }
export async function writeKey(key: string, value: unknown) { await idbSet(key, value); }

/** Lectura cruda (sin pasar por el store) para la pantalla de recuperación. */
export async function readRawStore(): Promise<unknown> { return idbGet(STORE_KEY); }

export const persistStorage: PersistStorage<unknown> = {
  getItem: async (name) => {
    const raw = await idbGet(name); // si IndexedDB falla, el error llega a finishHydration y no se escribe nada
    lastRaw = raw;
    if (raw === undefined || raw === null) return null;
    let parsed: unknown = raw;
    if (typeof raw === "string") {
      try { parsed = JSON.parse(raw); }
      catch { const key = await saveRescueCopy("El archivo guardado no era JSON válido."); setPendingNotice({ key, issues: ["Los datos guardados estaban dañados y no se pudieron leer."], removed: 0 }); return null; }
    }
    if (typeof parsed !== "object" || parsed === null) {
      const key = await saveRescueCopy("Los datos guardados no tenían la forma esperada."); setPendingNotice({ key, issues: ["Los datos guardados no tenían la forma esperada."], removed: 0 }); return null;
    }
    const p = parsed as { state?: unknown; version?: unknown };
    const version = typeof p.version === "number" ? p.version : 1;
    if (version > DATA_VERSION) throw new Error(`Tus datos son de una versión más nueva de Bitácora (v${version}). Recarga para actualizar la app.`);
    if (version < DATA_VERSION) { // copia de seguridad antes de migrar; si ya existe (otra pestaña, otro intento) se conserva la primera
      const key = premigrationKey(DATA_VERSION);
      if ((await idbGet(key)) === undefined) await idbSet(key, JSON.stringify({ app: "bitacora-rescate", reason: `Copia automática antes de actualizar tus datos a la versión ${DATA_VERSION}.`, savedAt: new Date().toISOString(), raw: typeof raw === "string" ? raw : JSON.stringify(raw) }));
    }
    return { state: p.state ?? {}, version } as StorageValue<unknown>;
  },
  setItem: async (name, value) => {
    if (status.phase !== "ready") return; // nunca sobrescribir antes de haber leído bien
    await idbSet(name, JSON.stringify(value));
  },
  removeItem: async (name) => { await idbDel(name); },
};

// Aviso de reparación para mostrar en la interfaz (lo llena el arranque).
export interface RecoveryNotice { key: string; issues: string[]; removed: number }
let pendingNotice: RecoveryNotice | null = null;
export const setPendingNotice = (n: RecoveryNotice | null) => { pendingNotice = n; listeners.forEach((f) => f()); };
export const getPendingNotice = () => pendingNotice;

/** Pide al navegador que no borre los datos por falta de espacio. Devuelve el estado final o null si no se puede saber. */
export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persisted) return null;
    if (await navigator.storage.persisted()) return true;
    return navigator.storage.persist ? await navigator.storage.persist() : false;
  } catch { return null; }
}
export async function isPersisted(): Promise<boolean | null> {
  try { return navigator.storage?.persisted ? await navigator.storage.persisted() : null; } catch { return null; }
}
