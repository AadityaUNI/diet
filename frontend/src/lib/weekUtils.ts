import type { FullPlanData } from "@/types/types";
import type { DayIndex, WeekDraft, WeeklyPlan } from "@/types/weekly";
import { weekDraftFromWeek } from "@/types/weekly";

/** Monday-based index for a date (JS getDay() is Sunday-based). */
export function todayIndex(date: Date = new Date()): DayIndex {
  return ((date.getDay() + 6) % 7) as DayIndex;
}

/** Maps each of the 7 days to its saved plan, or null for a free day / deleted plan. */
export function resolveDayPlans(
  week: WeeklyPlan | WeekDraft,
  plans: FullPlanData[],
): (FullPlanData | null)[] {
  const draft = "id" in week ? weekDraftFromWeek(week) : week;
  const byId = new Map(plans.map((plan) => [plan.id, plan]));
  return draft.days.map((planID) => (planID == null ? null : byId.get(planID) ?? null));
}

export type WeekAverages = {
  filledDays: number;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
};

/** Average per planned day; free days are excluded rather than counted as zero. */
export function weekAverages(dayPlans: (FullPlanData | null)[]): WeekAverages {
  const filled = dayPlans.filter((plan): plan is FullPlanData => plan !== null);
  const count = filled.length;
  const avg = (pick: (plan: FullPlanData) => number) =>
    count === 0 ? 0 : filled.reduce((sum, plan) => sum + pick(plan), 0) / count;

  return {
    filledDays: count,
    calories: avg((plan) => plan.total_calories),
    protein: avg((plan) => plan.total_protein),
    carbs: avg((plan) => plan.total_carbs),
    fats: avg((plan) => plan.total_fats),
  };
}

export function planForDay(week: WeeklyPlan, plans: FullPlanData[], day: DayIndex): FullPlanData | null {
  return resolveDayPlans(week, plans)[day];
}

export function planForToday(week: WeeklyPlan, plans: FullPlanData[], date: Date = new Date()): FullPlanData | null {
  return planForDay(week, plans, todayIndex(date));
}

/** Macro chips in the same shape PlanMacroChips expects. */
export function macroChips(values: { calories: number; protein: number; carbs: number; fats: number }) {
  return [
    { label: "Cal", value: values.calories.toFixed(0), color: "text-foreground", chip: "bg-muted" },
    { label: "Protein", value: `${values.protein.toFixed(0)}g`, color: "text-chart-1", chip: "bg-chart-1/12" },
    { label: "Carbs", value: `${values.carbs.toFixed(0)}g`, color: "text-chart-2", chip: "bg-chart-2/12" },
    { label: "Fat", value: `${values.fats.toFixed(0)}g`, color: "text-chart-3", chip: "bg-chart-3/15" },
  ];
}

export function planMacroChips(plan: FullPlanData) {
  return macroChips({
    calories: plan.total_calories,
    protein: plan.total_protein,
    carbs: plan.total_carbs,
    fats: plan.total_fats,
  });
}
