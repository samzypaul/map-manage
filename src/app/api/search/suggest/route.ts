import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getViewer } from "@/lib/session";

export type Suggestion = {
  kind: "project" | "version" | "tag" | "person" | "category";
  label: string;
  detail?: string;
  href: string;
};

const LIMIT = 5;

/** Type-ahead suggestions for the search boxes, drawn from what's already in the database. */
export async function GET(req: Request) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json({ suggestions: [] });
  const has = { contains: q, mode: "insensitive" as const };

  const [projects, versions, tags, people, categories] = await Promise.all([
    db.project.findMany({
      where: { OR: [{ title: has }, { summary: has }] },
      orderBy: { updatedAt: "desc" },
      take: LIMIT,
      select: { id: true, title: true, category: { select: { label: true } } },
    }),
    db.projectVersion.findMany({
      where: { OR: [{ title: has }, { versionNumber: has }] },
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      select: { id: true, title: true, versionNumber: true, project: { select: { id: true, title: true } } },
    }),
    db.tag.findMany({ where: { name: has, projects: { some: {} } }, orderBy: { name: "asc" }, take: LIMIT, select: { name: true } }),
    db.user.findMany({
      where: { name: has, isActive: true, leadOn: { some: {} } },
      orderBy: { name: "asc" },
      take: LIMIT,
      select: { name: true, jobTitle: true },
    }),
    db.category.findMany({ where: { OR: [{ label: has }, { plural: has }] }, orderBy: { sortOrder: "asc" }, take: LIMIT, select: { slug: true, plural: true } }),
  ]);

  const suggestions: Suggestion[] = [
    ...projects.map((p) => ({ kind: "project" as const, label: p.title, detail: p.category.label, href: `/projects/${p.id}` })),
    ...versions.map((v) => ({
      kind: "version" as const,
      label: `${v.versionNumber} · ${v.title}`,
      detail: v.project.title,
      href: `/projects/${v.project.id}/versions/${v.id}`,
    })),
    ...categories.map((c) => ({ kind: "category" as const, label: c.plural, href: `/projects?category=${encodeURIComponent(c.slug)}` })),
    ...tags.map((t) => ({ kind: "tag" as const, label: t.name, href: `/projects?tag=${encodeURIComponent(t.name)}` })),
    ...people.map((u) => ({
      kind: "person" as const,
      label: u.name,
      detail: u.jobTitle ?? undefined,
      href: `/projects?q=${encodeURIComponent(u.name)}`,
    })),
  ];
  return NextResponse.json({ suggestions });
}
