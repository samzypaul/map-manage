import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle, CalendarDays, FolderOpen, ListChecks, MessagesSquare, Pencil, UserRound } from "lucide-react";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { getVersionWorkspace, listPeople } from "@/lib/queries";
import { formatDate } from "@/lib/utils";
import { Breadcrumbs, Notice } from "@/components/page-header";
import { ApprovalBadge, CategoryBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArtifactPanel } from "@/components/versions/artifact-panel";
import { ReviewThread } from "@/components/versions/review-thread";
import { SignoffCard } from "@/components/versions/signoff-card";
import { VersionSwitcher } from "@/components/versions/version-switcher";
import { TasksPanel } from "@/components/tasks/tasks-panel";

export async function generateMetadata({ params }: PageProps<"/projects/[projectId]/versions/[versionId]">): Promise<Metadata> {
  const v = await getVersionWorkspace((await params).versionId);
  return { title: v ? `${v.project.title} ${v.versionNumber}` : "Version" };
}

export default async function VersionPage({ params, searchParams }: PageProps<"/projects/[projectId]/versions/[versionId]">) {
  const viewer = await requireViewer();
  const { projectId, versionId } = await params;
  const sp = await searchParams;
  const v = await getVersionWorkspace(versionId);
  if (!v || (v.projectId !== projectId && v.project.slug !== projectId)) notFound();
  if (v.projectId !== projectId) redirect(`/projects/${v.projectId}/versions/${v.id}`);

  const showTasks = can.viewTasks(viewer);
  const people = showTasks ? await listPeople(["ADMIN", "MEMBER"]) : [];
  const isLatest = v.project.versions[0]?.id === v.id;
  const latest = v.project.versions[0];
  const requested = typeof sp.tab === "string" ? sp.tab : undefined;
  const tab = requested === "review" || (requested === "tasks" && showTasks) ? requested : "artifact";
  const reviewCount = v.comments.reduce((n, c) => n + 1 + c.replies.length, 0);
  const openTasks = v.tasks.filter((t) => t.status !== "DONE").length;

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: "Projects", href: "/projects" },
            { label: v.project.title, href: `/projects/${v.projectId}` },
            { label: v.versionNumber },
          ]}
        />
        {sp.published ? <Notice className="mb-4">Version published and sent for review.</Notice> : null}
        {!isLatest && latest ? (
          <Notice tone="info" className="mb-4 flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>
              You’re viewing an older version.{" "}
              <Link href={`/projects/${v.projectId}/versions/${latest.id}`} className="font-medium underline">
                Go to the latest ({latest.versionNumber})
              </Link>
            </span>
          </Notice>
        ) : null}

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-map-charcoal px-2.5 py-1 font-mono text-sm font-semibold text-white">{v.versionNumber}</span>
              <h1 className="text-2xl font-semibold tracking-tight text-map-charcoal-deep md:text-[28px]">{v.title}</h1>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
              <Link href={`/projects/${v.projectId}`} className="flex items-center gap-1.5 font-medium text-foreground hover:underline">
                <FolderOpen className="size-4 text-map-stone" /> {v.project.title}
              </Link>
              <CategoryBadge category={v.project.category} />
              <ApprovalBadge status={v.approvalStatus} />
              {isLatest ? <Badge variant="gold">Latest</Badge> : null}
              <span className="flex items-center gap-1">
                <CalendarDays className="size-4" /> {formatDate(v.createdAt)}
              </span>
              {v.createdBy ? (
                <span className="flex items-center gap-1">
                  <UserRound className="size-4" /> {v.createdBy.name}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <VersionSwitcher projectId={v.projectId} currentId={v.id} versions={v.project.versions} />
            {can.publishVersions(viewer) ? (
              <Button asChild variant="outline">
                <Link href={`/projects/${v.projectId}/versions/${v.id}/edit`}>
                  <Pencil /> Edit version
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Tabs defaultValue={tab} className="min-w-0">
          <TabsList>
            <TabsTrigger value="artifact">
              <FolderOpen /> Artifact &amp; access
            </TabsTrigger>
            <TabsTrigger value="review">
              <MessagesSquare /> Review &amp; recommendations
              <span className="rounded-full bg-muted px-1.5 text-[11px] leading-5">{reviewCount}</span>
            </TabsTrigger>
            {showTasks ? (
              <TabsTrigger value="tasks">
                <ListChecks /> Tasks &amp; timeline
                <span className="rounded-full bg-muted px-1.5 text-[11px] leading-5">{openTasks}</span>
              </TabsTrigger>
            ) : null}
          </TabsList>
          <TabsContent value="artifact">
            <ArtifactPanel v={v} />
          </TabsContent>
          <TabsContent value="review">
            <ReviewThread v={v} viewer={viewer} />
          </TabsContent>
          {showTasks ? (
            <TabsContent value="tasks">
              <TasksPanel v={v} viewer={viewer} people={people} />
            </TabsContent>
          ) : null}
        </Tabs>

        <aside className="xl:sticky xl:top-20">
          <SignoffCard v={v} viewer={viewer} />
        </aside>
      </div>
    </div>
  );
}
