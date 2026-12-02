import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireViewer } from "@/lib/session";
import { can } from "@/lib/permissions";
import { CATEGORY_SELECT } from "@/lib/labels";
import { categoryIcon } from "@/components/status-badges";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/primitives";
import { AddCategoryForm, DeleteCategoryButton, EditCategoryButton } from "@/components/categories/category-controls";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const viewer = await requireViewer();
  if (!can.manageCategories(viewer)) notFound();

  const categories = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    select: { ...CATEGORY_SELECT, _count: { select: { projects: true } } },
  });

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-map-charcoal-deep">Categories</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Project types shown in the menu and on every project. Admins and researchers or developers can manage them.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add a category</CardTitle>
          <CardDescription>For example Dataset, Report, Training material or Code library.</CardDescription>
        </CardHeader>
        <CardContent>
          <AddCategoryForm />
        </CardContent>
      </Card>

      <Card className="divide-y">
        {categories.map((c) => {
          const Icon = categoryIcon(c.icon);
          const { _count, ...info } = c;
          return (
            <div key={c.id} className="flex items-center gap-3 px-5 py-3">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-map-stone-light text-map-charcoal">
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.label}</p>
                <p className="text-xs text-muted-foreground">
                  Menu name: {c.plural} ·{" "}
                  <Link href={`/projects?category=${c.slug}`} className="underline decoration-map-gold underline-offset-2 hover:decoration-map-charcoal">
                    {_count.projects} project{_count.projects === 1 ? "" : "s"}
                  </Link>
                </p>
              </div>
              <EditCategoryButton category={info} />
              <DeleteCategoryButton id={c.id} label={c.label} projectCount={_count.projects} />
            </div>
          );
        })}
        {categories.length === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground">No categories yet. Add the first one above.</p> : null}
      </Card>
    </div>
  );
}
