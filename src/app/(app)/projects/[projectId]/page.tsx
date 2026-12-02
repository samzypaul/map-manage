import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  FileText,
  ListChecks,
  MessageSquare,
  Pencil,
  Plus,
  ScrollText,
  UserRound,
  Link2,
  FolderGit2,
} from "lucide-react";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { getProject } from "@/lib/queries";
import { formatDate, safeUrl, timeAgo } from "@/lib/utils";
import { Breadcrumbs, Notice } from "@/components/page-header";
import { Markdown } from "@/components/markdown";
import { ApprovalBadge, CategoryBadge, CategoryIcon, ProjectStatusBadge } from "@/components/status-badges";
import { Avatar, Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, Progress } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/projects/[projectId]">): Promise<Metadata> {
  const p = await getProject((await params).projectId);
  return { title: p?.title ?? "Project" };
}

export default async function ProjectPage({ params, searchParams }: PageProps<"/projects/[projectId]">) {
  const viewer = await requireViewer();
  const { projectId } = await params;
  const sp = await searchParams;
  const project = await getProject(projectId);
  if (!project) notFound();

  const latest = project.versions[0];
  const latestTool = safeUrl(latest?.externalUrl);
  const repoUrl = safeUrl(project.githubUrl);
  const isAdmin = can.manageProjects(viewer);
  const showTasks = can.viewTasks(viewer);

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs items={[{ label: "Projects", href: "/projects" }, { label: project.title }]} />
        {sp.created ? <Notice className="mb-4">Project created. Publish its first version so reviewers can see it.</Notice> : null}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="hidden size-14 shrink-0 items-center justify-center rounded-xl bg-map-charcoal text-white sm:inline-flex">
              <CategoryIcon icon={project.category.icon} className="size-7" />
            </span>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-map-charcoal-deep md:text-3xl">{project.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <CategoryBadge category={project.category} />
                <ProjectStatusBadge status={project.status} />
                <span className="text-xs text-muted-foreground">Updated {timeAgo(project.updatedAt)}</span>
              </div>
              <p className="mt-3 max-w-3xl text-[15px] text-muted-foreground">{project.summary}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {repoUrl ? (
              <Button asChild variant="outline">
                <a href={repoUrl} target="_blank" rel="noopener noreferrer">
                  <FolderGit2 /> Code
                </a>
              </Button>
            ) : null}
            {latestTool ? (
              <Button asChild variant="gold">
                <a href={latestTool} target="_blank" rel="noopener noreferrer">
                  Launch latest <ArrowUpRight />
                </a>
              </Button>
            ) : null}
            {isAdmin ? (
              <>
                <Button asChild variant="outline">
                  <Link href={`/projects/${project.id}/edit`}>
                    <Pencil /> Edit project
                  </Link>
                </Button>
                <Button asChild>
                  <Link href={`/projects/${project.id}/versions/new`}>
                    <Plus /> Publish new version
                  </Link>
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Versions</CardTitle>
              <span className="text-sm text-muted-foreground">
                {project.versions.length} total · newest first
              </span>
            </CardHeader>
            <CardContent className="pt-3">
              {project.versions.length === 0 ? (
                <EmptyState title="No versions published yet">
                  {isAdmin ? "Use “Publish new version” to add the first one." : "The project owner hasn't published a version yet."}
                </EmptyState>
              ) : (
                <ol className="relative space-y-3">
                  {project.versions.map((v, i) => {
                    const tool = safeUrl(v.externalUrl);
                    const done = v.tasks.filter((t) => t.status === "DONE").length;
                    return (
                      <li key={v.id} className="relative pl-7">
                        <span
                          aria-hidden
                          className={cn(
                            "absolute top-5 left-1.5 size-3 rounded-full ring-4 ring-card",
                            i === 0 ? "bg-map-gold" : "bg-map-stone",
                          )}
                        />
                        {i < project.versions.length - 1 ? <span aria-hidden className="absolute top-8 bottom-[-14px] left-[11px] w-px bg-border" /> : null}
                        <div className="group rounded-lg border p-4 transition-colors hover:border-map-gold/70 hover:bg-map-gold-soft/20">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0">
                              <Link href={`/projects/${project.id}/versions/${v.id}`} className="inline-flex flex-wrap items-center gap-2">
                                <span className="rounded-md bg-map-charcoal px-2 py-0.5 font-mono text-xs font-semibold text-white">{v.versionNumber}</span>
                                <span className="font-semibold text-map-charcoal-deep group-hover:underline group-hover:decoration-map-gold group-hover:decoration-2">{v.title}</span>
                                {i === 0 ? <Badge variant="gold">Latest</Badge> : null}
                              </Link>
                              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <CalendarDays className="size-3.5" /> {formatDate(v.createdAt)}
                                </span>
                                {tool ? (
                                  <span className="flex items-center gap-1">
                                    <Link2 className="size-3.5" /> Live tool
                                  </span>
                                ) : null}
                                {v.abstractContent ? (
                                  <span className="flex items-center gap-1">
                                    <ScrollText className="size-3.5" /> Abstract
                                  </span>
                                ) : null}
                                {v.documentUrl ? (
                                  <span className="flex items-center gap-1">
                                    <FileText className="size-3.5" /> Document
                                  </span>
                                ) : null}
                                <span className="flex items-center gap-1">
                                  <MessageSquare className="size-3.5" /> {v._count.comments} comment{v._count.comments === 1 ? "" : "s"}
                                </span>
                                {showTasks && v._count.tasks > 0 ? (
                                  <span className="flex items-center gap-1">
                                    <ListChecks className="size-3.5" /> {done}/{v._count.tasks} tasks done
                                  </span>
                                ) : null}
                              </div>
                              {v.decidedBy && v.decidedAt && v.approvalStatus !== "PENDING_REVIEW" ? (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {v.approvalStatus === "APPROVED" ? "Approved" : "Changes requested"} by {v.decidedBy.name} · {formatDate(v.decidedAt)}
                                </p>
                              ) : null}
                              {showTasks && v._count.tasks > 0 ? <Progress value={(done / v._count.tasks) * 100} className="mt-2 h-1.5 max-w-60" /> : null}
                            </div>
                            <div className="flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-end">
                              <ApprovalBadge status={v.approvalStatus} />
                              <div className="flex gap-2">
                                {tool ? (
                                  <Button asChild size="sm" variant="outline">
                                    <a href={tool} target="_blank" rel="noopener noreferrer" aria-label={`Launch ${v.versionNumber}`}>
                                      Launch <ArrowUpRight />
                                    </a>
                                  </Button>
                                ) : null}
                                <Button asChild size="sm">
                                  <Link href={`/projects/${project.id}/versions/${v.id}`}>
                                    Open <ArrowRight />
                                  </Link>
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>

          {project.description ? (
            <Card>
              <CardHeader>
                <CardTitle>About this project</CardTitle>
              </CardHeader>
              <CardContent className="pt-1">
                <Markdown>{project.description}</Markdown>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Team</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {project.leads.map((l) => (
                <div key={l.userId} className="flex items-center gap-3">
                  <Avatar name={l.user.name} />
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-medium">{l.user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {l.roleLabel}
                      {l.user.jobTitle ? ` · ${l.user.jobTitle}` : ""}
                    </p>
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-3 border-t pt-3">
                <span className="inline-flex size-8 items-center justify-center rounded-full bg-muted">
                  <UserRound className="size-4 text-muted-foreground" />
                </span>
                <div className="text-sm">
                  <p className="font-medium">{project.owner.name}</p>
                  <p className="text-xs text-muted-foreground">Project owner</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-sm">
                <dt className="text-muted-foreground">Created</dt>
                <dd>{formatDate(project.createdAt)}</dd>
                <dt className="text-muted-foreground">Last updated</dt>
                <dd>{formatDate(project.updatedAt)}</dd>
                <dt className="text-muted-foreground">Versions</dt>
                <dd>{project.versions.length}</dd>
                <dt className="text-muted-foreground">Short link</dt>
                <dd className="truncate font-mono text-xs leading-5">/projects/{project.slug}</dd>
                <dt className="text-muted-foreground">Code</dt>
                <dd className="min-w-0">
                  {repoUrl ? (
                    <a
                      href={repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate text-xs leading-5 underline decoration-map-gold underline-offset-2 hover:decoration-map-charcoal"
                      title={repoUrl}
                    >
                      {repoUrl.replace(/^https:\/\/(www\.)?/, "")}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">{isAdmin ? "Not set. Add it in Edit project." : "Not set"}</span>
                  )}
                </dd>
              </dl>
              {project.tags.length ? (
                <div className="mt-4 flex flex-wrap gap-1.5 border-t pt-4">
                  {project.tags.map((t) => (
                    <Link key={t.id} href={`/projects?tag=${encodeURIComponent(t.name)}`}>
                      <Badge variant="muted" className="font-normal hover:bg-map-gold-soft hover:text-map-charcoal-deep">
                        {t.name}
                      </Badge>
                    </Link>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
