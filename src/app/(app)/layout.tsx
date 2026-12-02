import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/session";
import { MapLogo, HubWordmark } from "@/components/layout/map-logo";
import { SidebarNav, type NavData } from "@/components/layout/sidebar-nav";
import { Topbar } from "@/components/layout/topbar";
import type { ProjectCategory } from "@/generated/prisma/enums";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();

  const [byCategory, pendingForMe, pendingAll, myOpenTasks] = await Promise.all([
    db.project.groupBy({ by: ["category"], where: { status: { not: "ARCHIVED" } }, _count: { _all: true } }),
    db.projectVersion.count({
      where: { approvalStatus: "PENDING_REVIEW", reviewers: { some: { userId: viewer.id } } },
    }),
    db.projectVersion.count({ where: { approvalStatus: "PENDING_REVIEW" } }),
    viewer.role === "REVIEWER"
      ? Promise.resolve(0)
      : db.task.count({ where: { assigneeId: viewer.id, status: { not: "DONE" } } }),
  ]);

  const nav: NavData = {
    role: viewer.role,
    categoryCounts: Object.fromEntries(byCategory.map((g) => [g.category, g._count._all])) as Partial<
      Record<ProjectCategory, number>
    >,
    pendingForMe: viewer.role === "MEMBER" ? pendingAll : pendingForMe,
    myOpenTasks,
  };

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-sidebar md:flex">
        <Link href="/" className="block px-6 pt-6 pb-5" aria-label="MAP Hub home">
          <MapLogo height={30} priority />
          <HubWordmark className="mt-2 block" />
        </Link>
        <div className="flex-1 overflow-y-auto px-3 pb-6">
          <Suspense>
            <SidebarNav data={nav} />
          </Suspense>
        </div>
        <div className="border-t px-6 py-4 text-xs text-muted-foreground">
          Malaria Atlas Project · internal
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar viewer={viewer} nav={nav} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
