import type { Metadata } from "next";
import Link from "next/link";
import { subDays } from "date-fns";
import { ArrowRight, ArrowUpRight, CheckCircle2, ClipboardCheck, FolderKanban, ListTodo, MessageSquareText, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { CATEGORY } from "@/lib/labels";
import { ApprovalBadge, CategoryBadge, CATEGORY_ICON, CommentTypeBadge, TaskStatusBadge } from "@/components/status-badges";
import { Avatar, Badge, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { cn, formatDate, safeUrl, timeAgo } from "@/lib/utils";
import type { ProjectCategory } from "@/generated/prisma/enums";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  const viewer = await requireViewer();
  const showTasks = can.viewTasks(viewer);
  const firstName = viewer.name.replace(/^(Prof\.|Dr\.)\s+/, "").split(" ")[0];

  const [activeProjects, pendingAll, pendingMine, approved30, recentProjects, recentComments, myTasks, byCategory] = await Promise.all([
    db.project.count({ where: { status: { not: "ARCHIVED" } } }),
    db.projectVersion.findMany({
      where: { approvalStatus: "PENDING_REVIEW" },
      orderBy: { createdAt: "asc" },
      include: { project: { select: { id: true, title: true, category: true } }, reviewers: { select: { userId: true } } },
    }),
    db.projectVersion.count({ where: { approvalStatus: "PENDING_REVIEW", reviewers: { some: { userId: viewer.id } } } }),
    db.projectVersion.count({ where: { approvalStatus: "APPROVED", decidedAt: { gte: subDays(new Date(), 30) } } }),
    db.project.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { versions: { orderBy: { createdAt: "desc" }, take: 1 } },
    }),
    db.reviewComment.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { author: { select: { name: true } }, version: { select: { id: true, versionNumber: true, project: { select: { id: true, title: true } } } } },
    }),
    showTasks
      ? db.task.findMany({
          where: { assigneeId: viewer.id, status: { not: "DONE" } },
          orderBy: { dueDate: "asc" },
          take: 5,
          include: { version: { select: { id: true, versionNumber: true, projectId: true, project: { select: { title: true } } } } },
        })
      : Promise.resolve([]),
    db.project.groupBy({ by: ["category"], where: { status: { not: "ARCHIVED" } }, _count: { _all: true } }),
  ]);

  const reviewQueue =
    viewer.role === "REVIEWER" ? pendingAll.filter((v) => v.reviewers.some((r) => r.userId === viewer.id)) : pendingAll;
  const queueTitle = viewer.role === "REVIEWER" ? "Awaiting your sign off" : "Versions pending review";
  const catCount = Object.fromEntries(byCategory.map((g) => [g.category, g._count._all])) as Partial<Record<ProjectCategory, number>>;

  const kpis = [
    { label: "Active projects", value: activeProjects, icon: FolderKanban, href: "/projects" },
    {
      label: viewer.role === "REVIEWER" ? "Awaiting your sign off" : "Pending review",
      value: viewer.role === "REVIEWER" ? pendingMine : pendingAll.length,
      icon: ClipboardCheck,
      href: "/reviews",
      highlight: true,
    },
    { label: "Approved (last 30 days)", value: approved30, icon: CheckCircle2, href: "/reviews?scope=decided" },
    showTasks
      ? { label: "Your open tasks", value: myTasks.length, icon: ListTodo, href: "/tasks" }
      : { label: "All pending (team)", value: pendingAll.length, icon: ClipboardCheck, href: "/reviews?scope=all" },
  ];

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-medium text-map-stone">Malaria Atlas Project</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-map-charcoal-deep">Welcome back, {firstName}</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">Every MAP tool, dashboard, paper and abstract, in one place.</p>
        </div>
        <p className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground">
          <Sparkles className="size-4 text-map-gold-deep" /> Tip: press <kbd className="rounded border px-1 font-mono text-xs">Ctrl/⌘ J</kbd> and ask the assistant.
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="group">
            <Card className={cn("h-full p-4 transition-shadow group-hover:shadow-md", k.highlight && k.value > 0 && "border-map-gold bg-map-gold-soft/40")}>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{k.label}</p>
                <k.icon className="size-4 text-map-stone" />
              </div>
              <p className="mt-2 text-3xl font-semibold text-map-charcoal-deep">{k.value}</p>
            </Card>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{queueTitle}</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/reviews">
                  View all <ArrowRight />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="pt-2">
              {reviewQueue.length === 0 ? (
                <EmptyState icon={<CheckCircle2 />} title="You're all caught up">
                  Nothing is waiting for {viewer.role === "REVIEWER" ? "your" : "a"} sign off right now.
                </EmptyState>
              ) : (
                <ul className="divide-y">
                  {reviewQueue.slice(0, 6).map((v) => {
                    const Icon = CATEGORY_ICON[v.project.category];
                    return (
                      <li key={v.id} className="flex items-center gap-3 py-3">
                        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-map-stone-light">
                          <Icon className="size-4 text-map-charcoal" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <Link href={`/projects/${v.project.id}/versions/${v.id}?tab=review`} className="block truncate font-medium hover:underline hover:decoration-map-gold hover:decoration-2">
                            {v.project.title}
                          </Link>
                          <p className="truncate text-xs text-muted-foreground">
                            <span className="font-mono">{v.versionNumber}</span> · {v.title} · submitted {timeAgo(v.createdAt)}
                          </p>
                        </div>
                        {v.reviewers.some((r) => r.userId === viewer.id) ? (
                          <Badge variant="default" className="hidden sm:inline-flex">
                            Assigned to you
                          </Badge>
                        ) : null}
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/projects/${v.project.id}/versions/${v.id}?tab=review`}>Review</Link>
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Recently updated</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/projects">
                  All projects <ArrowRight />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="pt-2">
              <ul className="divide-y">
                {recentProjects.map((p) => {
                  const latest = p.versions[0];
                  const tool = safeUrl(latest?.externalUrl);
                  return (
                    <li key={p.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <Link href={`/projects/${p.id}`} className="block truncate font-medium hover:underline hover:decoration-map-gold hover:decoration-2">
                          {p.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <CategoryBadge category={p.category} />
                          {latest ? <ApprovalBadge status={latest.approvalStatus} /> : null}
                          <span className="text-xs text-muted-foreground">
                            {latest ? `${latest.versionNumber} · ` : ""}
                            {timeAgo(p.updatedAt)}
                          </span>
                        </div>
                      </div>
                      {tool ? (
                        <Button asChild size="sm" variant="gold">
                          <a href={tool} target="_blank" rel="noopener noreferrer">
                            Launch <ArrowUpRight />
                          </a>
                        </Button>
                      ) : latest ? (
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/projects/${p.id}/versions/${latest.id}`}>Open</Link>
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Browse by type</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              {(Object.keys(CATEGORY) as ProjectCategory[]).map((c) => {
                const Icon = CATEGORY_ICON[c];
                return (
                  <Link key={c} href={`/projects?category=${c}`} className="rounded-lg border p-3 transition-colors hover:border-map-gold hover:bg-map-gold-soft/40">
                    <Icon className="size-5 text-map-charcoal" />
                    <p className="mt-2 text-sm font-medium">{CATEGORY[c].plural}</p>
                    <p className="text-xs text-muted-foreground">{catCount[c] ?? 0} active</p>
                  </Link>
                );
              })}
            </CardContent>
          </Card>

          {showTasks ? (
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>Your next tasks</CardTitle>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/tasks">
                    All <ArrowRight />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="pt-2">
                {myTasks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No open tasks assigned to you.</p>
                ) : (
                  <ul className="space-y-3">
                    {myTasks.map((t) => (
                      <li key={t.id}>
                        <Link href={`/projects/${t.version.projectId}/versions/${t.version.id}?tab=tasks`} className="group block">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium group-hover:underline">{t.title}</p>
                            <TaskStatusBadge status={t.status} />
                          </div>
                          <p className={cn("text-xs", t.dueDate < new Date() ? "font-medium text-red-700" : "text-muted-foreground")}>
                            {t.version.project.title} {t.version.versionNumber} · due {formatDate(t.dueDate, "d MMM")}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquareText className="size-4 text-map-stone" /> Latest feedback
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-2">
              <ul className="space-y-4">
                {recentComments.map((c) => (
                  <li key={c.id} className="flex gap-3">
                    <Avatar name={c.author?.name ?? c.externalAuthorName ?? "Google Docs user"} className="size-7 text-[10px]" />
                    <div className="min-w-0 text-sm">
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{c.author?.name ?? c.externalAuthorName ?? "Google Docs user"}</span> on{" "}
                        <Link href={`/projects/${c.version.project.id}/versions/${c.version.id}?tab=review`} className="font-medium text-foreground hover:underline">
                          {c.version.project.title} {c.version.versionNumber}
                        </Link>{" "}
                        · {timeAgo(c.createdAt)}
                      </p>
                      <p className="mt-0.5 line-clamp-2">{c.content}</p>
                      {c.recommendationType !== "COMMENT" ? <CommentTypeBadge type={c.recommendationType} className="mt-1" /> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
