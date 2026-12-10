// Acciones de respaldo que tocan la interfaz (descarga, deshacer importación).
import { useStore } from "@/store/store";
import { backupJSON, pickData, validateData } from "@/store/schema";
import type { DataState } from "@/store/types";
import { download, todayISO } from "./utils";
import { PREIMPORT_KEY, deleteKey, readKey } from "./storage";
import { toast } from "@/components/ui";

/** Descarga un respaldo completo y anota la fecha (apaga el recordatorio semanal). */
export function exportBackup() {
  const st = useStore.getState(); const now = new Date().toISOString();
  download(`bitacora-respaldo-${todayISO()}.json`, backupJSON(pickData(st as unknown as Record<string, unknown>), now), "application/json");
  st.updateSettings({ lastBackupAt: now, backupSnoozeUntil: undefined });
  toast("Respaldo descargado. Guárdalo fuera del teléfono (correo, nube o computadora).");
}

/** Regresa los datos a como estaban justo antes de la última importación. */
export async function undoImport() {
  const raw = await readKey(PREIMPORT_KEY);
  try {
    const { data } = JSON.parse(String(raw)) as { data: DataState };
    if (validateData(data).length) throw new Error();
    useStore.getState().replaceData(data); await deleteKey(PREIMPORT_KEY); toast("Importación deshecha.");
  } catch { toast("No se encontró la copia previa a la importación.", "warn"); }
}
