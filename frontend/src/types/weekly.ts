// Weekly plans: 7 day slots, each pointing to an existing daily MealPlan (or empty).

export const DAY_LABELS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"] as const;

export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Monday

export type WeeklyPlanDay = {
  weekID: number;
  day_of_week: number;
  planID: number | null;
};

export type WeeklyPlan = {
  id: number;
  name: string;
  userID: string;
  created_at: string;
  days: WeeklyPlanDay[];
};

export type WeekDraft = {
  name: string;
  // index = day_of_week, value = MealPlan id or null for a free day
  days: (number | null)[];
};

export function createEmptyWeekDraft(): WeekDraft {
  return { name: "", days: Array(7).fill(null) };
}

export function weekDraftFromWeek(week: WeeklyPlan): WeekDraft {
  const days: (number | null)[] = Array(7).fill(null);
  for (const day of week.days) {
    if (day.day_of_week >= 0 && day.day_of_week < 7) {
      days[day.day_of_week] = day.planID;
    }
  }
  return { name: week.name, days };
}
