import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { getProject, listPeople } from "@/lib/queries";
import { createVersion } from "@/actions/projects";
import { Breadcrumbs } from "@/components/page-header";
import { VersionForm } from "@/components/projects/version-form";

export const metadata: Metadata = { title: "Publish version" };

function suggestNext(v?: string) {
  const m = v?.match(/^v?(\d+)(?:\.(\d+))?/i);
  if (!m) return "v1.0";
  return `v${m[1]}.${Number(m[2] ?? 0) + 1}`;
}

export default async function NewVersionPage({ params }: PageProps<"/projects/[projectId]/versions/new">) {
  const viewer = await requireViewer();
  if (!can.publishVersions(viewer)) notFound();
  const project = await getProject((await params).projectId);
  if (!project) notFound();
  const reviewers = await listPeople(["REVIEWER", "ADMIN"]);
  const prev = project.versions[0];

  return (
    <div className="mx-auto max-w-4xl">
      <Breadcrumbs
        items={[
          { label: "Projects", href: "/projects" },
          { label: project.title, href: `/projects/${project.id}` },
          { label: "Publish version" },
        ]}
      />
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-map-charcoal-deep">Publish a new version</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        New versions start as <strong>Pending review</strong>. Selected reviewers will see it in their queue.
      </p>
      <VersionForm
        action={createVersion.bind(null, project.id)}
        reviewers={reviewers}
        submitLabel="Publish for review"
        cancelHref={`/projects/${project.id}`}
        defaults={{
          versionNumber: suggestNext(prev?.versionNumber),
          externalUrl: prev?.externalUrl ?? "",
          documentUrl: "",
          reviewerIds: [],
        }}
      />
    </div>
  );
}
