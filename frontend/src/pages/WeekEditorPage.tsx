import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertCircle, CopyPlus, Save } from "lucide-react";
import { AppHeader } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlanMacroChips } from "@/components/dashboard/saved/planMacroChips";
import { useAuth } from "@/auth/AuthContext";
import { getAllFoodData } from "@/auth/PlanService";
import { createWeek, getUserWeeks, updateWeek } from "@/auth/WeekService";
import { macroChips, resolveDayPlans, todayIndex, weekAverages } from "@/lib/weekUtils";
import { cn } from "@/lib/utils";
import { createEmptyWeekDraft, DAY_LABELS, weekDraftFromWeek, type WeekDraft } from "@/types/weekly";

const NO_PLAN = "none";

export default function WeekEditorPage() {
  const navigate = useNavigate();
  const { weekId } = useParams();
  const { user } = useAuth();
  const isEditMode = weekId !== undefined;
  // null until the user edits; until then the draft is derived from the loaded week
  const [editedDraft, setEditedDraft] = useState<WeekDraft | null>(null);

  const plansQuery = useQuery({
    queryKey: ["plans", user?.id],
    queryFn: () => getAllFoodData(user!.id),
    enabled: !!user?.id,
  });

  const weeksQuery = useQuery({
    queryKey: ["weeks", user?.id],
    queryFn: () => getUserWeeks(user!.id),
    enabled: !!user?.id && isEditMode,
  });

  const existingWeek = isEditMode ? weeksQuery.data?.find((week) => week.id === Number(weekId)) : undefined;

  const draft = editedDraft ?? (existingWeek ? weekDraftFromWeek(existingWeek) : createEmptyWeekDraft());
  const setDraft = (update: (current: WeekDraft) => WeekDraft) => setEditedDraft(update(draft));

  const plans = useMemo(() => plansQuery.data ?? [], [plansQuery.data]);
  const dayPlans = resolveDayPlans(draft, plans);
  const averages = weekAverages(dayPlans);
  const today = todayIndex();

  const planItems = useMemo(() => [
    { value: NO_PLAN, label: "No plan (free day)" },
    ...plans.map((plan) => ({ value: String(plan.id), label: plan.name })),
  ], [plans]);

  const setDay = (day: number, planID: number | null) =>
    setDraft((current) => ({ ...current, days: current.days.map((value, index) => (index === day ? planID : value)) }));

  const firstFilled = draft.days.find((planID) => planID !== null) ?? null;
  const hasEmptyDays = draft.days.some((planID) => planID === null);

  const fillEmptyDays = () => {
    if (firstFilled === null) return;
    setDraft((current) => ({ ...current, days: current.days.map((planID) => planID ?? firstFilled) }));
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!draft.name.trim()) throw new Error("Give your week a name.");
      if (draft.days.every((planID) => planID === null)) throw new Error("Pick a plan for at least one day.");
      if (isEditMode) await updateWeek(Number(weekId), draft);
      else await createWeek(draft, user!.id);
    },
    onSuccess: () => navigate("/"),
  });

  const loading = plansQuery.isLoading || (isEditMode && weeksQuery.isLoading);
  const loadError = plansQuery.error ?? weeksQuery.error ?? (isEditMode && weeksQuery.isSuccess && !existingWeek ? new Error("This week could not be found.") : null);
  const firstFilledName = firstFilled !== null ? plans.find((plan) => plan.id === firstFilled)?.name : undefined;

  return (
    <div className="min-h-screen bg-transparent text-foreground" style={{ fontFamily: "Inter, sans-serif" }}>
      <AppHeader loading={false} />

      <main className="mx-auto max-w-lg px-4 pb-48 lg:max-w-2xl">
        <div className="mb-5 mt-2">
          <h1 className="font-outfit text-xl font-bold">{isEditMode ? "Edit week" : "New week"}</h1>
          <p className="text-sm text-muted-foreground">Choose one of your saved daily plans for each day.</p>
        </div>

        {loadError ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/25 bg-destructive/5 px-5 py-8 text-center">
            <AlertCircle className="text-destructive" size={24} />
            <p className="text-sm text-destructive">{loadError instanceof Error ? loadError.message : "Unable to load your plans."}</p>
            <Button variant="secondary" onClick={() => navigate("/")}>Back to dashboard</Button>
          </div>
        ) : loading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-10 w-full" />
            {DAY_LABELS.map((label) => <Skeleton key={label} className="h-14 w-full" />)}
          </div>
        ) : plans.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted px-5 py-8 text-center">
            <p className="text-sm text-muted-foreground">You don't have any saved daily plans yet. Create or generate one first.</p>
            <Button variant="secondary" onClick={() => navigate("/")}>Back to dashboard</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="week-name">Week name</Label>
              <Input
                id="week-name"
                placeholder="e.g. Cutting week"
                value={draft.name}
                maxLength={80}
                onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              />
            </div>

            <Card className="bg-muted dark:bg-secondary">
              <CardContent className="flex flex-col gap-1 p-2 sm:p-3">
                {DAY_LABELS.map((label, day) => {
                  const plan = dayPlans[day];
                  return (
                    <div
                      key={label}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-2 py-2",
                        day === today && "bg-background/60 dark:bg-white/5",
                      )}
                    >
                      <div className="w-12 shrink-0">
                        <span className="block font-mono text-xs font-bold uppercase">{label.slice(0, 3)}</span>
                        {day === today && <span className="text-[10px] text-primary dark:text-white/70">Today</span>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Select
                          items={planItems}
                          value={draft.days[day] === null ? NO_PLAN : String(draft.days[day])}
                          onValueChange={(value) => setDay(day, value === NO_PLAN || value == null ? null : Number(value))}
                        >
                          <SelectTrigger className="h-10 w-full min-w-0" aria-label={`Plan for ${label}`}>
                            <SelectValue className={cn("truncate", !plan && "text-muted-foreground")} />
                          </SelectTrigger>
                          <SelectContent>
                            {planItems.map((item) => (
                              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <span className="w-16 shrink-0 text-right font-mono text-xs text-muted-foreground">
                        {plan ? `${plan.total_calories.toFixed(0)} kcal` : "—"}
                      </span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {hasEmptyDays && firstFilled !== null && (
              <Button variant="secondary" className="min-h-11 gap-1.5 self-start" onClick={fillEmptyDays}>
                <CopyPlus size={16} />
                <span className="min-w-0 truncate">Fill empty days with {firstFilledName ?? "first plan"}</span>
              </Button>
            )}
          </div>
        )}
      </main>

      {!loading && !loadError && plans.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-lg flex-col gap-3 px-4 py-3 lg:max-w-2xl">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{averages.filledDays}/7 days planned · average per day</p>
                {averages.filledDays > 0 ? <PlanMacroChips chips={macroChips(averages)} /> : <p className="mt-1 text-sm text-muted-foreground">No days picked yet</p>}
              </div>
            </div>
            {saveMutation.error instanceof Error && (
              <p className="text-sm text-destructive">{saveMutation.error.message}</p>
            )}
            <div className="flex gap-2">
              <Button variant="outline" className="min-h-11 flex-1" onClick={() => navigate(-1)}>Cancel</Button>
              <Button className="min-h-11 flex-1 gap-1.5" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                <Save size={16} />
                {saveMutation.isPending ? "Saving…" : isEditMode ? "Save week" : "Create week"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}