import type { Metadata } from "next";
import Link from "next/link";
import { FolderSearch, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { listProjects, parseDirectoryFilters } from "@/lib/queries";
import { listCategories } from "@/lib/categories";
import { ProjectFilters } from "@/components/projects/project-filters";
import { ProjectCard, ProjectTable } from "@/components/projects/project-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const filters = parseDirectoryFilters(sp);
  const [rows, tags, categories] = await Promise.all([
    listProjects(filters, viewer.id),
    db.tag.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
    listCategories(),
  ]);
  const view = sp.view === "list" ? "list" : "grid";
  const categoryName = filters.category && categories.find((c) => c.slug === filters.category)?.plural;
  const heading = filters.mine ? `My ${categoryName ? categoryName.toLowerCase() : "projects"}` : categoryName || "All projects";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-map-charcoal-deep">{heading}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} project{rows.length === 1 ? "" : "s"}
            {filters.q ? (
              <>
                {" "}
                matching “<span className="font-medium text-foreground">{filters.q}</span>”
              </>
            ) : null}
            . Click a project to see every version, or launch a tool directly.
          </p>
        </div>
        {can.manageProjects(viewer) ? (
          <Button asChild>
            <Link href="/projects/new">
              <Plus /> New project
            </Link>
          </Button>
        ) : null}
      </div>

      <ProjectFilters tags={tags.map((t) => t.name)} categories={categories.map((c) => ({ slug: c.slug, plural: c.plural }))} />

      {rows.length === 0 ? (
        <EmptyState icon={<FolderSearch />} title="No projects match these filters">
          Try clearing a filter, or ask the MAP Assistant in plain English.
        </EmptyState>
      ) : view === "list" ? (
        <ProjectTable rows={rows} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((p) => (
            <ProjectCard key={p.id} p={p} />
          ))}
        </div>
      )}
    </div>
  );
}
