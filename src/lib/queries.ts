import { cache } from "react";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import type { ApprovalStatus, ProjectStatus } from "@/generated/prisma/enums";
import { APPROVAL, CATEGORY_SELECT, PROJECT_STATUS } from "@/lib/labels";

export type DirectoryFilters = {
  q?: string;
  /** Category slug */
  category?: string;
  status?: ProjectStatus | "ALL";
  tag?: string;
  review?: ApprovalStatus;
  sort?: "updated" | "title";
  /** Only projects the signed-in user owns or leads. */
  mine?: boolean;
};

export function parseDirectoryFilters(sp: Record<string, string | string[] | undefined>): DirectoryFilters {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const category = one("category");
  const status = one("status");
  const review = one("review");
  return {
    q: one("q")?.trim() || undefined,
    category: category && /^[a-z0-9-]{1,80}$/.test(category) ? category : undefined,
    status: status === "ALL" ? "ALL" : status && status in PROJECT_STATUS ? (status as ProjectStatus) : undefined,
    tag: one("tag") || undefined,
    review: review && review in APPROVAL ? (review as ApprovalStatus) : undefined,
    sort: one("sort") === "title" ? "title" : "updated",
    mine: one("owner") === "mine" || undefined,
  };
}

export async function listProjects(f: DirectoryFilters, viewerId?: string) {
  const where: Prisma.ProjectWhereInput = { AND: [] };
  const and = where.AND as Prisma.ProjectWhereInput[];
  if (f.q) {
    const words = f.q.split(/\s+/).filter(Boolean).slice(0, 8);
    for (const w of words) {
      and.push({
        OR: [
          { title: { contains: w, mode: "insensitive" } },
          { summary: { contains: w, mode: "insensitive" } },
          { description: { contains: w, mode: "insensitive" } },
          { tags: { some: { name: { contains: w, mode: "insensitive" } } } },
          { versions: { some: { title: { contains: w, mode: "insensitive" } } } },
          { leads: { some: { user: { name: { contains: w, mode: "insensitive" } } } } },
        ],
      });
    }
  }
  if (f.mine && viewerId) and.push({ OR: [{ ownerId: viewerId }, { leads: { some: { userId: viewerId } } }] });
  if (f.category) and.push({ category: { slug: f.category } });
  if (f.status && f.status !== "ALL") and.push({ status: f.status });
  else if (!f.status && !f.q) and.push({ status: { not: "ARCHIVED" } });
  if (f.tag) and.push({ tags: { some: { name: f.tag } } });

  const projects = await db.project.findMany({
    where,
    orderBy: f.sort === "title" ? { title: "asc" } : { updatedAt: "desc" },
    include: {
      category: { select: CATEGORY_SELECT },
      tags: { orderBy: { name: "asc" } },
      leads: { include: { user: { select: { id: true, name: true } } } },
      versions: {
        orderBy: { createdAt: "desc" },
        select: { id: true, versionNumber: true, title: true, approvalStatus: true, createdAt: true, externalUrl: true },
      },
    },
  });

  const rows = projects.map((p) => ({
    ...p,
    latest: p.versions[0] ?? null,
    versionCount: p.versions.length,
    pendingCount: p.versions.filter((v) => v.approvalStatus === "PENDING_REVIEW").length,
  }));
  return f.review ? rows.filter((r) => r.latest?.approvalStatus === f.review) : rows;
}
export type DirectoryRow = Awaited<ReturnType<typeof listProjects>>[number];

export const getProject = cache(async (idOrSlug: string) => {
  return db.project.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    include: {
      owner: { select: { id: true, name: true, jobTitle: true } },
      category: { select: CATEGORY_SELECT },
      tags: { orderBy: { name: "asc" } },
      leads: { include: { user: { select: { id: true, name: true, jobTitle: true } } } },
      versions: {
        orderBy: { createdAt: "desc" },
        include: {
          decidedBy: { select: { name: true } },
          _count: { select: { comments: true, tasks: true } },
          tasks: { select: { status: true } },
        },
      },
    },
  });
});

export const getVersionWorkspace = cache(async (versionId: string) => {
  return db.projectVersion.findUnique({
    where: { id: versionId },
    include: {
      project: {
        include: {
          category: { select: CATEGORY_SELECT },
          tags: { orderBy: { name: "asc" } },
          leads: { include: { user: { select: { id: true, name: true, jobTitle: true } } } },
          versions: { orderBy: { createdAt: "desc" }, select: { id: true, versionNumber: true, title: true, approvalStatus: true } },
        },
      },
      createdBy: { select: { name: true } },
      decidedBy: { select: { id: true, name: true, jobTitle: true } },
      reviewers: { include: { user: { select: { id: true, name: true, jobTitle: true } } }, orderBy: { assignedAt: "asc" } },
      comments: {
        where: { parentId: null },
        orderBy: { createdAt: "asc" },
        include: {
          author: { select: { id: true, name: true, jobTitle: true, role: true } },
          replies: {
            orderBy: { createdAt: "asc" },
            include: { author: { select: { id: true, name: true, jobTitle: true, role: true } } },
          },
        },
      },
      milestones: { orderBy: { targetDate: "asc" } },
      tasks: {
        orderBy: [{ startDate: "asc" }, { dueDate: "asc" }],
        include: {
          assignee: { select: { id: true, name: true } },
          milestone: { select: { id: true, title: true } },
          collaborators: { orderBy: { addedAt: "asc" }, include: { user: { select: { id: true, name: true } } } },
        },
      },
    },
  });
});
export type VersionWorkspace = NonNullable<Awaited<ReturnType<typeof getVersionWorkspace>>>;

export async function listPeople(roles?: ("ADMIN" | "MEMBER" | "REVIEWER")[]) {
  return db.user.findMany({
    where: { isActive: true, ...(roles ? { role: { in: roles } } : {}) },
    orderBy: { name: "asc" },
    select: { id: true, name: true, jobTitle: true, role: true },
  });
}
