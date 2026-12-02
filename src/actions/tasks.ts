"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { assertViewer, ForbiddenError } from "@/lib/session";
import { MilestoneStatus, TaskStatus } from "@/generated/prisma/enums";
import { str, zodErrors, type FormState } from "./form-state";

/** <input type="date"> → Date at midday UTC (avoids off-by-one across time zones). */
const dateField = (label: string) =>
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} is required.`)
    .transform((s) => new Date(`${s}T12:00:00Z`));

async function revalidateForVersion(versionId: string | null) {
  if (versionId) {
    const v = await db.projectVersion.findUnique({ where: { id: versionId }, select: { projectId: true } });
    if (v) {
      revalidatePath(`/projects/${v.projectId}/versions/${versionId}`);
      revalidatePath(`/projects/${v.projectId}`);
    }
  }
  revalidatePath("/tasks");
  revalidatePath("/", "layout");
}

/* ── Tasks ─────────────────────────────────────────────────────────────── */

const taskSchema = z
  .object({
    title: z.string().min(3, "Give the task a title.").max(200),
    description: z.string().max(10000).nullable(),
    assigneeId: z.string().nullable(),
    collaboratorIds: z.array(z.string()).max(50),
    milestoneId: z.string().nullable(),
    status: z.enum(TaskStatus),
    startDate: dateField("Start date"),
    dueDate: dateField("Due date"),
  })
  .refine((t) => t.dueDate >= t.startDate, { message: "Due date can’t be before the start date.", path: ["dueDate"] });

function parseTask(fd: FormData) {
  const assigneeId = str(fd, "assigneeId") || null;
  return taskSchema.safeParse({
    title: str(fd, "title"),
    description: str(fd, "description") || null,
    assigneeId,
    // the assignee is already on the task, so they aren't listed twice
    collaboratorIds: [...new Set(fd.getAll("collaboratorIds").map(String))].filter((id) => id && id !== assigneeId),
    milestoneId: str(fd, "milestoneId") || null,
    status: str(fd, "status") || "TODO",
    startDate: str(fd, "startDate"),
    dueDate: str(fd, "dueDate"),
  });
}

/** People who can work on tasks: active admins and members (reviewers don't see task boards). */
async function checkPeople(ids: string[]) {
  if (!ids.length) return null;
  const ok = await db.user.count({ where: { id: { in: ids }, isActive: true, role: { in: ["ADMIN", "MEMBER"] } } });
  return ok === ids.length ? null : "Tasks can only be shared with active admins or full access members.";
}

async function checkRefs(versionId: string | null, milestoneId: string | null, people: string[]) {
  if (versionId && !(await db.projectVersion.findUnique({ where: { id: versionId }, select: { id: true } })))
    return "That project version no longer exists.";
  if (milestoneId) {
    const m = await db.milestone.findUnique({ where: { id: milestoneId }, select: { versionId: true } });
    if (!m || m.versionId !== versionId) return "That milestone belongs to a different version.";
  }
  return checkPeople(people);
}

/**
 * Create a task. On a version's task board `fixedVersionId` is set; on the
 * Tasks page the form sends `versionId` (empty means a general task).
 */
export async function createTask(fixedVersionId: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageTasks(viewer)) throw new ForbiddenError();
  const parsed = parseTask(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const { collaboratorIds, ...d } = parsed.data;
  const versionId = fixedVersionId ?? (str(fd, "versionId") || null);
  const refError = await checkRefs(versionId, d.milestoneId, [...(d.assigneeId ? [d.assigneeId] : []), ...collaboratorIds]);
  if (refError) return { error: refError };

  await db.task.create({
    data: { ...d, versionId, creatorId: viewer.id, collaborators: { create: collaboratorIds.map((userId) => ({ userId })) } },
  });
  await revalidateForVersion(versionId);
  return { ok: true, message: "Task created." };
}

async function loadTaskPeople(taskId: string) {
  const t = await db.task.findUnique({
    where: { id: taskId },
    select: { versionId: true, assigneeId: true, creatorId: true, collaborators: { select: { userId: true } } },
  });
  return t ? { ...t, collaboratorIds: t.collaborators.map((c) => c.userId) } : null;
}

export async function updateTask(taskId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  const task = await loadTaskPeople(taskId);
  if (!task) return { error: "Task not found." };
  if (!can.editTask(viewer, task)) throw new ForbiddenError();
  const parsed = parseTask(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const { collaboratorIds, ...d } = parsed.data;
  // The Tasks page form can move a task to another project version (or none).
  const versionId = fd.has("versionId") ? str(fd, "versionId") || null : task.versionId;
  const refError = await checkRefs(versionId, d.milestoneId, [...(d.assigneeId ? [d.assigneeId] : []), ...collaboratorIds]);
  if (refError) return { error: refError };

  await db.$transaction([
    db.taskCollaborator.deleteMany({ where: { taskId, userId: { notIn: collaboratorIds } } }),
    db.taskCollaborator.createMany({ data: collaboratorIds.map((userId) => ({ taskId, userId })), skipDuplicates: true }),
    db.task.update({ where: { id: taskId }, data: { ...d, versionId } }),
  ]);
  await revalidateForVersion(task.versionId);
  if (versionId !== task.versionId) await revalidateForVersion(versionId);
  return { ok: true, message: "Task updated." };
}

/** Invite someone to collaborate on a task. */
export async function addCollaborator(taskId: string, userId: string): Promise<FormState> {
  const viewer = await assertViewer();
  const task = await loadTaskPeople(taskId);
  if (!task) return { error: "Task not found." };
  if (!can.editTask(viewer, task)) throw new ForbiddenError();
  if (userId === task.assigneeId) return { error: "They are already the assignee." };
  const problem = await checkPeople([userId]);
  if (problem) return { error: problem };
  await db.taskCollaborator.createMany({ data: [{ taskId, userId }], skipDuplicates: true });
  await revalidateForVersion(task.versionId);
  return { ok: true };
}

export async function removeCollaborator(taskId: string, userId: string): Promise<FormState> {
  const viewer = await assertViewer();
  const task = await loadTaskPeople(taskId);
  if (!task) return { error: "Task not found." };
  // People can always remove themselves; otherwise edit rights are needed.
  if (userId !== viewer.id && !can.editTask(viewer, task)) throw new ForbiddenError();
  await db.taskCollaborator.deleteMany({ where: { taskId, userId } });
  await revalidateForVersion(task.versionId);
  return { ok: true };
}

export async function updateTaskStatus(taskId: string, status: TaskStatus): Promise<FormState> {
  const viewer = await assertViewer();
  const parsed = z.enum(TaskStatus).safeParse(status);
  if (!parsed.success) return { error: "Unknown status." };
  const task = await loadTaskPeople(taskId);
  if (!task) return { error: "Task not found." };
  if (!can.updateTaskStatus(viewer, task)) throw new ForbiddenError("Only people on this task or an admin can change its status.");

  await db.task.update({ where: { id: taskId }, data: { status: parsed.data } });
  await revalidateForVersion(task.versionId);
  return { ok: true };
}

export async function deleteTask(taskId: string): Promise<FormState> {
  const viewer = await assertViewer();
  const task = await loadTaskPeople(taskId);
  if (!task) return { error: "Task not found." };
  if (!can.deleteTask(viewer, task)) throw new ForbiddenError("Only the person who created this task or an admin can delete it.");
  await db.task.delete({ where: { id: taskId } });
  await revalidateForVersion(task.versionId);
  return { ok: true };
}

/* ── Milestones ────────────────────────────────────────────────────────── */

const milestoneSchema = z.object({
  title: z.string().min(3, "Give the milestone a title.").max(200),
  description: z.string().max(2000).nullable(),
  targetDate: dateField("Target date"),
  status: z.enum(MilestoneStatus),
});

function parseMilestone(fd: FormData) {
  return milestoneSchema.safeParse({
    title: str(fd, "title"),
    description: str(fd, "description") || null,
    targetDate: str(fd, "targetDate"),
    status: str(fd, "status") || "PLANNED",
  });
}

export async function createMilestone(versionId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageTasks(viewer)) throw new ForbiddenError();
  const parsed = parseMilestone(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  await db.milestone.create({ data: { ...parsed.data, versionId } });
  await revalidateForVersion(versionId);
  return { ok: true, message: "Milestone added." };
}

export async function updateMilestone(milestoneId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageTasks(viewer)) throw new ForbiddenError();
  const parsed = parseMilestone(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const m = await db.milestone.update({ where: { id: milestoneId }, data: parsed.data, select: { versionId: true } });
  await revalidateForVersion(m.versionId);
  return { ok: true, message: "Milestone updated." };
}

export async function deleteMilestone(milestoneId: string): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageTasks(viewer)) throw new ForbiddenError();
  const m = await db.milestone.delete({ where: { id: milestoneId }, select: { versionId: true } });
  await revalidateForVersion(m.versionId);
  return { ok: true };
}
