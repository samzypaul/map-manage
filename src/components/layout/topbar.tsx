"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogOut, Menu, UserRound } from "lucide-react";
import { SearchSuggest } from "@/components/search/search-suggest";
import { logout } from "@/actions/auth";
import type { Viewer } from "@/lib/permissions";
import { ROLE } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/primitives";
import { Dialog, DialogTitle, SheetContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AssistantLauncher } from "@/components/assistant/assistant-panel";
import { MapLogo, HubWordmark } from "./map-logo";
import { SidebarNav, type NavData } from "./sidebar-nav";

function GlobalSearch() {
  const router = useRouter();
  const sp = useSearchParams();
  return (
    <SearchSuggest
      id="global-search"
      key={sp.get("q") ?? ""}
      defaultValue={sp.get("q") ?? ""}
      ariaLabel="Search projects"
      placeholder="Search projects, tools, papers, tags…"
      className="w-full max-w-xl"
      inputClassName="h-10 rounded-lg border border-input bg-muted/60 text-sm placeholder:text-muted-foreground focus-visible:border-map-gold focus-visible:bg-card focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-map-gold/40"
      onSearch={(q) => router.push(q ? `/projects?q=${encodeURIComponent(q)}` : "/projects")}
    />
  );
}

export function Topbar({ viewer, nav }: { viewer: Viewer; nav: NavData }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur md:px-8">
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
          <Menu />
        </Button>
        <SheetContent side="left" className="p-4" aria-describedby={undefined}>
          <DialogTitle className="sr-only">Navigation</DialogTitle>
          <div className="mb-4 px-2">
            <MapLogo height={28} />
            <HubWordmark className="mt-1 block" />
          </div>
          <Suspense>
            <SidebarNav data={nav} onNavigate={() => setMobileOpen(false)} />
          </Suspense>
        </SheetContent>
      </Dialog>

      <Suspense fallback={<div className="h-10 w-full max-w-xl" />}>
        <GlobalSearch />
      </Suspense>

      <div className="ml-auto flex items-center gap-2">
        <AssistantLauncher />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-full p-0.5 pr-0.5 hover:bg-muted md:pr-3" aria-label="Account menu">
              <Avatar name={viewer.name} />
              <span className="hidden text-left leading-tight md:block">
                <span className="block text-sm font-medium">{viewer.name}</span>
                <span className="block text-xs text-muted-foreground">{ROLE[viewer.role].label}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64">
            <DropdownMenuLabel>
              <span className="block font-medium">{viewer.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{viewer.email}</span>
              <span className="mt-2 block text-xs text-muted-foreground">{ROLE[viewer.role].description}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/profile">
                <UserRound /> My profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void logout()}>
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
