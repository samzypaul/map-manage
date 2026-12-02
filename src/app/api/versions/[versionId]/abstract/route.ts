import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getViewer } from "@/lib/session";
import { slugify } from "@/lib/utils";

/** Download a version's abstract as a Markdown file. */
export async function GET(_req: Request, ctx: RouteContext<"/api/versions/[versionId]/abstract">) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { versionId } = await ctx.params;
  const v = await db.projectVersion.findUnique({
    where: { id: versionId },
    select: { abstractContent: true, versionNumber: true, title: true, createdAt: true, project: { select: { title: true } } },
  });
  if (!v?.abstractContent) return NextResponse.json({ error: "No abstract for this version" }, { status: 404 });

  const body = `# ${v.project.title}\n\n_${v.versionNumber}: ${v.title} · ${v.createdAt.toISOString().slice(0, 10)}_\n\n${v.abstractContent}\n`;
  const filename = `${slugify(v.project.title)}-${v.versionNumber}-abstract.md`;
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
