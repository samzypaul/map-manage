import type { Metadata } from "next";
import Link from "next/link";
import { differenceInCalendarDays } from "date-fns";
import { CheckCircle2 } from "lucide-react";
import { db } from "@/lib/db";
import { CATEGORY_SELECT } from "@/lib/labels";
import { requireViewer } from "@/lib/session";
import type { Prisma } from "@/generated/prisma/client";
import { ApprovalBadge, CategoryBadge } from "@/components/status-badges";
import { Avatar, EmptyState } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Reviews" };

type Scope = "mine" | "all" | "decided";

export default async function ReviewsPage({ searchParams }: PageProps<"/reviews">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const defaultScope: Scope = viewer.role === "REVIEWER" ? "mine" : "all";
  const scope: Scope = sp.scope === "all" || sp.scope === "decided" || sp.scope === "mine" ? sp.scope : defaultScope;

  const where: Prisma.ProjectVersionWhereInput =
    scope === "decided"
      ? { approvalStatus: { not: "PENDING_REVIEW" }, decidedAt: { not: null } }
      : scope === "mine"
        ? { approvalStatus: "PENDING_REVIEW", reviewers: { some: { userId: viewer.id } } }
        : { approvalStatus: "PENDING_REVIEW" };

  const versions = await db.projectVersion.findMany({
    where,
    orderBy: scope === "decided" ? { decidedAt: "desc" } : { createdAt: "asc" },
    take: 100,
    include: {
      project: { select: { id: true, title: true, category: { select: CATEGORY_SELECT } } },
      reviewers: { include: { user: { select: { id: true, name: true } } } },
      decidedBy: { select: { name: true } },
      _count: { select: { comments: true } },
    },
  });

  const tabs: { key: Scope; label: string }[] = [
    { key: "mine", label: "Assigned to me" },
    { key: "all", label: "All pending" },
    { key: "decided", label: "Recently decided" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-map-charcoal-deep">Reviews &amp; sign off</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {scope === "decided" ? "Latest approvals and change requests." : "Oldest submissions first, so nothing waits too long."}
        </p>
      </div>

      <nav className="flex gap-1 border-b" aria-label="Review scope">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/reviews?scope=${t.key}`}
            aria-current={scope === t.key ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 border-transparent px-3 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground",
              scope === t.key && "border-map-gold text-map-charcoal-deep",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {versions.length === 0 ? (
        <EmptyState icon={<CheckCircle2 />} title={scope === "decided" ? "No decisions yet" : "Nothing waiting"}>
          {scope === "mine" ? "No versions are currently waiting for your sign off." : "Check back later."}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-xs tracking-wide text-muted-foreground uppercase">
                <th className="px-4 py-3 font-medium">Project &amp; version</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">{scope === "decided" ? "Decision" : "Waiting"}</th>
                <th className="px-4 py-3 font-medium">Reviewers</th>
                <th className="px-4 py-3 font-medium">Feedback</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {versions.map((v) => {
                const waiting = differenceInCalendarDays(new Date(), v.createdAt);
                const href = `/projects/${v.project.id}/versions/${v.id}?tab=review`;
                return (
                  <tr key={v.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link href={href} className="font-medium text-map-charcoal-deep hover:underline hover:decoration-map-gold hover:decoration-2">
                        {v.project.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        <span className="font-mono">{v.versionNumber}</span> · {v.title}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <CategoryBadge category={v.project.category} />
                    </td>
                    <td className="px-4 py-3">
                      {scope === "decided" ? (
                        <div>
                          <ApprovalBadge status={v.approvalStatus} />
                          <p className="mt-1 text-xs text-muted-foreground">
                            {v.decidedBy?.name} · {formatDate(v.decidedAt)}
                          </p>
                        </div>
                      ) : (
                        <span className={cn("text-sm", waiting > 14 ? "font-medium text-red-700" : waiting > 7 ? "font-medium text-amber-700" : "")}>
                          {waiting === 0 ? "Today" : `${waiting} day${waiting === 1 ? "" : "s"}`}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex -space-x-1.5">
                        {v.reviewers.map((r) => (
                          <Avatar key={r.userId} name={r.user.name} className={cn("size-7 text-[10px] ring-2 ring-card", r.userId === viewer.id && "ring-map-gold")} />
                        ))}
                        {v.reviewers.length === 0 ? <span className="text-xs text-muted-foreground">Any reviewer</span> : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{v._count.comments}</td>
                    <td className="px-4 py-3 text-right">
                      <Button asChild size="sm" variant={scope === "decided" ? "outline" : "default"}>
                        <Link href={href}>{scope === "decided" ? "View" : "Review now"}</Link>
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
