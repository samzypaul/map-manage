import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { getVersionWorkspace, listPeople } from "@/lib/queries";
import { updateVersion } from "@/actions/projects";
import { Breadcrumbs } from "@/components/page-header";
import { VersionForm } from "@/components/projects/version-form";

export const metadata: Metadata = { title: "Edit version" };

export default async function EditVersionPage({ params }: PageProps<"/projects/[projectId]/versions/[versionId]/edit">) {
  const viewer = await requireViewer();
  if (!can.publishVersions(viewer)) notFound();
  const { versionId } = await params;
  const v = await getVersionWorkspace(versionId);
  if (!v) notFound();
  const reviewers = await listPeople(["REVIEWER", "ADMIN"]);
  const base = `/projects/${v.projectId}/versions/${v.id}`;

  return (
    <div className="mx-auto max-w-4xl">
      <Breadcrumbs
        items={[
          { label: "Projects", href: "/projects" },
          { label: v.project.title, href: `/projects/${v.projectId}` },
          { label: v.versionNumber, href: base },
          { label: "Edit" },
        ]}
      />
      <h1 className="mb-6 text-2xl font-semibold tracking-tight text-map-charcoal-deep">
        Edit {v.versionNumber}: {v.title}
      </h1>
      <VersionForm
        action={updateVersion.bind(null, v.id)}
        reviewers={reviewers}
        submitLabel="Save changes"
        cancelHref={base}
        defaults={{
          versionNumber: v.versionNumber,
          title: v.title,
          releaseNotes: v.releaseNotes ?? "",
          externalUrl: v.externalUrl ?? "",
          abstractContent: v.abstractContent ?? "",
          documentUrl: v.documentUrl ?? "",
          reviewerIds: v.reviewers.map((r) => r.userId),
        }}
      />
    </div>
  );
}
