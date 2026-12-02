import { addDays, differenceInCalendarDays, eachMonthOfInterval, eachWeekOfInterval, format, max as maxDate, min as minDate, startOfDay } from "date-fns";
import { Diamond } from "lucide-react";
import type { VersionWorkspace } from "@/lib/queries";
import { TASK_STATUS, MILESTONE_STATUS } from "@/lib/labels";
import { Avatar, EmptyState } from "@/components/ui/primitives";
import { cn, formatDate } from "@/lib/utils";

type Task = VersionWorkspace["tasks"][number];
type Milestone = VersionWorkspace["milestones"][number];

const diamondColor: Record<string, string> = {
  PLANNED: "fill-slate-400 text-slate-500",
  IN_PROGRESS: "fill-sky-500 text-sky-700",
  COMPLETED: "fill-emerald-500 text-emerald-700",
  AT_RISK: "fill-red-500 text-red-700",
};

/**
 * Gantt-style timeline: one row per task (grouped by milestone), bars from
 * start → due date, milestone diamonds at target dates and a "today" line.
 * Pure server-rendered HTML/CSS — no chart library required.
 */
export function Timeline({ tasks, milestones }: { tasks: Task[]; milestones: Milestone[] }) {
  if (tasks.length === 0 && milestones.length === 0) {
    return <EmptyState title="Nothing scheduled yet">Add milestones and tasks to build the delivery timeline.</EmptyState>;
  }
  const today = startOfDay(new Date());
  const dates = [today, ...tasks.flatMap((t) => [t.startDate, t.dueDate]), ...milestones.map((m) => m.targetDate)];
  const start = addDays(startOfDay(minDate(dates)), -3);
  const end = addDays(startOfDay(maxDate(dates)), 4);
  const span = Math.max(1, differenceInCalendarDays(end, start));
  const pct = (d: Date) => (differenceInCalendarDays(startOfDay(d), start) / span) * 100;

  // keep roughly 6–9 labelled ticks whatever the date range
  const weekly = eachWeekOfInterval({ start, end }, { weekStartsOn: 1 }).filter((d) => d >= start);
  const ticks = span <= 63 ? weekly : span <= 126 ? weekly.filter((_, i) => i % 2 === 0) : eachMonthOfInterval({ start, end }).filter((d) => d >= start);

  const groups: { key: string; title: string; milestone?: Milestone; tasks: Task[] }[] = [
    ...milestones.map((m) => ({ key: m.id, title: m.title, milestone: m, tasks: tasks.filter((t) => t.milestoneId === m.id) })),
  ];
  const loose = tasks.filter((t) => !t.milestoneId);
  if (loose.length) groups.push({ key: "none", title: "Other tasks", tasks: loose });

  const todayPct = pct(today);

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <div className="min-w-[760px]">
        {/* header ticks */}
        <div className="grid grid-cols-[260px_1fr] border-b bg-muted/40">
          <div className="px-4 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Task · assignee</div>
          <div className="relative h-10">
            {ticks.map((d) => (
              <span key={d.toISOString()} className="absolute top-1 -translate-x-1/2 text-[11px] whitespace-nowrap text-muted-foreground" style={{ left: `${pct(d)}%` }}>
                {format(d, span <= 126 ? "d MMM" : "MMM yyyy")}
              </span>
            ))}
            <span className="absolute -top-px bottom-0 w-px bg-map-gold" style={{ left: `${todayPct}%` }} aria-hidden />
            <span className="absolute bottom-0 -translate-x-1/2 rounded-t bg-map-gold px-1 text-[10px] font-semibold text-map-charcoal-deep" style={{ left: `${todayPct}%` }}>
              Today
            </span>
          </div>
        </div>

        {groups.map((g) => (
          <div key={g.key} className="border-b last:border-0">
            <div className="grid grid-cols-[260px_1fr] bg-muted/20">
              <div className="flex items-center gap-2 px-4 py-2">
                <Diamond className={cn("size-3.5", g.milestone ? diamondColor[g.milestone.status] : "text-map-stone")} />
                <span className="truncate text-sm font-semibold">{g.title}</span>
              </div>
              <div className="relative">
                {ticks.map((d) => (
                  <span key={d.toISOString()} className="absolute inset-y-0 w-px bg-border/70" style={{ left: `${pct(d)}%` }} aria-hidden />
                ))}
                <span className="absolute inset-y-0 w-px bg-map-gold/70" style={{ left: `${todayPct}%` }} aria-hidden />
                {g.milestone ? (
                  <span
                    className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 whitespace-nowrap"
                    style={{ left: `${pct(g.milestone.targetDate)}%` }}
                    title={`${g.milestone.title}, target ${formatDate(g.milestone.targetDate)} (${MILESTONE_STATUS[g.milestone.status].label})`}
                  >
                    <Diamond className={cn("size-4", diamondColor[g.milestone.status])} />
                    <span className="rounded bg-card/90 px-1 text-[11px] font-medium">{formatDate(g.milestone.targetDate, "d MMM")}</span>
                  </span>
                ) : null}
              </div>
            </div>

            {g.tasks.map((t) => {
              const left = pct(t.startDate);
              const width = Math.max(pct(addDays(t.dueDate, 1)) - left, 1.2);
              const overdue = t.status !== "DONE" && t.dueDate < today;
              return (
                <div key={t.id} className="grid grid-cols-[260px_1fr] hover:bg-muted/30">
                  <div className="flex min-w-0 items-center gap-2 px-4 py-2">
                    {t.assignee ? <Avatar name={t.assignee.name} className="size-6 text-[10px]" /> : <span className="size-6 shrink-0 rounded-full border border-dashed" />}
                    <div className="min-w-0">
                      <p className="truncate text-sm">{t.title}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{t.assignee?.name ?? "Unassigned"}</p>
                    </div>
                  </div>
                  <div className="relative h-12">
                    {ticks.map((d) => (
                      <span key={d.toISOString()} className="absolute inset-y-0 w-px bg-border/50" style={{ left: `${pct(d)}%` }} aria-hidden />
                    ))}
                    <span className="absolute inset-y-0 w-px bg-map-gold/70" style={{ left: `${todayPct}%` }} aria-hidden />
                    <div
                      className={cn(
                        "absolute top-1/2 flex h-6 -translate-y-1/2 items-center overflow-hidden rounded-md px-2 text-[11px] font-medium text-white shadow-sm",
                        TASK_STATUS[t.status].bar,
                        overdue && "ring-2 ring-red-500 ring-offset-1",
                      )}
                      style={{ left: `${left}%`, width: `${width}%` }}
                      title={`${t.title}\n${formatDate(t.startDate)} → ${formatDate(t.dueDate)} · ${TASK_STATUS[t.status].label}${overdue ? " · OVERDUE" : ""}`}
                    >
                      <span className="truncate">{TASK_STATUS[t.status].label}</span>
                    </div>
                  </div>
                </div>
              );
            })}
            {g.tasks.length === 0 ? (
              <p className="px-4 py-2 text-xs text-muted-foreground">No tasks linked to this milestone yet.</p>
            ) : null}
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-4 border-t bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
          {Object.entries(TASK_STATUS).map(([k, s]) => (
            <span key={k} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-sm", s.bar)} /> {s.label}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm ring-2 ring-red-500" /> Overdue
          </span>
          <span className="flex items-center gap-1.5">
            <Diamond className="size-3 fill-slate-400 text-slate-500" /> Milestone target
          </span>
        </div>
      </div>
    </div>
  );
}
