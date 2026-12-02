import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { getProject, listPeople } from "@/lib/queries";
import { listCategories } from "@/lib/categories";
import { updateProject } from "@/actions/projects";
import { Breadcrumbs } from "@/components/page-header";
import { ProjectForm } from "@/components/projects/project-form";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({ params }: PageProps<"/projects/[projectId]/edit">) {
  const viewer = await requireViewer();
  if (!can.manageProjects(viewer)) notFound();
  const project = await getProject((await params).projectId);
  if (!project) notFound();
  const [people, categories] = await Promise.all([listPeople(["ADMIN", "MEMBER"]), listCategories()]);

  return (
    <div className="mx-auto max-w-4xl">
      <Breadcrumbs
        items={[
          { label: "Projects", href: "/projects" },
          { label: project.title, href: `/projects/${project.id}` },
          { label: "Edit" },
        ]}
      />
      <h1 className="mb-6 text-2xl font-semibold tracking-tight text-map-charcoal-deep">Edit project</h1>
      <ProjectForm
        action={updateProject.bind(null, project.id)}
        people={people}
        categories={categories}
        canManageCategories={can.manageCategories(viewer)}
        submitLabel="Save changes"
        cancelHref={`/projects/${project.id}`}
        defaults={{
          title: project.title,
          summary: project.summary,
          description: project.description,
          categoryId: project.categoryId,
          githubUrl: project.githubUrl ?? "",
          status: project.status,
          tags: project.tags.map((t) => t.name).join(", "),
          leads: project.leads.map((l) => ({ userId: l.userId, roleLabel: l.roleLabel })),
        }}
      />
    </div>
  );
}
