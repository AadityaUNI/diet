import { describe, it, expect } from 'vitest';
import { planForToday, resolveDayPlans, todayIndex, weekAverages } from '@/lib/weekUtils';
import type { FullPlanData } from '@/types/types';
import type { WeeklyPlan } from '@/types/weekly';

const plan = (id: number, calories: number, protein = 100): FullPlanData => ({
  id, name: `Plan ${id}`, total_calories: calories, total_protein: protein,
  total_carbs: 200, total_fats: 60, total_fibre: 30, userID: 'u', meals: [],
});

const week: WeeklyPlan = {
  id: 1, name: 'Week', userID: 'u', created_at: '',
  days: [
    { weekID: 1, day_of_week: 0, planID: 10 },
    { weekID: 1, day_of_week: 2, planID: 20 },
    { weekID: 1, day_of_week: 4, planID: 99 }, // plan no longer exists
    { weekID: 1, day_of_week: 6, planID: null },
  ],
};

describe('weekUtils', () => {
  it('maps JS dates to Monday-based day indexes', () => {
    expect(todayIndex(new Date(2026, 10, 30))).toBe(0); // Monday
    expect(todayIndex(new Date(2026, 10, 29))).toBe(6); // Sunday
    expect(todayIndex(new Date(2026, 11, 2))).toBe(2);  // Wednesday
  });

  it('resolves days to plans, with missing rows and deleted plans as null', () => {
    const days = resolveDayPlans(week, [plan(10, 2000), plan(20, 2400)]);
    expect(days.map((day) => day?.id ?? null)).toEqual([10, null, 20, null, null, null, null]);
  });

  it('resolves a draft directly', () => {
    const days = resolveDayPlans({ name: '', days: [null, 10, null, null, null, null, null] }, [plan(10, 2000)]);
    expect(days[1]?.id).toBe(10);
  });

  it('averages only over planned days', () => {
    const averages = weekAverages([plan(10, 2000, 100), null, plan(20, 2400, 140), null, null, null, null]);
    expect(averages).toEqual({ filledDays: 2, calories: 2200, protein: 120, carbs: 200, fats: 60 });
  });

  it('returns zeros for an empty week', () => {
    expect(weekAverages(Array(7).fill(null)).calories).toBe(0);
  });

  it("finds today's plan", () => {
    expect(planForToday(week, [plan(10, 2000)], new Date(2026, 10, 30))?.id).toBe(10);
    expect(planForToday(week, [plan(10, 2000)], new Date(2026, 11, 1))).toBeNull();
  });
});