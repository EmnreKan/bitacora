import { create } from "zustand";
import type { LogEntry, MealKey } from "@/store/types";
import { todayISO } from "./utils";

export interface FoodSheetState { date: string; meal: MealKey; planned: boolean; edit?: LogEntry }
interface UI {
  date: string; setDate: (d: string) => void;
  food: FoodSheetState | null; openFood: (s: FoodSheetState) => void; closeFood: () => void;
  sheet: null | "quick" | "water" | "weight" | "supps" | "more"; open: (s: UI["sheet"]) => void;
}
export const useUI = create<UI>((set) => ({
  date: todayISO(), setDate: (date) => set({ date }),
  food: null, openFood: (food) => set({ food, sheet: null }), closeFood: () => set({ food: null }),
  sheet: null, open: (sheet) => set({ sheet }),
}));
