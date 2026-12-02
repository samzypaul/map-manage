"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { assertViewer, ForbiddenError } from "@/lib/session";
import { safeUrl, slugify } from "@/lib/utils";
import { ProjectStatus } from "@/generated/prisma/enums";
import { optStr, str, zodErrors, type FormState } from "./form-state";

const urlField = z
  .string()
  .nullable()
  .refine((v) => v === null || safeUrl(v) !== null, "Enter a full https:// link or a /path on this hub.");

/** Optional repository link: must be an https URL (GitHub, GitLab, Bitbucket and so on). */
const repoUrlField = z
  .string()
  .nullable()
  .refine((v) => {
    if (v === null) return true;
    try {
      return new URL(v).protocol === "https:";
    } catch {
      return false;
    }
  }, "Enter the full repository link, e.g. https://github.com/org/repo.");

const projectSchema = z.object({
  title: z.string().min(3, "Title is required (3+ characters).").max(140),
  summary: z.string().min(10, "Add a one sentence summary (10+ characters).").max(280),
  description: z.string().max(20000),
  categoryId: z.string().min(1, "Choose a category."),
  githubUrl: repoUrlField,
  status: z.enum(ProjectStatus),
  tags: z.array(z.string().min(1).max(40)).max(20),
  leads: z.array(z.object({ userId: z.string(), roleLabel: z.string().max(60) })),
});

function parseProject(fd: FormData) {
  const leadIds = fd.getAll("leadIds").map(String);
  return projectSchema.safeParse({
    title: str(fd, "title"),
    summary: str(fd, "summary"),
    description: str(fd, "description"),
    categoryId: str(fd, "categoryId"),
    githubUrl: optStr(fd, "githubUrl"),
    status: str(fd, "status"),
    tags: str(fd, "tags")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .filter((t, i, a) => a.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i),
    leads: leadIds.map((userId) => ({ userId, roleLabel: str(fd, `leadLabel_${userId}`) || "Lead" })),
  });
}

async function uniqueSlug(title: string, excludeId?: string) {
  const base = slugify(title) || "project";
  let slug = base;
  for (let i = 2; ; i++) {
    const clash = await db.project.findFirst({ where: { slug, NOT: excludeId ? { id: excludeId } : undefined } });
    if (!clash) return slug;
    slug = `${base}-${i}`;
  }
}

async function categoryMissing(categoryId: string): Promise<FormState> {
  const exists = await db.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  return exists ? undefined : { error: "Please fix the highlighted fields.", fieldErrors: { categoryId: "That category no longer exists." } };
}

export async function createProject(_prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageProjects(viewer)) throw new ForbiddenError();
  const parsed = parseProject(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const missing = await categoryMissing(d.categoryId);
  if (missing) return missing;

  const project = await db.project.create({
    data: {
      title: d.title,
      slug: await uniqueSlug(d.title),
      summary: d.summary,
      description: d.description,
      categoryId: d.categoryId,
      githubUrl: d.githubUrl,
      status: d.status,
      ownerId: viewer.id,
      leads: { create: d.leads },
      tags: { connectOrCreate: d.tags.map((name) => ({ where: { name }, create: { name } })) },
    },
  });
  revalidatePath("/", "layout");
  redirect(`/projects/${project.id}?created=1`);
}

export async function updateProject(projectId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageProjects(viewer)) throw new ForbiddenError();
  const parsed = parseProject(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const missing = await categoryMissing(d.categoryId);
  if (missing) return missing;

  await db.$transaction([
    db.projectLead.deleteMany({ where: { projectId } }),
    db.project.update({
      where: { id: projectId },
      data: {
        title: d.title,
        summary: d.summary,
        description: d.description,
        categoryId: d.categoryId,
        githubUrl: d.githubUrl,
        status: d.status,
        leads: { create: d.leads },
        tags: { set: [], connectOrCreate: d.tags.map((name) => ({ where: { name }, create: { name } })) },
      },
    }),
  ]);
  revalidatePath("/", "layout");
  redirect(`/projects/${projectId}`);
}

/* ── Versions ──────────────────────────────────────────────────────────── */

const versionSchema = z
  .object({
    versionNumber: z
      .string()
      .min(1, "Version number is required.")
      .max(20)
      .regex(/^v?\d+(\.\d+){0,3}([-.][a-z0-9]+)?$/i, "Use a format like v1.0, v2.1 or v0.9."),
    title: z.string().min(2, "Give this version a short title.").max(140),
    releaseNotes: z.string().max(20000).nullable(),
    externalUrl: urlField,
    abstractContent: z.string().max(50000).nullable(),
    documentUrl: urlField,
    reviewerIds: z.array(z.string()),
  })
  .refine((v) => v.externalUrl || v.abstractContent || v.documentUrl, {
    message: "Add at least one artifact: a tool link, an abstract, or a document link.",
    path: ["externalUrl"],
  });

function parseVersion(fd: FormData) {
  const raw = str(fd, "versionNumber");
  return versionSchema.safeParse({
    versionNumber: raw && !/^v/i.test(raw) ? `v${raw}` : raw,
    title: str(fd, "title"),
    releaseNotes: optStr(fd, "releaseNotes"),
    externalUrl: optStr(fd, "externalUrl"),
    abstractContent: optStr(fd, "abstractContent"),
    documentUrl: optStr(fd, "documentUrl"),
    reviewerIds: fd.getAll("reviewerIds").map(String),
  });
}

export async function createVersion(projectId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.publishVersions(viewer)) throw new ForbiddenError();
  const parsed = parseVersion(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;

  const clash = await db.projectVersion.findFirst({ where: { projectId, versionNumber: d.versionNumber } });
  if (clash) return { error: "Please fix the highlighted fields.", fieldErrors: { versionNumber: `${d.versionNumber} already exists for this project.` } };

  const version = await db.projectVersion.create({
    data: {
      projectId,
      versionNumber: d.versionNumber,
      title: d.title,
      releaseNotes: d.releaseNotes,
      externalUrl: d.externalUrl,
      abstractContent: d.abstractContent,
      documentUrl: d.documentUrl,
      createdById: viewer.id,
      reviewers: { create: d.reviewerIds.map((userId) => ({ userId })) },
    },
  });
  await db.project.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
  revalidatePath("/", "layout");
  redirect(`/projects/${projectId}/versions/${version.id}?published=1`);
}

export async function updateVersion(versionId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.publishVersions(viewer)) throw new ForbiddenError();
  const parsed = parseVersion(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;

  const existing = await db.projectVersion.findUniqueOrThrow({ where: { id: versionId } });
  const clash = await db.projectVersion.findFirst({
    where: { projectId: existing.projectId, versionNumber: d.versionNumber, NOT: { id: versionId } },
  });
  if (clash) return { error: "Please fix the highlighted fields.", fieldErrors: { versionNumber: `${d.versionNumber} already exists for this project.` } };

  await db.$transaction([
    db.versionReviewer.deleteMany({ where: { versionId, userId: { notIn: d.reviewerIds } } }),
    ...d.reviewerIds.map((userId) =>
      db.versionReviewer.upsert({
        where: { versionId_userId: { versionId, userId } },
        create: { versionId, userId },
        update: {},
      }),
    ),
    db.projectVersion.update({
      where: { id: versionId },
      data: {
        versionNumber: d.versionNumber,
        title: d.title,
        releaseNotes: d.releaseNotes,
        externalUrl: d.externalUrl,
        abstractContent: d.abstractContent,
        documentUrl: d.documentUrl,
      },
    }),
  ]);
  revalidatePath("/", "layout");
  redirect(`/projects/${existing.projectId}/versions/${versionId}`);
}
