import type { VersionWorkspace } from "@/lib/queries";
import { can, type Viewer } from "@/lib/permissions";
import { Avatar, EmptyState } from "@/components/ui/primitives";
import { CommentTypeBadge, RoleBadge } from "@/components/status-badges";
import { CommentForm, DeleteCommentButton, ReplyToggle } from "./comment-form";
import { cn, formatDateTime, timeAgo } from "@/lib/utils";
import { Link2, MessagesSquare } from "lucide-react";
import { GoogleSyncBar } from "./google-sync-bar";
import { googleServiceAccountEmail, isGoogleSyncConfigured } from "@/lib/google-drive";
import { googleDocIdFromUrl, safeUrl } from "@/lib/utils";

type C = VersionWorkspace["comments"][number] | VersionWorkspace["comments"][number]["replies"][number];

const accent: Record<string, string> = {
  APPROVAL: "border-l-emerald-500 bg-emerald-50/40",
  REVISION_REQUEST: "border-l-red-500 bg-red-50/40",
  RECOMMENDATION: "border-l-map-gold bg-map-gold-soft/30",
  COMMENT: "border-l-transparent",
};

function CommentBody({ c, viewer, versionId, isReply }: { c: C; viewer: Viewer; versionId: string; isReply?: boolean }) {
  const isDecision = c.recommendationType === "APPROVAL" || c.recommendationType === "REVISION_REQUEST";
  const name = c.author?.name ?? c.externalAuthorName ?? "Google Docs user";
  const inGoogle = c.source === "HUB" && !!(isReply ? c.googleReplyId : c.googleCommentId) && !(isReply ? c.googleReplyId : c.googleCommentId)!.startsWith("pending:");
  return (
    <div className={cn("flex gap-3 rounded-lg border-l-4 py-3 pr-3 pl-3", accent[c.recommendationType])}>
      <Avatar name={name} className={isReply ? "size-7 text-[10px]" : undefined} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-semibold">{name}</span>
          {c.author ? <RoleBadge role={c.author.role} className="px-1.5 py-0 text-[10px]" /> : null}
          {c.source === "GOOGLE" ? (
            <span className="rounded-full border border-[#1a73e8]/30 bg-[#e8f0fe] px-1.5 text-[10px] font-medium leading-4 text-[#174ea6]">
              From Google Docs
            </span>
          ) : null}
          {c.recommendationType !== "COMMENT" ? <CommentTypeBadge type={c.recommendationType} /> : null}
          <time dateTime={c.createdAt.toISOString()} title={formatDateTime(c.createdAt)} className="text-xs text-muted-foreground">
            {timeAgo(c.createdAt)}
          </time>
          {inGoogle ? (
            <span title="Also posted in the Google Doc" className="text-muted-foreground">
              <Link2 className="size-3.5" />
              <span className="sr-only">Also posted in the Google Doc</span>
            </span>
          ) : null}
          {!isDecision && can.deleteComment(viewer, { authorId: c.authorId, source: c.source }) ? (
            <span className="ml-auto">
              <DeleteCommentButton commentId={c.id} />
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm leading-6 whitespace-pre-wrap">{c.content}</p>
        {!isReply ? (
          <div className="mt-1.5">
            <ReplyToggle versionId={versionId} parentId={c.id} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ReviewThread({ v, viewer }: { v: VersionWorkspace; viewer: Viewer }) {
  const docUrl = safeUrl(v.documentUrl);
  const isGoogleDoc = !!googleDocIdFromUrl(docUrl);
  return (
    <div className="space-y-5">
      {isGoogleDoc && docUrl ? (
        <GoogleSyncBar
          versionId={v.id}
          docUrl={docUrl}
          configured={isGoogleSyncConfigured()}
          serviceAccountEmail={googleServiceAccountEmail()}
          lastSyncedAt={v.googleSyncedAt?.toISOString() ?? null}
          error={v.googleSyncError}
        />
      ) : null}
      <div className="rounded-xl border bg-card p-4">
        <p className="mb-2 text-sm font-medium text-map-charcoal-deep">Add feedback</p>
        <CommentForm versionId={v.id} />
      </div>

      {v.comments.length === 0 ? (
        <EmptyState icon={<MessagesSquare />} title="No feedback yet">
          Comments, recommendations and sign off decisions for this version will appear here.
        </EmptyState>
      ) : (
        <ol className="space-y-3">
          {[...v.comments].reverse().map((c) => (
            <li key={c.id} className="rounded-xl border bg-card p-1">
              <CommentBody c={c} viewer={viewer} versionId={v.id} />
              {c.replies.length ? (
                <ol className="ml-8 space-y-1 border-l pb-1 pl-3">
                  {c.replies.map((r) => (
                    <li key={r.id}>
                      <CommentBody c={r} viewer={viewer} versionId={v.id} isReply />
                    </li>
                  ))}
                </ol>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
