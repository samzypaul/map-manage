import { cache } from "react";
import { db } from "@/lib/db";
import { CATEGORY_SELECT } from "@/lib/labels";

/** All categories in display order, with a count of active (not archived) projects. */
export const listCategories = cache(async () => {
  const rows = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    select: { ...CATEGORY_SELECT, _count: { select: { projects: { where: { status: { not: "ARCHIVED" } } } } } },
  });
  return rows.map(({ _count, ...c }) => ({ ...c, activeCount: _count.projects }));
});
export type CategoryWithCount = Awaited<ReturnType<typeof listCategories>>[number];
