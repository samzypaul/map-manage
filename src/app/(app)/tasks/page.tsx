import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addDays, startOfDay } from "date-fns";
import { ListTodo } from "lucide-react";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { listPeople } from "@/lib/queries";
import { DeleteButton, TaskCollaborators, TaskDialog, TaskStatusSelect, type VersionOption } from "@/components/tasks/task-dialogs";
import { TaskStatusBadge } from "@/components/status-badges";
import { Avatar, Card, EmptyState } from "@/components/ui/primitives";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "My tasks" };

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const viewer = await requireViewer();
  if (!can.viewTasks(viewer)) notFound();
  const sp = await searchParams;
  const team = sp.scope === "team";
  const canCreate = can.manageTasks(viewer);

  const [tasks, people, versions] = await Promise.all([
    db.task.findMany({
      where: {
        status: { not: "DONE" },
        ...(team
          ? {}
          : {
              OR: [
                { assigneeId: viewer.id },
                { collaborators: { some: { userId: viewer.id } } },
                { creatorId: viewer.id, assigneeId: null }, // unassigned tasks you created
              ],
            }),
      },
      orderBy: { dueDate: "asc" },
      include: {
        assignee: { select: { id: true, name: true } },
        milestone: { select: { title: true } },
        collaborators: { orderBy: { addedAt: "asc" }, include: { user: { select: { id: true, name: true } } } },
        version: { select: { id: true, versionNumber: true, projectId: true, project: { select: { title: true } } } },
      },
    }),
    listPeople(["ADMIN", "MEMBER"]),
    canCreate
      ? db.projectVersion.findMany({
          where: { project: { status: { not: "ARCHIVED" } } },
          orderBy: [{ project: { title: "asc" } }, { createdAt: "desc" }],
          select: {
            id: true,
            versionNumber: true,
            title: true,
            project: { select: { title: true } },
            milestones: { orderBy: { targetDate: "asc" }, select: { id: true, title: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const versionOptions: VersionOption[] = versions.map((v) => ({
    id: v.id,
    label: `${v.project.title} · ${v.versionNumber} ${v.title}`,
    milestones: v.milestones.map((m) => ({ id: m.id, name: m.title })),
  }));
  const peopleOpts = people.map((p) => ({ id: p.id, name: p.name }));

  const today = startOfDay(new Date());
  const weekEnd = addDays(today, 7);
  const groups = [
    { key: "overdue", title: "Overdue", items: tasks.filter((t) => t.dueDate < today), tone: "text-red-700" },
    { key: "week", title: "Due in the next 7 days", items: tasks.filter((t) => t.dueDate >= today && t.dueDate < weekEnd), tone: "text-amber-700" },
    { key: "later", title: "Later", items: tasks.filter((t) => t.dueDate >= weekEnd), tone: "text-foreground" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-map-charcoal-deep">{team ? "Team tasks" : "My tasks"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {tasks.length} open task{tasks.length === 1 ? "" : "s"}
            {team ? " across the team." : " assigned to you or that you collaborate on."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border bg-card p-0.5 text-sm">
            <Link href="/tasks" className={cn("rounded px-3 py-1.5", !team && "bg-map-charcoal text-white")}>
              Mine
            </Link>
            <Link href="/tasks?scope=team" className={cn("rounded px-3 py-1.5", team && "bg-map-charcoal text-white")}>
              Whole team
            </Link>
          </div>
          {canCreate ? <TaskDialog versionOptions={versionOptions} people={peopleOpts} /> : null}
        </div>
      </div>

      {tasks.length === 0 ? (
        <EmptyState icon={<ListTodo />} title="No open tasks">
          {team ? "The team has no open tasks." : "Nothing is assigned to you right now."}
          {canCreate ? " Use New task to create one and assign it to someone." : ""}
        </EmptyState>
      ) : (
        groups
          .filter((g) => g.items.length)
          .map((g) => (
            <section key={g.key}>
              <h2 className={cn("mb-2 text-sm font-semibold", g.tone)}>
                {g.title} <span className="font-normal text-muted-foreground">({g.items.length})</span>
              </h2>
              <Card className="divide-y">
                {g.items.map((t) => {
                  const collaboratorIds = t.collaborators.map((c) => c.userId);
                  const onTask = { assigneeId: t.assigneeId, creatorId: t.creatorId, collaboratorIds };
                  const canEdit = can.editTask(viewer, onTask);
                  const href = t.version ? `/projects/${t.version.projectId}/versions/${t.version.id}?tab=tasks` : null;
                  return (
                    <div key={t.id} className="flex flex-col gap-2 px-4 py-3 lg:flex-row lg:items-center">
                      <div className="min-w-0 flex-1">
                        {href ? (
                          <Link href={href} className="font-medium hover:underline hover:decoration-map-gold hover:decoration-2">
                            {t.title}
                          </Link>
                        ) : (
                          <p className="font-medium">{t.title}</p>
                        )}
                        <p className="truncate text-xs text-muted-foreground">
                          {t.version ? `${t.version.project.title} · ${t.version.versionNumber}` : "General task"}
                          {t.milestone ? ` · ${t.milestone.title}` : ""}
                        </p>
                        {t.description ? <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{t.description}</p> : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <span className="flex w-40 items-center gap-2 text-sm">
                          {t.assignee ? (
                            <>
                              <Avatar name={t.assignee.name} className="size-6 text-[10px]" />
                              <span className="truncate">
                                {t.assignee.id === viewer.id ? "You" : t.assignee.name}
                              </span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">Unassigned</span>
                          )}
                        </span>
                        <TaskCollaborators
                          taskId={t.id}
                          taskTitle={t.title}
                          assigneeId={t.assigneeId}
                          collaborators={t.collaborators.map((c) => c.user)}
                          people={peopleOpts}
                          canEdit={canEdit}
                          viewerId={viewer.id}
                          canAddUsers={can.manageUsers(viewer)}
                        />
                        <span className={cn("w-24 text-sm whitespace-nowrap", g.tone)}>{formatDate(t.dueDate, "d MMM yyyy")}</span>
                        {can.updateTaskStatus(viewer, onTask) ? (
                          <TaskStatusSelect taskId={t.id} status={t.status} />
                        ) : (
                          <TaskStatusBadge status={t.status} />
                        )}
                        <div className="flex">
                          {canEdit ? (
                            <TaskDialog
                              versionOptions={versionOptions}
                              people={peopleOpts}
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
                      </div>
                    </div>
                  );
                })}
              </Card>
            </section>
          ))
      )}
    </div>
  );
}
