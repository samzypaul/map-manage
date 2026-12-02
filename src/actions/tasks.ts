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

async function revalidateForVersion(versionId: string) {
  const v = await db.projectVersion.findUnique({ where: { id: versionId }, select: { projectId: true } });
  if (v) {
    revalidatePath(`/projects/${v.projectId}/versions/${versionId}`);
    revalidatePath(`/projects/${v.projectId}`);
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
    milestoneId: z.string().nullable(),
    status: z.enum(TaskStatus),
    startDate: dateField("Start date"),
    dueDate: dateField("Due date"),
  })
  .refine((t) => t.dueDate >= t.startDate, { message: "Due date can’t be before the start date.", path: ["dueDate"] });

function parseTask(fd: FormData) {
  return taskSchema.safeParse({
    title: str(fd, "title"),
    description: str(fd, "description") || null,
    assigneeId: str(fd, "assigneeId") || null,
    milestoneId: str(fd, "milestoneId") || null,
    status: str(fd, "status") || "TODO",
    startDate: str(fd, "startDate"),
    dueDate: str(fd, "dueDate"),
  });
}

async function checkRefs(versionId: string, milestoneId: string | null, assigneeId: string | null) {
  if (milestoneId) {
    const m = await db.milestone.findUnique({ where: { id: milestoneId }, select: { versionId: true } });
    if (!m || m.versionId !== versionId) return "That milestone belongs to a different version.";
  }
  if (assigneeId) {
    const u = await db.user.findUnique({ where: { id: assigneeId }, select: { role: true, isActive: true } });
    if (!u || !u.isActive || u.role === "REVIEWER") return "Tasks can only be assigned to admins or full access members.";
  }
  return null;
}

export async function createTask(versionId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageTasks(viewer)) throw new ForbiddenError();
  const parsed = parseTask(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const refError = await checkRefs(versionId, parsed.data.milestoneId, parsed.data.assigneeId);
  if (refError) return { error: refError };

  await db.task.create({ data: { ...parsed.data, versionId, creatorId: viewer.id } });
  await revalidateForVersion(versionId);
  return { ok: true, message: "Task created." };
}

export async function updateTask(taskId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageTasks(viewer)) throw new ForbiddenError();
  const parsed = parseTask(fd);
  if (!parsed.success) return zodErrors(parsed.error);
  const task = await db.task.findUnique({ where: { id: taskId }, select: { versionId: true } });
  if (!task) return { error: "Task not found." };
  const refError = await checkRefs(task.versionId, parsed.data.milestoneId, parsed.data.assigneeId);
  if (refError) return { error: refError };

  await db.task.update({ where: { id: taskId }, data: parsed.data });
  await revalidateForVersion(task.versionId);
  return { ok: true, message: "Task updated." };
}

export async function updateTaskStatus(taskId: string, status: TaskStatus): Promise<FormState> {
  const viewer = await assertViewer();
  const parsed = z.enum(TaskStatus).safeParse(status);
  if (!parsed.success) return { error: "Unknown status." };
  const task = await db.task.findUnique({ where: { id: taskId }, select: { assigneeId: true, versionId: true } });
  if (!task) return { error: "Task not found." };
  if (!can.updateTaskStatus(viewer, task)) throw new ForbiddenError("Only the assignee or an admin can change this task’s status.");

  await db.task.update({ where: { id: taskId }, data: { status: parsed.data } });
  await revalidateForVersion(task.versionId);
  return { ok: true };
}

export async function deleteTask(taskId: string): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageTasks(viewer)) throw new ForbiddenError();
  const task = await db.task.delete({ where: { id: taskId }, select: { versionId: true } });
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
