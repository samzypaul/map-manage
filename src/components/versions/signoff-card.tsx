import { CheckCircle2, CircleDot, Clock, Send, XCircle } from "lucide-react";
import type { VersionWorkspace } from "@/lib/queries";
import { can, type Viewer } from "@/lib/permissions";
import { ApprovalBadge } from "@/components/status-badges";
import { Avatar, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { formatDate, formatDateTime } from "@/lib/utils";
import { DecisionForm } from "./approval-widget";

type Decision = { kind: "APPROVAL" | "REVISION_REQUEST" | "PUBLISHED" | "REOPENED"; who: string; at: Date; note?: string };

export function SignoffCard({ v, viewer }: { v: VersionWorkspace; viewer: Viewer }) {
  const decisions = v.comments.filter((c) => c.recommendationType === "APPROVAL" || c.recommendationType === "REVISION_REQUEST");
  const latestBy = new Map<string, (typeof decisions)[number]>();
  for (const d of decisions) latestBy.set(d.authorId ?? d.id, d); // ascending order → last wins

  const log: Decision[] = [
    ...decisions.map((d) => ({
      kind: d.recommendationType as "APPROVAL" | "REVISION_REQUEST",
      who: d.author?.name ?? d.externalAuthorName ?? "Unknown",
      at: d.createdAt,
      note: d.content,
    })),
    ...v.comments
      .filter((c) => c.recommendationType === "COMMENT" && c.content === "Reopened this version for review.")
      .map((c) => ({ kind: "REOPENED" as const, who: c.author?.name ?? c.externalAuthorName ?? "Unknown", at: c.createdAt })),
    { kind: "PUBLISHED" as const, who: v.createdBy?.name ?? "Admin", at: v.createdAt },
  ].sort((a, b) => +b.at - +a.at);

  const isAssigned = v.reviewers.some((r) => r.userId === viewer.id);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b bg-muted/40 pb-4">
        <CardTitle className="text-sm tracking-wide text-muted-foreground uppercase">Sign off</CardTitle>
        <div className="mt-1 flex items-center justify-between gap-2">
          <ApprovalBadge status={v.approvalStatus} className="px-3 py-1 text-sm" />
        </div>
        {v.decidedBy && v.decidedAt && v.approvalStatus !== "PENDING_REVIEW" ? (
          <p className="mt-2 text-xs text-muted-foreground">
            by <span className="font-medium text-foreground">{v.decidedBy.name}</span> · {formatDateTime(v.decidedAt)}
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Awaiting a decision from senior management.</p>
        )}
      </CardHeader>

      <CardContent className="space-y-5">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Requested reviewers</p>
          {v.reviewers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No specific reviewers assigned. Any senior reviewer can sign off.</p>
          ) : (
            <ul className="space-y-2">
              {v.reviewers.map((r) => {
                const d = latestBy.get(r.userId);
                return (
                  <li key={r.userId} className="flex items-center gap-2.5">
                    <Avatar name={r.user.name} className="size-7 text-[10px]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {r.user.name}
                        {r.userId === viewer.id ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{r.user.jobTitle}</p>
                    </div>
                    {d?.recommendationType === "APPROVAL" ? (
                      <span className="flex items-center gap-1 text-xs font-medium text-emerald-800">
                        <CheckCircle2 className="size-4" /> {formatDate(d.createdAt, "d MMM")}
                      </span>
                    ) : d?.recommendationType === "REVISION_REQUEST" ? (
                      <span className="flex items-center gap-1 text-xs font-medium text-red-800">
                        <XCircle className="size-4" /> {formatDate(d.createdAt, "d MMM")}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="size-4" /> Awaiting
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {can.decideApproval(viewer) || viewer.role === "ADMIN" ? (
          <div className="rounded-lg border bg-muted/30 p-3">
            {isAssigned && v.approvalStatus === "PENDING_REVIEW" ? (
              <p className="mb-2 rounded-md bg-map-gold-soft px-2 py-1 text-xs font-medium text-map-gold-deep">Your sign off has been requested.</p>
            ) : null}
            <DecisionForm
              versionId={v.id}
              current={v.approvalStatus}
              canDecide={can.decideApproval(viewer)}
              canReopen={viewer.role === "ADMIN"}
            />
          </div>
        ) : (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            Sign off is given by senior reviewers. You can still comment and recommend in the Review tab.
          </p>
        )}

        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Audit trail</p>
          <ol className="space-y-2.5 border-l pl-4">
            {log.map((e, i) => (
              <li key={i} className="relative text-xs">
                <span className="absolute top-0.5 -left-[22px] flex size-3 items-center justify-center rounded-full bg-card">
                  {e.kind === "APPROVAL" ? (
                    <CheckCircle2 className="size-3 text-emerald-600" />
                  ) : e.kind === "REVISION_REQUEST" ? (
                    <XCircle className="size-3 text-red-600" />
                  ) : e.kind === "PUBLISHED" ? (
                    <Send className="size-3 text-map-stone" />
                  ) : (
                    <CircleDot className="size-3 text-sky-600" />
                  )}
                </span>
                <p>
                  <span className="font-medium">{e.who}</span>{" "}
                  {e.kind === "APPROVAL"
                    ? "approved"
                    : e.kind === "REVISION_REQUEST"
                      ? "requested changes"
                      : e.kind === "PUBLISHED"
                        ? "published this version"
                        : "reopened review"}
                </p>
                <p className="text-muted-foreground">{formatDateTime(e.at)}</p>
              </li>
            ))}
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
