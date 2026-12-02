import { differenceInCalendarDays, startOfDay } from "date-fns";
import { AlertTriangle, CalendarClock, CheckCircle2, Flag, Users } from "lucide-react";
import type { VersionWorkspace } from "@/lib/queries";
import { can, type Viewer } from "@/lib/permissions";
import { MilestoneStatusBadge, TaskStatusBadge } from "@/components/status-badges";
import { Avatar, Card, CardContent, CardHeader, CardTitle, EmptyState, Progress } from "@/components/ui/primitives";
import { cn, formatDate } from "@/lib/utils";
import { DeleteButton, MilestoneDialog, TaskCollaborators, TaskDialog, TaskStatusSelect } from "./task-dialogs";
import { Timeline } from "./timeline";

type Person = { id: string; name: string };

function dueLabel(due: Date, done: boolean) {
  if (done) return { text: formatDate(due), tone: "text-muted-foreground" };
  const d = differenceInCalendarDays(startOfDay(due), startOfDay(new Date()));
  if (d < 0) return { text: `${-d}d overdue`, tone: "font-medium text-red-700" };
  if (d === 0) return { text: "Due today", tone: "font-medium text-amber-700" };
  if (d <= 3) return { text: `Due in ${d}d`, tone: "font-medium text-amber-700" };
  return { text: formatDate(due), tone: "text-muted-foreground" };
}

export function TasksPanel({ v, viewer, people }: { v: VersionWorkspace; viewer: Viewer; people: Person[] }) {
  const isAdmin = can.manageTasks(viewer); // admins and members can create tasks and milestones
  const today = startOfDay(new Date());
  const total = v.tasks.length;
  const done = v.tasks.filter((t) => t.status === "DONE").length;
  const overdue = v.tasks.filter((t) => t.status !== "DONE" && t.dueDate < today);
  const nextMilestone = v.milestones.find((m) => m.status !== "COMPLETED");
  const milestoneOpts = v.milestones.map((m) => ({ id: m.id, name: m.title }));

  const workload = new Map<string, { name: string; open: number; inProgress: string[] }>();
  for (const t of v.tasks) {
    if (!t.assignee || t.status === "DONE") continue;
    const w = workload.get(t.assignee.id) ?? { name: t.assignee.name, open: 0, inProgress: [] };
    w.open += 1;
    if (t.status === "IN_PROGRESS" || t.status === "REVIEW") w.inProgress.push(t.title);
    workload.set(t.assignee.id, w);
  }

  return (
    <div className="space-y-6">
      {/* Summary strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <CheckCircle2 className="size-3.5" /> Delivery progress
          </p>
          <p className="mt-1 text-2xl font-semibold">{total ? Math.round((done / total) * 100) : 0}%</p>
          <Progress value={total ? (done / total) * 100 : 0} className="mt-2" />
          <p className="mt-1.5 text-xs text-muted-foreground">
            {done} of {total} tasks done
          </p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <CalendarClock className="size-3.5" /> Open tasks
          </p>
          <p className="mt-1 text-2xl font-semibold">{total - done}</p>
          <p className="mt-1.5 text-xs text-muted-foreground">{v.tasks.filter((t) => t.status === "IN_PROGRESS").length} in progress right now</p>
        </Card>
        <Card className={cn("p-4", overdue.length && "border-red-200 bg-red-50/50")}>
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <AlertTriangle className="size-3.5" /> Overdue
          </p>
          <p className={cn("mt-1 text-2xl font-semibold", overdue.length && "text-red-700")}>{overdue.length}</p>
          <p className="mt-1.5 truncate text-xs text-muted-foreground">{overdue[0] ? `Oldest: ${overdue[0].title}` : "Everything on schedule"}</p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Flag className="size-3.5" /> Next milestone
          </p>
          <p className="mt-1 truncate text-[15px] font-semibold">{nextMilestone?.title ?? "None"}</p>
          <p className="mt-1.5 text-xs text-muted-foreground">{nextMilestone ? `Target ${formatDate(nextMilestone.targetDate)}` : "All milestones complete"}</p>
        </Card>
      </div>

      {/* Milestones */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Milestones</CardTitle>
          {isAdmin ? <MilestoneDialog versionId={v.id} /> : null}
        </CardHeader>
        <CardContent>
          {v.milestones.length === 0 ? (
            <EmptyState title="No milestones yet">{isAdmin ? "Add milestones to group tasks into delivery stages." : "The project owner hasn't set milestones for this version."}</EmptyState>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {v.milestones.map((m) => {
                const mt = v.tasks.filter((t) => t.milestoneId === m.id);
                const md = mt.filter((t) => t.status === "DONE").length;
                const daysLeft = differenceInCalendarDays(startOfDay(m.targetDate), today);
                return (
                  <div key={m.id} className="rounded-lg border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{m.title}</p>
                      <MilestoneStatusBadge status={m.status} className="shrink-0" />
                    </div>
                    {m.description ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.description}</p> : null}
                    <Progress value={mt.length ? (md / mt.length) * 100 : m.status === "COMPLETED" ? 100 : 0} className="mt-3" barClassName={m.status === "AT_RISK" ? "bg-red-500" : m.status === "COMPLETED" ? "bg-emerald-600" : undefined} />
                    <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
                      <span>
                        {md}/{mt.length} tasks
                      </span>
                      <span className={cn(m.status !== "COMPLETED" && daysLeft < 0 && "font-medium text-red-700")}>
                        {formatDate(m.targetDate)}
                        {m.status !== "COMPLETED" ? (daysLeft < 0 ? ` · ${-daysLeft}d late` : ` · ${daysLeft}d left`) : ""}
                      </span>
                    </div>
                    {isAdmin ? (
                      <div className="mt-2 -mb-1 flex justify-end border-t pt-1">
                        <MilestoneDialog versionId={v.id} milestone={m} />
                        <DeleteButton kind="milestone" id={m.id} label={m.title} />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Timeline */}
      <div>
        <h3 className="mb-3 text-base font-semibold text-map-charcoal-deep">Timeline</h3>
        <Timeline tasks={v.tasks} milestones={v.milestones} />
      </div>

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_280px]">
        {/* Task list */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Tasks</CardTitle>
            {isAdmin ? <TaskDialog versionId={v.id} people={people} milestones={milestoneOpts} /> : null}
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {v.tasks.length === 0 ? (
              <div className="px-5 pb-5">
                <EmptyState title="No tasks yet">{isAdmin ? "Create tasks for this version and assign them to the team." : "No tasks have been created for this version."}</EmptyState>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-sm">
                  <thead>
                    <tr className="border-y bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
                      <th className="px-5 py-2.5 font-medium">Task</th>
                      <th className="px-3 py-2.5 font-medium">Assignee</th>
                      <th className="px-3 py-2.5 font-medium">Collaborators</th>
                      <th className="px-3 py-2.5 font-medium">Timeline</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {[...v.tasks]
                      .sort((a, b) => Number(a.status === "DONE") - Number(b.status === "DONE") || +a.dueDate - +b.dueDate)
                      .map((t) => {
                        const due = dueLabel(t.dueDate, t.status === "DONE");
                        const collaboratorIds = t.collaborators.map((c) => c.userId);
                        const onTask = { assigneeId: t.assigneeId, creatorId: t.creatorId, collaboratorIds };
                        const mine = t.assignee?.id === viewer.id || collaboratorIds.includes(viewer.id);
                        const canEdit = can.editTask(viewer, onTask);
                        return (
                          <tr key={t.id} className={cn("border-b last:border-0 align-top", mine && "bg-map-gold-soft/25")}>
                            <td className="px-5 py-3">
                              <p className={cn("font-medium", t.status === "DONE" && "text-muted-foreground line-through decoration-map-stone")}>{t.title}</p>
                              {t.description ? <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{t.description}</p> : null}
                              {t.milestone ? (
                                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                                  <Flag className="size-3" /> {t.milestone.title}
                                </p>
                              ) : null}
                            </td>
                            <td className="px-3 py-3">
                              {t.assignee ? (
                                <span className="flex items-center gap-2">
                                  <Avatar name={t.assignee.name} className="size-6 text-[10px]" />
                                  <span className="whitespace-nowrap">
                                    {t.assignee.name}
                                    {mine ? <span className="text-muted-foreground"> (you)</span> : null}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-muted-foreground">Unassigned</span>
                              )}
                            </td>
                            <td className="px-3 py-3">
                              <TaskCollaborators
                                taskId={t.id}
                                taskTitle={t.title}
                                assigneeId={t.assigneeId}
                                collaborators={t.collaborators.map((c) => c.user)}
                                people={people}
                                canEdit={canEdit}
                                viewerId={viewer.id}
                                canAddUsers={can.manageUsers(viewer)}
                              />
                            </td>
                            <td className="px-3 py-3 text-xs whitespace-nowrap">
                              <p className="text-muted-foreground">
                                {formatDate(t.startDate, "d MMM")} → {formatDate(t.dueDate, "d MMM")}
                              </p>
                              <p className={due.tone}>{due.text}</p>
                            </td>
                            <td className="px-3 py-3">
                              {can.updateTaskStatus(viewer, onTask) ? (
                                <TaskStatusSelect taskId={t.id} status={t.status} />
                              ) : (
                                <TaskStatusBadge status={t.status} />
                              )}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex justify-end">
                                {canEdit ? (
                                  <TaskDialog
                                    versionId={v.id}
                                    people={people}
                                    milestones={milestoneOpts}
                                    task={{
                                      id: t.id,
                                      title: t.title,
                                      description: t.description,
                                      versionId: t.versionId,
                                      assigneeId: t.assigneeId,
                                      collaboratorIds,
                                      milestoneId: t.milestoneId,
                                      status: t.status,
                                      startDate: t.startDate,
                                      dueDate: t.dueDate,
                                    }}
                                  />
                                ) : null}
                                {can.deleteTask(viewer, t) ? <DeleteButton kind="task" id={t.id} label={t.title} /> : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Who is working on what */}
        <Card className="self-start">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="size-4 text-map-stone" /> Who’s working on what
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {workload.size === 0 ? (
              <p className="text-sm text-muted-foreground">No open assigned tasks.</p>
            ) : (
              [...workload.entries()].map(([id, w]) => (
                <div key={id} className="flex gap-3">
                  <Avatar name={w.name} />
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">{w.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {w.open} open task{w.open === 1 ? "" : "s"}
                    </p>
                    {w.inProgress.length ? (
                      <ul className="mt-1 space-y-0.5 text-xs">
                        {w.inProgress.map((title) => (
                          <li key={title} className="truncate">
                            <span className="mr-1 inline-block size-1.5 rounded-full bg-sky-600 align-middle" />
                            {title}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
              ))
            )}
            {!isAdmin ? (
              <p className="border-t pt-3 text-xs text-muted-foreground">You can view tasks here. Admins and researchers or developers create and assign them.</p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
