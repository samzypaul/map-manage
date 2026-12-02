"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { assertViewer, ForbiddenError } from "@/lib/session";
import { deleteCommentFromGoogle, pushCommentToGoogle, syncVersionWithGoogle } from "@/lib/google-sync";
import { str, zodErrors, type FormState } from "./form-state";

function revalidateVersion(projectId: string, versionId: string) {
  revalidatePath(`/projects/${projectId}/versions/${versionId}`);
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/", "layout");
}

const commentSchema = z.object({
  content: z.string().min(2, "Write a comment first.").max(10000),
  type: z.enum(["COMMENT", "RECOMMENDATION"]),
  parentId: z.string().nullable(),
});

export async function addComment(versionId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  if (!can.comment(viewer)) throw new ForbiddenError();
  const parsed = commentSchema.safeParse({
    content: str(fd, "content"),
    type: str(fd, "type") || "COMMENT",
    parentId: str(fd, "parentId") || null,
  });
  if (!parsed.success) return zodErrors(parsed.error);

  const version = await db.projectVersion.findUnique({ where: { id: versionId }, select: { projectId: true } });
  if (!version) return { error: "This version no longer exists." };

  let parentId = parsed.data.parentId;
  if (parentId) {
    const parent = await db.reviewComment.findUnique({ where: { id: parentId }, select: { versionId: true, parentId: true } });
    if (!parent || parent.versionId !== versionId) return { error: "Original comment not found." };
    parentId = parent.parentId ?? parentId; // keep threads one level deep
  }

  const created = await db.reviewComment.create({
    data: {
      versionId,
      authorId: viewer.id,
      parentId,
      content: parsed.data.content,
      recommendationType: parsed.data.type,
    },
    select: { id: true },
  });
  const googleWarning = await pushCommentToGoogle(versionId, created.id);
  revalidateVersion(version.projectId, versionId);
  const posted = parsed.data.type === "RECOMMENDATION" ? "Recommendation posted." : "Comment posted.";
  return { ok: true, message: googleWarning ? `${posted} It couldn’t be copied to Google Docs yet: ${googleWarning}` : posted };
}

export async function deleteComment(commentId: string): Promise<FormState> {
  const viewer = await assertViewer();
  const c = await db.reviewComment.findUnique({
    where: { id: commentId },
    select: { authorId: true, source: true, versionId: true, recommendationType: true, version: { select: { projectId: true } } },
  });
  if (!c) return { error: "Comment not found." };
  if (!can.deleteComment(viewer, c)) throw new ForbiddenError();
  if (c.recommendationType === "APPROVAL" || c.recommendationType === "REVISION_REQUEST")
    return { error: "Sign off records are part of the audit trail and can't be deleted." };
  if (c.source === "GOOGLE") return { error: "This comment was written in Google Docs. Delete it there and it will disappear here." };
  const googleWarning = await deleteCommentFromGoogle(commentId);
  await db.reviewComment.delete({ where: { id: commentId } });
  revalidateVersion(c.version.projectId, c.versionId);
  return googleWarning ? { ok: true, message: googleWarning } : { ok: true };
}

const decisionSchema = z
  .object({
    decision: z.enum(["APPROVED", "CHANGES_REQUESTED", "PENDING_REVIEW"]),
    note: z.string().max(5000),
  })
  .refine((d) => d.decision !== "CHANGES_REQUESTED" || d.note.length >= 5, {
    message: "Please say what needs to change (a sentence is enough).",
    path: ["note"],
  });

export async function submitDecision(versionId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const viewer = await assertViewer();
  const parsed = decisionSchema.safeParse({ decision: str(fd, "decision"), note: str(fd, "note") });
  if (!parsed.success) return zodErrors(parsed.error);
  const { decision, note } = parsed.data;

  if (decision === "PENDING_REVIEW" ? viewer.role !== "ADMIN" : !can.decideApproval(viewer)) throw new ForbiddenError();

  const version = await db.projectVersion.findUnique({ where: { id: versionId }, select: { projectId: true } });
  if (!version) return { error: "This version no longer exists." };

  const now = new Date();
  const [, decisionComment] = await db.$transaction([
    db.projectVersion.update({
      where: { id: versionId },
      data:
        decision === "PENDING_REVIEW"
          ? { approvalStatus: "PENDING_REVIEW", decidedById: null, decidedAt: null }
          : { approvalStatus: decision, decidedById: viewer.id, decidedAt: now },
    }),
    db.reviewComment.create({
      data: {
        versionId,
        authorId: viewer.id,
        createdAt: now,
        recommendationType: decision === "APPROVED" ? "APPROVAL" : decision === "CHANGES_REQUESTED" ? "REVISION_REQUEST" : "COMMENT",
        content:
          note ||
          (decision === "APPROVED" ? "Approved." : decision === "PENDING_REVIEW" ? "Reopened this version for review." : ""),
      },
      select: { id: true },
    }),
    db.project.update({ where: { id: version.projectId }, data: { updatedAt: now } }),
  ]);
  await pushCommentToGoogle(versionId, decisionComment.id);
  revalidateVersion(version.projectId, versionId);
  return {
    ok: true,
    message:
      decision === "APPROVED"
        ? "Approved. Your sign off has been recorded."
        : decision === "CHANGES_REQUESTED"
          ? "Changes requested. Your note is now in the review thread."
          : "Reopened for review.",
  };
}

/**
 * Pull comments from the version's linked Google Doc (and push any hub
 * comments Google is missing). Called when the review tab opens and from the
 * "Sync now" button; throttled unless `force` is set.
 */
export async function syncGoogleComments(versionId: string, force = false) {
  await assertViewer();
  const version = await db.projectVersion.findUnique({ where: { id: versionId }, select: { projectId: true } });
  if (!version) return { linked: false, changed: false, error: "This version no longer exists." };
  const result = await syncVersionWithGoogle(versionId, { force });
  if (result.changed || result.error || force) revalidateVersion(version.projectId, versionId);
  return result;
}
