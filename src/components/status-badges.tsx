import {
  CheckCircle2,
  CircleDashed,
  Clock,
  FileText,
  Globe2,
  LayoutDashboard,
  ScrollText,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type {
  ApprovalStatus,
  CommentType,
  MilestoneStatus,
  ProjectCategory,
  ProjectStatus,
  Role,
  TaskStatus,
} from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/primitives";
import { APPROVAL, CATEGORY, COMMENT_TYPE, MILESTONE_STATUS, PROJECT_STATUS, ROLE, TASK_STATUS } from "@/lib/labels";
import { cn } from "@/lib/utils";

export const CATEGORY_ICON: Record<ProjectCategory, LucideIcon> = {
  DASHBOARD: LayoutDashboard,
  GEOSPATIAL_TOOL: Globe2,
  RESEARCH_PAPER: FileText,
  ABSTRACT: ScrollText,
};

const APPROVAL_ICON: Record<ApprovalStatus, LucideIcon> = {
  PENDING_REVIEW: Clock,
  APPROVED: CheckCircle2,
  CHANGES_REQUESTED: XCircle,
};

export function ApprovalBadge({ status, className }: { status: ApprovalStatus; className?: string }) {
  const Icon = APPROVAL_ICON[status];
  return (
    <Badge className={cn(APPROVAL[status].className, className)}>
      <Icon aria-hidden />
      {APPROVAL[status].label}
    </Badge>
  );
}

export function ProjectStatusBadge({ status, className }: { status: ProjectStatus; className?: string }) {
  return (
    <Badge className={cn(PROJECT_STATUS[status].className, className)}>
      {status === "LIVE" ? <span className="size-1.5 rounded-full bg-emerald-600" aria-hidden /> : null}
      {PROJECT_STATUS[status].label}
    </Badge>
  );
}

export function CategoryBadge({ category, className }: { category: ProjectCategory; className?: string }) {
  const Icon = CATEGORY_ICON[category];
  return (
    <Badge variant="muted" className={cn("text-map-charcoal", className)}>
      <Icon aria-hidden />
      {CATEGORY[category].label}
    </Badge>
  );
}

export function TaskStatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  return <Badge className={cn(TASK_STATUS[status].className, className)}>{TASK_STATUS[status].label}</Badge>;
}

export function MilestoneStatusBadge({ status, className }: { status: MilestoneStatus; className?: string }) {
  return (
    <Badge className={cn(MILESTONE_STATUS[status].className, className)}>
      {status === "IN_PROGRESS" ? <CircleDashed aria-hidden /> : null}
      {MILESTONE_STATUS[status].label}
    </Badge>
  );
}

export function CommentTypeBadge({ type, className }: { type: CommentType; className?: string }) {
  return <Badge className={cn(COMMENT_TYPE[type].className, className)}>{COMMENT_TYPE[type].label}</Badge>;
}

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return <Badge className={cn(ROLE[role].className, className)}>{ROLE[role].label}</Badge>;
}
