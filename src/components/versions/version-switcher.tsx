"use client";

import Link from "next/link";
import { Check, ChevronDown, History } from "lucide-react";
import type { ApprovalStatus } from "@/generated/prisma/enums";
import { APPROVAL } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function VersionSwitcher({
  projectId,
  currentId,
  versions,
}: {
  projectId: string;
  currentId: string;
  versions: { id: string; versionNumber: string; title: string; approvalStatus: ApprovalStatus }[];
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <History /> {versions.length} version{versions.length === 1 ? "" : "s"} <ChevronDown className="opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Switch version</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {versions.map((v, i) => (
          <DropdownMenuItem key={v.id} asChild>
            <Link href={`/projects/${projectId}/versions/${v.id}`} className="flex items-start gap-2">
              <span className="mt-0.5 w-4">{v.id === currentId ? <Check className="text-map-charcoal" /> : null}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">
                  <span className="font-mono font-semibold">{v.versionNumber}</span> · {v.title}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {APPROVAL[v.approvalStatus].label}
                  {i === 0 ? " · latest" : ""}
                </span>
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
