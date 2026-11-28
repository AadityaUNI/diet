import { CalendarRange, Plus } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { MealSkeleton } from "@/components/dashboard/MealSkeleton";
import { WeekCard } from "@/components/dashboard/weekly/weekCard";
import type { WeeklyPlan } from "@/types/weekly";
import type { FullPlanData } from "@/types/types";

export interface WeeklyTabProps {
  weeks: WeeklyPlan[] | null;
  plans: FullPlanData[];
  loading: boolean;
  expandedWeek: number | null;
  setExpandedWeek: (id: number | null) => void;
  activeWeekID: number | null;
  onSetActive: (id: number | null) => void;
  onCreateWeek: () => void;
  onEditWeek: (week: WeeklyPlan) => void;
  onDeleteWeek: (id: number) => void;
}

export function WeeklyTab({ weeks, plans, loading, expandedWeek, setExpandedWeek, activeWeekID, onSetActive, onCreateWeek, onEditWeek, onDeleteWeek }: WeeklyTabProps) {
  if (loading) {
    return (
      <TabsContent value="weekly" className="flex flex-col gap-4">
        <MealSkeleton />
      </TabsContent>
    );
  }

  if (!weeks || weeks.length === 0) {
    return (
      <TabsContent value="weekly" className="flex flex-col gap-4">
        <Empty className="border border-dashed border-border bg-secondary font-[Outfit]">
          <EmptyHeader>
            <EmptyMedia variant="icon" className="bg-muted text-foreground">
              <CalendarRange />
            </EmptyMedia>
            <EmptyTitle>No weekly plans yet</EmptyTitle>
            <EmptyDescription>
              {plans.length === 0
                ? "Save a daily plan first, then put your plans on the days of a week."
                : "Put your saved daily plans on the days of a week, so each day has its own menu."}
            </EmptyDescription>
          </EmptyHeader>
          {plans.length > 0 && (
            <EmptyContent>
              <Button className="min-h-11 gap-1.5" onClick={onCreateWeek}>
                <Plus size={16} />
                Create a week
              </Button>
            </EmptyContent>
          )}
        </Empty>
      </TabsContent>
    );
  }

  return (
    <TabsContent value="weekly" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-outfit text-base font-bold">Weekly Plans</h2>
          <p className="text-xs text-muted-foreground">Tap to expand</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono text-xs">{weeks.length} {weeks.length === 1 ? "week" : "weeks"}</Badge>
          <Button size="sm" className="gap-1.5" onClick={onCreateWeek}>
            <Plus size={14} />
            New
          </Button>
        </div>
      </div>

      {weeks.map((week) => (
        <WeekCard
          key={week.id}
          week={week}
          plans={plans}
          isOpen={expandedWeek === week.id}
          onToggleOpen={(id) => setExpandedWeek(expandedWeek === id ? null : id)}
          isActive={week.id === activeWeekID}
          onSetActive={onSetActive}
          onEditWeek={onEditWeek}
          onDeleteWeek={onDeleteWeek}
        />
      ))}
    </TabsContent>
  );
}