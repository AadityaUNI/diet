import { cn } from "@/lib/utils";
import { DAY_LABELS, DAY_LETTERS, type DayIndex } from "@/types/weekly";

interface WeekDayStripProps {
  selected: DayIndex;
  today: DayIndex;
  filledDays: boolean[];
  onSelect: (day: DayIndex) => void;
}

/** Date-of-month for each day of the current (Monday-start) week. */
function datesThisWeek(today: DayIndex) {
  const now = new Date();
  return Array.from({ length: 7 }, (_, day) => {
    const date = new Date(now);
    date.setDate(now.getDate() + (day - today));
    return date.getDate();
  });
}

export function WeekDayStrip({ selected, today, filledDays, onSelect }: WeekDayStripProps) {
  const dates = datesThisWeek(today);

  return (
    <div role="tablist" aria-label="Day of the week" className="grid grid-cols-7 gap-1 rounded-2xl bg-muted p-1 dark:bg-white/10">
      {DAY_LETTERS.map((letter, index) => {
        const day = index as DayIndex;
        const isSelected = day === selected;
        const isToday = day === today;
        return (
          <button
            key={DAY_LABELS[day]}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-label={`${DAY_LABELS[day]}${isToday ? " (today)" : ""}${filledDays[day] ? "" : ", no plan"}`}
            onClick={() => onSelect(day)}
            className={cn(
              "flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-xs transition-colors",
              isSelected
                ? "bg-primary text-primary-foreground shadow-sm dark:bg-white dark:text-black"
                : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
              !isSelected && isToday && "ring-1 ring-primary/60 dark:ring-white/50",
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wide">{letter}</span>
            <span className={cn("font-mono text-sm font-bold leading-none", !isSelected && isToday && "text-foreground")}>
              {dates[day]}
            </span>
            <span
              aria-hidden
              className={cn(
                "h-1 w-1 rounded-full",
                filledDays[day] ? (isSelected ? "bg-current" : "bg-primary dark:bg-white/70") : "bg-transparent",
              )}
            />
          </button>
        );
      })}
    </div>
  );
}