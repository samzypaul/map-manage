"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { assertViewer, ForbiddenError } from "@/lib/session";
import { slugify } from "@/lib/utils";
import { str, zodErrors, type FormState } from "./form-state";

const ICON_KEYS = [
  "folder", "dashboard", "globe", "map", "paper", "scroll", "book", "chart",
  "database", "code", "flask", "presentation", "image", "video", "wrench",
] as const;

const categorySchema = z.object({
  label: z.string().min(2, "Give the category a name.").max(60),
  plural: z.string().max(70),
  icon: z.enum(ICON_KEYS),
});

function parse(fd: FormData) {
  const parsed = categorySchema.safeParse({ label: str(fd, "label"), plural: str(fd, "plural"), icon: str(fd, "icon") || "folder" });
  if (!parsed.success) return parsed;
  const d = parsed.data;
  return { ...parsed, data: { ...d, plural: d.plural || `${d.label}s` } };
}

async function nameTaken(label: string, exceptId?: string) {
  const clash = await db.category.findFirst({
    where: { label: { equals: label, mode: "insensitive" }, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  });
  return !!clash;
}

async function uniqueSlug(label: string) {
  const base = slugify(label) || "category";
  let slug = base;
  for (let i = 2; await db.category.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${base}${i}`;
  return slug;
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function createCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageCategories(viewer)) throw new ForbiddenError();
  const parsed = parse(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  if (await nameTaken(d.label)) return { error: "Please fix the highlighted fields.", fieldErrors: { label: "A category with this name already exists." } };

  const last = await db.category.aggregate({ _max: { sortOrder: true } });
  await db.category.create({
    data: { ...d, slug: await uniqueSlug(d.label), sortOrder: (last._max.sortOrder ?? 0) + 10 },
  });
  refresh();
  return { ok: true, message: `“${d.label}” added.` };
}

export async function updateCategory(categoryId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageCategories(viewer)) throw new ForbiddenError();
  const parsed = parse(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  if (await nameTaken(d.label, categoryId))
    return { error: "Please fix the highlighted fields.", fieldErrors: { label: "A category with this name already exists." } };

  // The slug (used in links) stays the same so bookmarks keep working.
  await db.category.update({ where: { id: categoryId }, data: d });
  refresh();
  return { ok: true, message: "Category saved." };
}

export async function deleteCategory(categoryId: string): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageCategories(viewer)) throw new ForbiddenError();
  const c = await db.category.findUnique({ where: { id: categoryId }, select: { label: true, _count: { select: { projects: true } } } });
  if (!c) return { error: "Category not found." };
  if (c._count.projects > 0)
    return { error: `“${c.label}” is used by ${c._count.projects} project${c._count.projects === 1 ? "" : "s"}. Move them to another category first.` };
  await db.category.delete({ where: { id: categoryId } });
  refresh();
  return { ok: true };
}
