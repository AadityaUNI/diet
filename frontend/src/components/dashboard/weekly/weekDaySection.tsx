import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PlanMealRow } from "@/components/dashboard/saved/planMealRow";
import { cn } from "@/lib/utils";
import type { FullPlanData } from "@/types/types";

interface WeekDaySectionProps {
  dayLabel: string;
  plan: FullPlanData | null;
  isToday: boolean;
}

/** One day inside an expanded week. Open by default; collapses independently. */
export function WeekDaySection({ dayLabel, plan, isToday }: WeekDaySectionProps) {
  const [open, setOpen] = useState(true);
  const meals = plan?.meals.filter((meal) => !meal.temp_meal) ?? [];

  return (
    <section className={cn("rounded-2xl border border-border/60 bg-background/50 dark:bg-white/[0.03]", isToday && "border-primary/40")}>
      <button
        type="button"
        aria-expanded={open}
        disabled={!plan}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left disabled:cursor-default"
      >
        <span className="w-9 shrink-0 font-mono text-xs font-bold uppercase text-muted-foreground">{dayLabel.slice(0, 3)}</span>
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-[13px] font-semibold", !plan && "font-normal italic text-muted-foreground")}>
            {plan ? plan.name : "No plan, free day"}
          </span>
        </span>
        {isToday && <Badge variant="secondary" className="shrink-0 text-[10px] font-semibold">Today</Badge>}
        {plan && (
          <>
            <span className="shrink-0 font-mono text-xs font-semibold text-muted-foreground">{plan.total_calories.toFixed(0)} kcal</span>
            <ChevronDown size={16} className={cn("shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
          </>
        )}
      </button>

      {plan && open && (
        <div className="flex flex-col gap-2 px-3 pb-3">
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
      )}
    </section>
  );
}