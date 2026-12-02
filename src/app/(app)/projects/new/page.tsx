import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { listPeople } from "@/lib/queries";
import { listCategories } from "@/lib/categories";
import { createProject } from "@/actions/projects";
import { Breadcrumbs } from "@/components/page-header";
import { ProjectForm } from "@/components/projects/project-form";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  const viewer = await requireViewer();
  if (!can.manageProjects(viewer)) notFound();
  const [people, categories] = await Promise.all([listPeople(["ADMIN", "MEMBER"]), listCategories()]);

  return (
    <div className="mx-auto max-w-4xl">
      <Breadcrumbs items={[{ label: "Projects", href: "/projects" }, { label: "New project" }]} />
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-map-charcoal-deep">New project</h1>
      <p className="mb-6 text-sm text-muted-foreground">Create the project once; then publish versions (tool links, abstracts, documents) for review.</p>
      <ProjectForm
        action={createProject}
        people={people}
        categories={categories}
        canManageCategories={can.manageCategories(viewer)}
        submitLabel="Create project"
        cancelHref="/projects"
      />
    </div>
  );
}
