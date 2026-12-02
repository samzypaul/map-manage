import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addDays, startOfDay } from "date-fns";
import { ListTodo } from "lucide-react";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { TaskStatusSelect } from "@/components/tasks/task-dialogs";
import { TaskStatusBadge } from "@/components/status-badges";
import { Avatar, Card, EmptyState } from "@/components/ui/primitives";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "My tasks" };

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const viewer = await requireViewer();
  if (!can.viewTasks(viewer)) notFound();
  const sp = await searchParams;
  const team = sp.scope === "team";

  const tasks = await db.task.findMany({
    where: { status: { not: "DONE" }, ...(team ? {} : { assigneeId: viewer.id }) },
    orderBy: { dueDate: "asc" },
    include: {
      assignee: { select: { id: true, name: true } },
      milestone: { select: { title: true } },
      version: { select: { id: true, versionNumber: true, projectId: true, project: { select: { title: true } } } },
    },
  });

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
            {tasks.length} open task{tasks.length === 1 ? "" : "s"} across all project versions.
          </p>
        </div>
        <div className="flex rounded-md border bg-card p-0.5 text-sm">
          <Link href="/tasks" className={cn("rounded px-3 py-1.5", !team && "bg-map-charcoal text-white")}>
            Mine
          </Link>
          <Link href="/tasks?scope=team" className={cn("rounded px-3 py-1.5", team && "bg-map-charcoal text-white")}>
            Whole team
          </Link>
        </div>
      </div>

      {tasks.length === 0 ? (
        <EmptyState icon={<ListTodo />} title="No open tasks">
          {team ? "The team has no open tasks." : "Nothing is assigned to you right now."}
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
                {g.items.map((t) => (
                  <div key={t.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/projects/${t.version.projectId}/versions/${t.version.id}?tab=tasks`}
                        className="font-medium hover:underline hover:decoration-map-gold hover:decoration-2"
                      >
                        {t.title}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {t.version.project.title} · {t.version.versionNumber}
                        {t.milestone ? ` · ${t.milestone.title}` : ""}
                      </p>
                    </div>
                    {team && t.assignee ? (
                      <span className="flex items-center gap-2 text-sm">
                        <Avatar name={t.assignee.name} className="size-6 text-[10px]" /> {t.assignee.name}
                      </span>
                    ) : null}
                    <span className={cn("w-28 text-sm whitespace-nowrap", g.tone)}>{formatDate(t.dueDate, "d MMM yyyy")}</span>
                    {can.updateTaskStatus(viewer, { assigneeId: t.assignee?.id ?? null }) ? (
                      <TaskStatusSelect taskId={t.id} status={t.status} />
                    ) : (
                      <TaskStatusBadge status={t.status} />
                    )}
                  </div>
                ))}
              </Card>
            </section>
          ))
      )}
    </div>
  );
}
