import { supabase } from "@/lib/supabase";
import { SupabaseRequestError } from "@/lib/supabaseError";
import type { WeekDraft, WeeklyPlan } from "@/types/weekly";

function dayRows(weekID: number, draft: WeekDraft) {
  return draft.days.map((planID, day_of_week) => ({ weekID, day_of_week, planID }));
}

export async function getUserWeeks(userID: string): Promise<WeeklyPlan[]>
{
    const { data, error } = await supabase
        .from("WeeklyPlans")
        .select("*, days: WeeklyPlanDays(*)")
        .eq("userID", userID)
        .order("created_at", { ascending: true });

    if (error)
    {
        throw new SupabaseRequestError("Unable to load your weekly plans.", error);
    }

    return (data ?? []) as WeeklyPlan[];
}

export async function createWeek(draft: WeekDraft, userID: string): Promise<number>
{
    const { data, error } = await supabase
        .from("WeeklyPlans")
        .insert({ name: draft.name.trim(), userID })
        .select("id")
        .single();

    if (error || !data)
    {
        throw new SupabaseRequestError("Unable to create this week.", error);
    }

    const { error: daysError } = await supabase
        .from("WeeklyPlanDays")
        .insert(dayRows(data.id, draft));

    if (daysError)
    {
        // don't leave a half-created week behind
        await supabase.from("WeeklyPlans").delete().eq("id", data.id);
        throw new SupabaseRequestError("Unable to save the days of this week.", daysError);
    }

    return data.id;
}

export async function updateWeek(weekID: number, draft: WeekDraft)
{
    const { error } = await supabase
        .from("WeeklyPlans")
        .update({ name: draft.name.trim() })
        .eq("id", weekID);

    if (error)
    {
        throw new SupabaseRequestError("Unable to rename this week.", error);
    }

    const { error: daysError } = await supabase
        .from("WeeklyPlanDays")
        .upsert(dayRows(weekID, draft), { onConflict: "weekID,day_of_week" });

    if (daysError)
    {
        throw new SupabaseRequestError("Unable to save the days of this week.", daysError);
    }
}

export async function deleteWeek(weekID: number, userID: string)
{
    // WeeklyPlanDays cascade; active_weekly_plan_id is set null by the FK
    const { error } = await supabase
        .from("WeeklyPlans")
        .delete()
        .eq("id", weekID)
        .eq("userID", userID);

    if (error)
    {
        throw new SupabaseRequestError("Unable to delete this week.", error);
    }
}

export async function getActiveWeekID(userID: string): Promise<number | null>
{
    const { data, error } = await supabase
        .from("UserProfiles")
        .select("active_weekly_plan_id")
        .eq("id", userID)
        .single();

    if (error)
    {
        throw new SupabaseRequestError("Unable to load your active week.", error);
    }

    return data.active_weekly_plan_id;
}

export async function changeUserActiveWeek(userID: string, weekID: number | null)
{
    const { error } = await supabase
        .from("UserProfiles")
        .update({ active_weekly_plan_id: weekID })
        .eq("id", userID);

    if (error)
    {
        throw new SupabaseRequestError("Unable to change your active week.", error);
    }
}
