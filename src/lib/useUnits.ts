import { useStore } from "@/store/store";
import type { WeightUnit, HeightUnit } from "./units";
/** Unidades preferidas (Perfil → Unidades). Solo cambian cómo se muestran y capturan los valores. */
export function useUnits(): { weight: WeightUnit; height: HeightUnit } {
  return useStore((s) => s.settings.profile?.units ?? { weight: "kg", height: "cm" });
}
