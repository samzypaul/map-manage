"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { assertViewer, ForbiddenError } from "@/lib/session";
import { Role } from "@/generated/prisma/enums";
import { str, zodErrors, type FormState } from "./form-state";

const PASSWORD_MIN = 10;

const profileSchema = z.object({
  name: z.string().min(2, "Name is required.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._]{3,32}$/, "Use 3 to 32 letters, numbers, dots or underscores."),
  jobTitle: z.string().max(120),
});

const createSchema = profileSchema.extend({
  role: z.enum(Role),
  password: z.string().min(PASSWORD_MIN, `Temporary password must be at least ${PASSWORD_MIN} characters.`),
});

/** Returns field errors if the email or username belongs to someone else. */
async function uniquenessErrors(d: { email: string; username: string }, exceptId?: string): Promise<FormState> {
  const notSelf = exceptId ? { id: { not: exceptId } } : {};
  const [emailTaken, usernameTaken] = await Promise.all([
    db.user.findFirst({ where: { email: d.email, ...notSelf }, select: { id: true } }),
    db.user.findFirst({ where: { username: d.username, ...notSelf }, select: { id: true } }),
  ]);
  if (!emailTaken && !usernameTaken) return undefined;
  const fieldErrors: Record<string, string> = {};
  if (emailTaken) fieldErrors.email = "A user with this email already exists.";
  if (usernameTaken) fieldErrors.username = "This username is already taken.";
  return { error: "Please fix the highlighted fields.", fieldErrors };
}

export async function createUser(_prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageUsers(viewer)) throw new ForbiddenError();
  const parsed = createSchema.safeParse({
    name: str(fd, "name"),
    email: str(fd, "email"),
    username: str(fd, "username"),
    role: str(fd, "role"),
    jobTitle: str(fd, "jobTitle"),
    password: str(fd, "password"),
  });
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const taken = await uniquenessErrors(d);
  if (taken) return taken;

  await db.user.create({
    data: { name: d.name, email: d.email, username: d.username, role: d.role, jobTitle: d.jobTitle || null, passwordHash: await bcrypt.hash(d.password, 10) },
  });
  revalidatePath("/admin/users");
  return { ok: true, message: `${d.name} added. Share the temporary password with them securely.` };
}

async function adminCount() {
  return db.user.count({ where: { role: "ADMIN", isActive: true } });
}

export async function setUserRole(userId: string, role: Role): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageUsers(viewer)) throw new ForbiddenError();
  const parsed = z.enum(Role).safeParse(role);
  if (!parsed.success) return { error: "Unknown role." };
  const target = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!target) return { error: "User not found." };
  if (target.role === "ADMIN" && parsed.data !== "ADMIN" && (await adminCount()) <= 1)
    return { error: "There must be at least one active admin." };
  await db.user.update({ where: { id: userId }, data: { role: parsed.data } });
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function setUserActive(userId: string, isActive: boolean): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageUsers(viewer)) throw new ForbiddenError();
  if (userId === viewer.id && !isActive) return { error: "You can’t deactivate your own account." };
  const target = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!target) return { error: "User not found." };
  if (!isActive && target.role === "ADMIN" && (await adminCount()) <= 1) return { error: "There must be at least one active admin." };
  await db.user.update({ where: { id: userId }, data: { isActive } });
  revalidatePath("/admin/users");
  return { ok: true };
}

/**
 * Permanently delete a user account.
 *
 * Projects they own and tasks they created are handed to the admin doing the
 * delete. Lead credits and review requests are removed, and tasks assigned to
 * them become unassigned. Users who have written review comments or sign off
 * decisions can't be deleted, because that would erase the audit trail:
 * deactivate them instead.
 */
export async function deleteUser(userId: string): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.manageUsers(viewer)) throw new ForbiddenError();
  if (userId === viewer.id) return { error: "You can’t delete your own account." };

  const target = await db.user.findUnique({
    where: { id: userId },
    select: { name: true, role: true, isActive: true, _count: { select: { comments: true } } },
  });
  if (!target) return { error: "User not found." };
  if (target.role === "ADMIN" && target.isActive && (await adminCount()) <= 1)
    return { error: "There must be at least one active admin." };
  if (target._count.comments > 0)
    return { error: `${target.name} has review history that is part of the audit trail. Deactivate the account instead.` };

  await db.$transaction([
    db.project.updateMany({ where: { ownerId: userId }, data: { ownerId: viewer.id } }),
    db.task.updateMany({ where: { creatorId: userId }, data: { creatorId: viewer.id } }),
    db.user.delete({ where: { id: userId } }),
  ]);
  revalidatePath("/admin/users");
  revalidatePath("/", "layout");
  return { ok: true, message: `${target.name} was deleted.` };
}

/**
 * Update a user's profile. Admins can edit anyone and may set a new password
 * (leave it blank to keep the current one). Everyone else can only edit their
 * own profile, and changes their password through changeOwnPassword.
 */
export async function updateUserProfile(userId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  const isAdmin = can.manageUsers(viewer);
  if (!isAdmin && userId !== viewer.id) throw new ForbiddenError();

  const parsed = profileSchema.safeParse({
    name: str(fd, "name"),
    email: str(fd, "email"),
    username: str(fd, "username"),
    jobTitle: str(fd, "jobTitle"),
  });
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;

  const newPassword = isAdmin ? str(fd, "newPassword") : "";
  if (newPassword && newPassword.length < PASSWORD_MIN)
    return { error: "Please fix the highlighted fields.", fieldErrors: { newPassword: `Use at least ${PASSWORD_MIN} characters.` } };

  if (!(await db.user.findUnique({ where: { id: userId }, select: { id: true } }))) return { error: "User not found." };
  const taken = await uniquenessErrors(d, userId);
  if (taken) return taken;

  await db.user.update({
    where: { id: userId },
    data: {
      name: d.name,
      email: d.email,
      username: d.username,
      jobTitle: d.jobTitle || null,
      ...(newPassword ? { passwordHash: await bcrypt.hash(newPassword, 10) } : {}),
    },
  });
  revalidatePath("/", "layout");
  return { ok: true, message: newPassword ? "Profile and password saved." : "Profile saved." };
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`),
    confirmPassword: z.string(),
  })
  .refine((p) => p.newPassword === p.confirmPassword, { message: "The passwords don’t match.", path: ["confirmPassword"] })
  .refine((p) => p.newPassword !== p.currentPassword, {
    message: "Choose a password different from your current one.",
    path: ["newPassword"],
  });

/** Signed in user changes their own password; requires the current one. */
export async function changeOwnPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  const raw = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" ? v : "";
  };
  const parsed = passwordSchema.safeParse({
    currentPassword: raw("currentPassword"),
    newPassword: raw("newPassword"),
    confirmPassword: raw("confirmPassword"),
  });
  if (!parsed.success) return zodErrors(parsed.error);

  const user = await db.user.findUnique({ where: { id: viewer.id }, select: { passwordHash: true } });
  if (!user?.passwordHash || !(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash)))
    return { error: "Please fix the highlighted fields.", fieldErrors: { currentPassword: "That isn’t your current password." } };

  await db.user.update({ where: { id: viewer.id }, data: { passwordHash: await bcrypt.hash(parsed.data.newPassword, 10) } });
  return { ok: true, message: "Password changed." };
}
