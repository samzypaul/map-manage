"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ClipboardCheck,
  FolderKanban,
  Home,
  ListTodo,
  PlusCircle,
  Tags,
  Users,
} from "lucide-react";
import type { Role } from "@/generated/prisma/enums";
import { categoryIcon } from "@/components/status-badges";
import { cn } from "@/lib/utils";

export type NavData = {
  role: Role;
  categories: { slug: string; plural: string; icon: string; count: number }[];
  canManageCategories: boolean;
  pendingForMe: number;
  myOpenTasks: number;
};

function NavLink({
  href,
  active,
  icon: Icon,
  children,
  count,
  onNavigate,
}: {
  href: string;
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  count?: number;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        active && "bg-map-gold-soft/70 text-map-charcoal-deep",
      )}
    >
      {active ? <span className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-map-gold" aria-hidden /> : null}
      <Icon className={cn("size-4 shrink-0", active ? "text-map-charcoal" : "text-map-stone group-hover:text-map-charcoal")} />
      <span className="truncate">{children}</span>
      {count ? (
        <span
          className={cn(
            "ml-auto min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 font-semibold",
            active ? "bg-map-charcoal text-white" : "bg-muted text-muted-foreground",
          )}
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="px-3 pt-5 pb-1.5 text-[11px] font-semibold tracking-[0.12em] text-map-stone uppercase">{children}</p>;
}

export function SidebarNav({ data, onNavigate }: { data: NavData; onNavigate?: () => void }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const category = sp.get("category");
  const isProjects = pathname === "/projects";

  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      <NavLink href="/" icon={Home} active={pathname === "/"} onNavigate={onNavigate}>
        Overview
      </NavLink>
      <NavLink
        href="/projects"
        icon={FolderKanban}
        active={(isProjects && !category) || (pathname.startsWith("/projects/") && pathname !== "/projects/new")}
        onNavigate={onNavigate}
      >
        All projects
      </NavLink>
      <NavLink href="/reviews" icon={ClipboardCheck} active={pathname === "/reviews"} count={data.pendingForMe} onNavigate={onNavigate}>
        {data.role === "MEMBER" ? "Review queue" : "Awaiting my review"}
      </NavLink>
      {data.role !== "REVIEWER" ? (
        <NavLink href="/tasks" icon={ListTodo} active={pathname === "/tasks"} count={data.myOpenTasks} onNavigate={onNavigate}>
          My tasks
        </NavLink>
      ) : null}

      <SectionLabel>Browse by type</SectionLabel>
      {data.categories.map((c) => (
        <NavLink
          key={c.slug}
          href={`/projects?category=${c.slug}`}
          icon={categoryIcon(c.icon)}
          active={isProjects && category === c.slug}
          count={c.count || undefined}
          onNavigate={onNavigate}
        >
          {c.plural}
        </NavLink>
      ))}

      {data.role === "ADMIN" || data.canManageCategories ? (
        <>
          <SectionLabel>{data.role === "ADMIN" ? "Admin" : "Manage"}</SectionLabel>
          {data.role === "ADMIN" ? (
            <NavLink href="/projects/new" icon={PlusCircle} active={pathname === "/projects/new"} onNavigate={onNavigate}>
              New project
            </NavLink>
          ) : null}
          {data.canManageCategories ? (
            <NavLink href="/categories" icon={Tags} active={pathname === "/categories"} onNavigate={onNavigate}>
              Categories
            </NavLink>
          ) : null}
          {data.role === "ADMIN" ? (
            <NavLink href="/admin/users" icon={Users} active={pathname.startsWith("/admin/users")} onNavigate={onNavigate}>
              Users &amp; roles
            </NavLink>
          ) : null}
        </>
      ) : null}
    </nav>
  );
}
