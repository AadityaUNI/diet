import { ChevronDown, PencilLine, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PlanMacroChips } from "@/components/dashboard/saved/planMacroChips";
import { WeekDaySection } from "@/components/dashboard/weekly/weekDaySection";
import { macroChips, resolveDayPlans, todayIndex, weekAverages } from "@/lib/weekUtils";
import { cn } from "@/lib/utils";
import { DAY_LABELS, DAY_LETTERS } from "@/types/weekly";
import type { WeeklyPlan } from "@/types/weekly";
import type { FullPlanData } from "@/types/types";

interface WeekCardProps {
  week: WeeklyPlan;
  plans: FullPlanData[];
  isOpen: boolean;
  onToggleOpen: (id: number) => void;
  isActive: boolean;
  onSetActive: (id: number | null) => void;
  onEditWeek: (week: WeeklyPlan) => void;
  onDeleteWeek: (id: number) => void;
}

export function WeekCard({ week, plans, isOpen, onToggleOpen, isActive, onSetActive, onEditWeek, onDeleteWeek }: WeekCardProps) {
  const dayPlans = resolveDayPlans(week, plans);
  const averages = weekAverages(dayPlans);
  const today = todayIndex();

  return (
    <Card
      className={cn(
        "cursor-pointer bg-muted dark:bg-secondary transition-colors",
        isActive ? "ring-2 ring-primary/50" : isOpen ? "ring-1 ring-border" : "",
      )}
      onClick={() => onToggleOpen(week.id)}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex min-w-0 flex-wrap items-center gap-2">
              <span className="w-full whitespace-normal break-words [overflow-wrap:anywhere] font-outfit text-sm font-semibold leading-snug">{week.name}</span>
              {isActive && (
                <Badge variant="secondary" className="text-[10px] font-semibold">
                  Active Week
                </Badge>
              )}
            </div>
            <span className="text-xs text-muted-foreground">{averages.filledDays}/7 days planned</span>
          </div>
          <ChevronDown size={16} className={cn("mt-1 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
        </div>

        {/* mini week: filled days tinted, today ringed */}
        <div className="mt-3 flex gap-1" aria-hidden>
          {DAY_LETTERS.map((letter, day) => (
            <span
              key={DAY_LABELS[day]}
              className={cn(
                "flex h-6 flex-1 items-center justify-center rounded-md text-[10px] font-semibold",
                dayPlans[day] ? "bg-primary/15 text-primary dark:bg-white/15 dark:text-white" : "bg-background/60 text-muted-foreground/60",
                day === today && "ring-1 ring-primary/60 dark:ring-white/50",
              )}
            >
              {letter}
            </span>
          ))}
        </div>

        {averages.filledDays > 0 && (
          <>
            <PlanMacroChips chips={macroChips(averages)} />
            <p className="mt-1 text-[10px] text-muted-foreground">Average per planned day</p>
          </>
        )}

        {isOpen && (
          <div onClick={(e) => e.stopPropagation()} className="cursor-default">
            <Separator className="my-4" />
            <div className="flex flex-col gap-2">
              {DAY_LABELS.map((label, day) => (
                <WeekDaySection key={label} dayLabel={label} plan={dayPlans[day]} isToday={day === today} />
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Button variant="secondary" size="sm" className="w-full min-w-0 gap-1.5 sm:w-auto" onClick={() => onEditWeek(week)}>
                <PencilLine size={14} />
                Edit
              </Button>
              {isActive ? (
                <Button variant="secondary" size="sm" className="min-w-0 sm:flex-1 sm:basis-0" onClick={() => onSetActive(null)}>
                  Deselect week
                </Button>
              ) : (
                <Button size="sm" className="min-w-0 sm:flex-1 sm:basis-0" onClick={() => onSetActive(week.id)}>
                  Use this Week
                </Button>
              )}
              <Button variant="destructive" size="sm" className="col-span-2 min-w-0 gap-1.5 sm:w-auto" aria-label="Delete week" onClick={() => onDeleteWeek(week.id)}>
                <Trash2 size={14} />
                Delete
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}