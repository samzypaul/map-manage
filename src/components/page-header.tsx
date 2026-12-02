import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 ? <ChevronRight className="size-3.5 text-map-stone" aria-hidden /> : null}
            {it.href ? (
              <Link href={it.href} className="hover:text-foreground hover:underline">
                {it.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-foreground">
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Notice({ tone = "success", children, className }: { tone?: "success" | "info"; children: React.ReactNode; className?: string }) {
  return (
    <div
      role="status"
      className={cn(
        "rounded-lg border px-4 py-3 text-sm",
        tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-map-gold/60 bg-map-gold-soft text-map-charcoal-deep",
        className,
      )}
    >
      {children}
    </div>
  );
}
