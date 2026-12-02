import { createElement } from "react";
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  CircleDashed,
  Clock,
  Code2,
  Database,
  FileText,
  FlaskConical,
  Folder,
  Globe2,
  Image,
  LayoutDashboard,
  Map,
  Presentation,
  ScrollText,
  Video,
  Wrench,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type {
  ApprovalStatus,
  CommentType,
  MilestoneStatus,
  ProjectStatus,
  Role,
  TaskStatus,
} from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/primitives";
import { APPROVAL, COMMENT_TYPE, MILESTONE_STATUS, PROJECT_STATUS, ROLE, TASK_STATUS } from "@/lib/labels";
import { cn } from "@/lib/utils";

/** Icons a category can use. The key is stored in Category.icon. */
export const CATEGORY_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  folder: { icon: Folder, label: "Folder" },
  dashboard: { icon: LayoutDashboard, label: "Dashboard" },
  globe: { icon: Globe2, label: "Globe" },
  map: { icon: Map, label: "Map" },
  paper: { icon: FileText, label: "Document" },
  scroll: { icon: ScrollText, label: "Abstract" },
  book: { icon: BookOpen, label: "Book" },
  chart: { icon: BarChart3, label: "Chart" },
  database: { icon: Database, label: "Dataset" },
  code: { icon: Code2, label: "Code" },
  flask: { icon: FlaskConical, label: "Lab" },
  presentation: { icon: Presentation, label: "Presentation" },
  image: { icon: Image, label: "Image" },
  video: { icon: Video, label: "Video" },
  wrench: { icon: Wrench, label: "Tool" },
};

export function categoryIcon(key: string | null | undefined): LucideIcon {
  return (key && CATEGORY_ICONS[key]?.icon) || Folder;
}

/** Renders a category's icon from its stored key. */
export function CategoryIcon({ icon, className }: { icon: string; className?: string }) {
  return createElement(categoryIcon(icon), { className, "aria-hidden": true });
}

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

export function CategoryBadge({ category, className }: { category: { label: string; icon: string }; className?: string }) {
  return (
    <Badge variant="muted" className={cn("text-map-charcoal", className)}>
      <CategoryIcon icon={category.icon} />
      {category.label}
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
