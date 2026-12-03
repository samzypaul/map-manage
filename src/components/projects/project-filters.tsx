"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, List, Loader2, X } from "lucide-react";
import { APPROVAL, PROJECT_STATUS, enumKeys } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/primitives";
import { SearchSuggest } from "@/components/search/search-suggest";
import { cn } from "@/lib/utils";

export function ProjectFilters({ tags, categories }: { tags: string[]; categories: { slug: string; plural: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();
  const view = sp.get("view") === "list" ? "list" : "grid";

  function set(key: string, value: string | null) {
    const next = new URLSearchParams(sp.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  const active = ["q", "owner", "category", "status", "tag", "review"].some((k) => sp.get(k));

  return (
    <div className="rounded-xl border bg-card p-3">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <SearchSuggest
          key={sp.get("q") ?? ""}
          defaultValue={sp.get("q") ?? ""}
          placeholder="Filter by title, tag, person…"
          ariaLabel="Filter projects"
          className="flex-1"
          inputClassName="h-9 rounded-md border border-input bg-card py-1 text-sm shadow-xs placeholder:text-muted-foreground/80 focus-visible:border-map-gold focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-map-gold/40"
          onSearch={(q) => set("q", q || null)}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <NativeSelect aria-label="Whose projects" value={sp.get("owner") ?? ""} onChange={(e) => set("owner", e.target.value || null)} className="sm:w-40">
            <option value="">Everyone’s projects</option>
            <option value="mine">My projects</option>
          </NativeSelect>
          <NativeSelect aria-label="Category" value={sp.get("category") ?? ""} onChange={(e) => set("category", e.target.value || null)} className="sm:w-44">
            <option value="">All types</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.plural}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label="Project status" value={sp.get("status") ?? ""} onChange={(e) => set("status", e.target.value || null)} className="sm:w-40">
            <option value="">Active projects</option>
            <option value="ALL">All incl. archived</option>
            {enumKeys(PROJECT_STATUS).map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS[s].label}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label="Latest version review status" value={sp.get("review") ?? ""} onChange={(e) => set("review", e.target.value || null)} className="sm:w-44">
            <option value="">Any review status</option>
            {enumKeys(APPROVAL).map((a) => (
              <option key={a} value={a}>
                {APPROVAL[a].label}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label="Tag" value={sp.get("tag") ?? ""} onChange={(e) => set("tag", e.target.value || null)} className="sm:w-40">
            <option value="">Any tag</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex items-center gap-2">
          {pending ? <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Updating" /> : null}
          {active ? (
            <Button variant="ghost" size="sm" onClick={() => startTransition(() => router.replace(`${pathname}${view === "list" ? "?view=list" : ""}`))}>
              <X /> Clear
            </Button>
          ) : null}
          <div className="flex rounded-md border p-0.5" role="group" aria-label="View">
            {(["grid", "list"] as const).map((v) => (
              <button
                key={v}
                onClick={() => set("view", v === "grid" ? null : "list")}
                aria-pressed={view === v}
                aria-label={v === "grid" ? "Grid view" : "List view"}
                className={cn("rounded px-2 py-1 text-muted-foreground", view === v && "bg-map-charcoal text-white")}
              >
                {v === "grid" ? <LayoutGrid className="size-4" /> : <List className="size-4" />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
