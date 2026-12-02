import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import type { DirectoryRow } from "@/lib/queries";
import { ApprovalBadge, CategoryBadge, ProjectStatusBadge, CATEGORY_ICON } from "@/components/status-badges";
import { Avatar, Badge, Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { safeUrl, timeAgo } from "@/lib/utils";

export function ProjectCard({ p }: { p: DirectoryRow }) {
  const Icon = CATEGORY_ICON[p.category];
  const tool = safeUrl(p.latest?.externalUrl);
  return (
    <Card className="group relative flex flex-col transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3 px-5 pt-5">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-map-stone-light text-map-charcoal">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] leading-snug font-semibold text-map-charcoal-deep">
            <Link href={`/projects/${p.id}`} className="after:absolute after:inset-0 hover:underline hover:decoration-map-gold hover:decoration-2">
              {p.title}
            </Link>
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={p.category} />
            <ProjectStatusBadge status={p.status} />
          </div>
        </div>
      </div>
      <p className="line-clamp-2 px-5 pt-3 text-sm text-muted-foreground">{p.summary}</p>
      <div className="flex flex-wrap gap-1 px-5 pt-3">
        {p.tags.slice(0, 4).map((t) => (
          <Badge key={t.id} variant="muted" className="font-normal">
            {t.name}
          </Badge>
        ))}
        {p.tags.length > 4 ? <span className="text-xs text-muted-foreground">+{p.tags.length - 4}</span> : null}
      </div>
      <div className="mt-auto px-5 pt-4 pb-4">
        {p.latest ? (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Latest version</p>
              <p className="truncate text-sm font-medium">
                <span className="font-mono">{p.latest.versionNumber}</span> · {p.latest.title}
              </p>
            </div>
            <ApprovalBadge status={p.latest.approvalStatus} />
          </div>
        ) : (
          <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm text-muted-foreground">No versions yet</p>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t px-5 py-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className="flex -space-x-1">
            {p.leads.slice(0, 3).map((l) => (
              <Avatar key={l.userId} name={l.user.name} className="size-6 text-[10px] ring-2 ring-card" />
            ))}
          </div>
          <span className="flex items-center gap-1">
            <Clock className="size-3.5" /> {timeAgo(p.updatedAt)}
          </span>
        </div>
        {tool ? (
          <Button asChild size="sm" variant="outline" className="relative z-10">
            <a href={tool} target="_blank" rel="noopener noreferrer" aria-label={`Launch ${p.title}`}>
              Launch <ArrowUpRight />
            </a>
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">
            {p.versionCount} version{p.versionCount === 1 ? "" : "s"}
          </span>
        )}
      </div>
    </Card>
  );
}

export function ProjectTable({ rows }: { rows: DirectoryRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[820px] text-sm">
        <thead>
          <tr className="border-b bg-muted/50 text-left text-xs tracking-wide text-muted-foreground uppercase">
            <th className="px-4 py-3 font-medium">Project</th>
            <th className="px-4 py-3 font-medium">Type</th>
            <th className="px-4 py-3 font-medium">Latest version</th>
            <th className="px-4 py-3 font-medium">Review</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Updated</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const tool = safeUrl(p.latest?.externalUrl);
            return (
              <tr key={p.id} className="border-b last:border-0 hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link href={`/projects/${p.id}`} className="font-medium text-map-charcoal-deep hover:underline hover:decoration-map-gold hover:decoration-2">
                    {p.title}
                  </Link>
                  <p className="line-clamp-1 max-w-md text-xs text-muted-foreground">{p.summary}</p>
                </td>
                <td className="px-4 py-3">
                  <CategoryBadge category={p.category} />
                </td>
                <td className="px-4 py-3">
                  {p.latest ? (
                    <Link href={`/projects/${p.id}/versions/${p.latest.id}`} className="hover:underline">
                      <span className="font-mono">{p.latest.versionNumber}</span>{" "}
                      <span className="text-muted-foreground">{p.latest.title}</span>
                    </Link>
                  ) : (
                    "Not set"
                  )}
                </td>
                <td className="px-4 py-3">{p.latest ? <ApprovalBadge status={p.latest.approvalStatus} /> : null}</td>
                <td className="px-4 py-3">
                  <ProjectStatusBadge status={p.status} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{timeAgo(p.updatedAt)}</td>
                <td className="px-4 py-3 text-right">
                  {tool ? (
                    <a href={tool} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium hover:underline">
                      Launch <ArrowUpRight className="size-3.5" />
                    </a>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
