import { CalendarOff, CalendarRange, PencilLine, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { PlanMacroChips } from "@/components/dashboard/saved/planMacroChips";
import { PlanMealRow } from "@/components/dashboard/saved/planMealRow";
import { planMacroChips } from "@/lib/weekUtils";
import type { FullPlanData } from "@/types/types";

interface DayPreviewProps {
  dayLabel: string;
  isToday: boolean;
  plan: FullPlanData | null;
  onEditPlan: (plan: FullPlanData) => void;
  onEditWeek: () => void;
  onBackToToday: () => void;
}

/** Read-only view of a day in the active week (and the free-day state for any day). */
export function DayPreview({ dayLabel, isToday, plan, onEditPlan, onEditWeek, onBackToToday }: DayPreviewProps) {
  const heading = isToday ? `Today · ${dayLabel}` : dayLabel;
  const backButton = !isToday && (
    <Button variant="secondary" size="sm" className="gap-1.5" onClick={onBackToToday}>
      <Undo2 size={14} />
      Today
    </Button>
  );

  if (!plan) {
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-outfit text-base font-bold">{heading}</h2>
          {backButton}
        </div>
        <Empty className="border border-dashed border-border bg-muted font-[Outfit]">
          <EmptyHeader>
            <EmptyMedia variant="icon" className="bg-muted text-foreground">
              <CalendarOff />
            </EmptyMedia>
            <EmptyTitle>Free day</EmptyTitle>
            <EmptyDescription>No plan is assigned to {dayLabel} in this week.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="secondary" size="sm" className="gap-1.5" onClick={onEditWeek}>
              <CalendarRange size={14} />
              Edit week
            </Button>
          </EmptyContent>
        </Empty>
      </>
    );
  }

  const meals = plan.meals.filter((meal) => !meal.temp_meal);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-outfit text-base font-bold">{heading}</h2>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" className="gap-1.5" onClick={() => onEditPlan(plan)}>
            <PencilLine size={14} />
            Edit plan
          </Button>
          {backButton}
        </div>
      </div>
      <Card className="bg-muted dark:bg-secondary">
        <CardContent className="p-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 break-words font-outfit text-sm font-semibold leading-snug">{plan.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{meals.length} meals · planned</span>
          </div>
          <PlanMacroChips chips={planMacroChips(plan)} />
          <div className="mt-4 flex flex-col gap-3">
            {meals.map((meal, idx) => (
              <PlanMealRow
                key={meal.id}
                name={meal.name}
                totalCalories={meal.total_calories}
                ingredients={meal.meal_items.map((mealItem) => ({
                  name: mealItem.food_item.name,
                  amount: mealItem.amount,
                  cup_serving: mealItem.food_item.cup_serving,
                  whole_serving: mealItem.food_item.whole_serving,
                }))}
                accentIndex={idx}
              />
            ))}
          </div>
        </CardContent>
      </Card>
      {!isToday && (
        <p className="text-center text-xs text-muted-foreground">You can tick meals off on the day itself.</p>
      )}
    </>
  );
}