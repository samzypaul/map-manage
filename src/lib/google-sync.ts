import { db } from "@/lib/db";
import { ROLE } from "@/lib/labels";
import { googleDocIdFromUrl } from "@/lib/utils";
import * as drive from "@/lib/google-drive";
import type { CommentType, Role } from "@/generated/prisma/enums";

/**
 * Two way sync between a version's review thread and its linked Google Doc.
 *
 *  Hub → Google  every hub comment, reply and sign off decision is posted to
 *                the Doc by the service account, prefixed with the author's
 *                name. Deleting it in the hub deletes it in Google.
 *  Google → Hub  comments and replies written in Google Docs are pulled into
 *                the thread (matched to hub users by email when possible).
 *                Edits and deletions in Google are mirrored.
 *
 * Google's API can't anchor new comments to text, so hub comments appear as
 * whole document comments in Google.
 */

const PULL_THROTTLE_MS = 30_000;
const PENDING = "pending:"; // claim marker while a push is in flight
const STALE_PENDING_MS = 10 * 60_000;

const TYPE_TAG: Record<CommentType, string> = {
  COMMENT: "",
  RECOMMENDATION: " · Recommendation",
  APPROVAL: " · Approved",
  REVISION_REQUEST: " · Changes requested",
};

function formatForGoogle(c: { content: string; recommendationType: CommentType; author: { name: string; role: Role } | null }) {
  const who = c.author ? `${c.author.name}, ${ROLE[c.author.role].label}` : "MAP Hub";
  return `[MAP Hub] ${who}${TYPE_TAG[c.recommendationType]}\n\n${c.content}`;
}

async function linkedDoc(versionId: string) {
  const v = await db.projectVersion.findUnique({ where: { id: versionId }, select: { documentUrl: true } });
  return googleDocIdFromUrl(v?.documentUrl);
}

async function recordError(versionId: string, err: unknown) {
  const message = err instanceof Error ? err.message : "Google sync failed.";
  console.error("[google-sync]", versionId, err);
  await db.projectVersion.update({ where: { id: versionId }, data: { googleSyncError: message } }).catch(() => {});
  return message;
}

/** Atomically mark a comment as being pushed, so two requests can't post it twice. */
async function claim(commentId: string, field: "googleCommentId" | "googleReplyId") {
  const stale = PENDING + new Date(Date.now() - STALE_PENDING_MS).toISOString();
  const { count } = await db.reviewComment.updateMany({
    where: { id: commentId, OR: [{ [field]: null }, { [field]: { startsWith: PENDING, lt: stale } }] },
    data: { [field]: PENDING + new Date().toISOString() },
  });
  return count === 1;
}

/* ── Hub → Google ────────────────────────────────────────────────────────── */

async function pushOne(fileId: string, commentId: string) {
  const c = await db.reviewComment.findUnique({
    where: { id: commentId },
    include: { author: { select: { name: true, role: true } }, parent: { select: { googleCommentId: true } } },
  });
  if (!c || c.source !== "HUB") return;

  if (!c.parentId) {
    if (c.googleCommentId && !c.googleCommentId.startsWith(PENDING)) return;
    if (!(await claim(c.id, "googleCommentId"))) return;
    try {
      const res = await drive.createComment(fileId, formatForGoogle(c));
      await db.reviewComment.update({ where: { id: c.id }, data: { googleCommentId: res.id } });
    } catch (e) {
      await db.reviewComment.update({ where: { id: c.id }, data: { googleCommentId: null } });
      throw e;
    }
    return;
  }

  const threadId = c.parent?.googleCommentId;
  if (!threadId || threadId.startsWith(PENDING)) return; // parent not in Google yet; retried on next sync
  if (c.googleReplyId && !c.googleReplyId.startsWith(PENDING)) return;
  if (!(await claim(c.id, "googleReplyId"))) return;
  try {
    const res = await drive.createReply(fileId, threadId, formatForGoogle(c));
    await db.reviewComment.update({ where: { id: c.id }, data: { googleCommentId: threadId, googleReplyId: res.id } });
  } catch (e) {
    await db.reviewComment.update({ where: { id: c.id }, data: { googleReplyId: null } });
    throw e;
  }
}

/**
 * Copy one new hub comment to the linked Google Doc. Never throws: returns a
 * warning message if Google rejected it (the hub comment is kept either way).
 */
export async function pushCommentToGoogle(versionId: string, commentId: string): Promise<string | null> {
  if (!drive.isGoogleSyncConfigured()) return null;
  const fileId = await linkedDoc(versionId);
  if (!fileId) return null;
  try {
    await pushOne(fileId, commentId);
    return null;
  } catch (e) {
    return recordError(versionId, e);
  }
}

/** Push any hub comments that never reached Google (e.g. added before the Doc was linked). */
async function pushPending(fileId: string, versionId: string) {
  const topLevel = await db.reviewComment.findMany({
    where: { versionId, source: "HUB", parentId: null, OR: [{ googleCommentId: null }, { googleCommentId: { startsWith: PENDING } }] },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  for (const c of topLevel) await pushOne(fileId, c.id);

  const replies = await db.reviewComment.findMany({
    where: { versionId, source: "HUB", parentId: { not: null }, OR: [{ googleReplyId: null }, { googleReplyId: { startsWith: PENDING } }] },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  for (const r of replies) await pushOne(fileId, r.id);
}

/** Remove a hub comment's copy from Google before it's deleted in the hub. Returns a warning or null. */
export async function deleteCommentFromGoogle(commentId: string): Promise<string | null> {
  if (!drive.isGoogleSyncConfigured()) return null;
  const c = await db.reviewComment.findUnique({
    where: { id: commentId },
    select: { versionId: true, source: true, parentId: true, googleCommentId: true, googleReplyId: true },
  });
  if (!c || c.source !== "HUB" || !c.googleCommentId || c.googleCommentId.startsWith(PENDING)) return null;
  const fileId = await linkedDoc(c.versionId);
  if (!fileId) return null;
  try {
    if (c.parentId) {
      if (c.googleReplyId && !c.googleReplyId.startsWith(PENDING)) await drive.deleteReply(fileId, c.googleCommentId, c.googleReplyId);
    } else {
      await drive.deleteComment(fileId, c.googleCommentId);
    }
    return null;
  } catch (e) {
    if (e instanceof drive.GoogleDriveError && e.status === 404) return null; // already gone in Google
    return `Deleted here, but the copy in Google Docs couldn’t be removed: ${e instanceof Error ? e.message : "unknown error"}`;
  }
}

/* ── Google → Hub ────────────────────────────────────────────────────────── */

export type SyncResult = { linked: boolean; changed: boolean; skipped?: boolean; error?: string };

function googleText(c: drive.DriveComment | drive.DriveReply, quoted?: string) {
  const body = (c.content ?? "").trim();
  const q = quoted?.trim();
  return q ? `On “${q.length > 300 ? `${q.slice(0, 300)}…` : q}”:\n${body}` : body;
}

/**
 * Pull comments from the linked Google Doc into the hub, then push any hub
 * comments that haven't reached Google. Throttled unless `force` is set.
 */
export async function syncVersionWithGoogle(versionId: string, { force = false } = {}): Promise<SyncResult> {
  if (!drive.isGoogleSyncConfigured()) return { linked: false, changed: false };
  const fileId = await linkedDoc(versionId);
  if (!fileId) return { linked: false, changed: false };

  // Claim the sync window so concurrent page loads don't import the same comment twice.
  const cutoff = new Date(Date.now() - (force ? 3_000 : PULL_THROTTLE_MS));
  const { count } = await db.projectVersion.updateMany({
    where: { id: versionId, OR: [{ googleSyncedAt: null }, { googleSyncedAt: { lt: cutoff } }] },
    data: { googleSyncedAt: new Date() },
  });
  if (count === 0) return { linked: true, changed: false, skipped: true };

  try {
    let changed = false;
    const [remote, existing, users] = await Promise.all([
      drive.listComments(fileId),
      db.reviewComment.findMany({
        where: { versionId, googleCommentId: { not: null } },
        select: { id: true, parentId: true, source: true, content: true, googleCommentId: true, googleReplyId: true },
      }),
      db.user.findMany({ select: { id: true, email: true } }),
    ]);
    const userByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.id]));
    const topByGoogleId = new Map(existing.filter((c) => !c.parentId).map((c) => [c.googleCommentId!, c]));
    const replyByGoogleId = new Map(existing.filter((c) => c.parentId && c.googleReplyId).map((c) => [c.googleReplyId!, c]));

    const authorFields = (a?: drive.DriveAuthor) => {
      const id = a?.emailAddress ? userByEmail.get(a.emailAddress.toLowerCase()) : undefined;
      return id ? { authorId: id, externalAuthorName: null } : { authorId: null, externalAuthorName: a?.displayName || "Google Docs user" };
    };

    for (const gc of remote) {
      let top = topByGoogleId.get(gc.id);

      if (gc.deleted) {
        if (top?.source === "GOOGLE") {
          await db.reviewComment.delete({ where: { id: top.id } });
          changed = true;
        }
        continue;
      }

      const text = googleText(gc, gc.quotedFileContent?.value);
      if (!top && !gc.author?.me && text) {
        const created = await db.reviewComment.create({
          data: { versionId, source: "GOOGLE", googleCommentId: gc.id, content: text, createdAt: new Date(gc.createdTime), ...authorFields(gc.author) },
          select: { id: true, parentId: true, source: true, content: true, googleCommentId: true, googleReplyId: true },
        });
        top = created;
        changed = true;
      } else if (top?.source === "GOOGLE" && text && top.content !== text) {
        await db.reviewComment.update({ where: { id: top.id }, data: { content: text } });
        changed = true;
      }
      if (!top) continue;

      for (const gr of gc.replies ?? []) {
        const mine = replyByGoogleId.get(gr.id);
        if (gr.deleted) {
          if (mine?.source === "GOOGLE") {
            await db.reviewComment.delete({ where: { id: mine.id } });
            changed = true;
          }
          continue;
        }
        const rText = googleText(gr);
        if (!rText || gr.author?.me) continue; // status only replies ("resolved") and our own posts
        if (!mine) {
          await db.reviewComment.create({
            data: {
              versionId,
              parentId: top.id,
              source: "GOOGLE",
              googleCommentId: gc.id,
              googleReplyId: gr.id,
              content: rText,
              createdAt: new Date(gr.createdTime),
              ...authorFields(gr.author),
            },
          });
          changed = true;
        } else if (mine.source === "GOOGLE" && mine.content !== rText) {
          await db.reviewComment.update({ where: { id: mine.id }, data: { content: rText } });
          changed = true;
        }
      }
    }

    await pushPending(fileId, versionId);
    await db.projectVersion.update({ where: { id: versionId }, data: { googleSyncError: null } });
    return { linked: true, changed };
  } catch (e) {
    return { linked: true, changed: false, error: await recordError(versionId, e) };
  }
}
