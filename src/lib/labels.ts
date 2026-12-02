import type {
  ApprovalStatus,
  CommentType,
  MilestoneStatus,
  ProjectCategory,
  ProjectStatus,
  Role,
  TaskStatus,
} from "@/generated/prisma/enums";

type Meta = { label: string; className: string };

/** High-contrast, colour + text status styles (never colour alone). */
export const APPROVAL: Record<ApprovalStatus, Meta> = {
  PENDING_REVIEW: { label: "Pending review", className: "border-sky-300 bg-sky-50 text-sky-900" },
  APPROVED: { label: "Approved", className: "border-emerald-300 bg-emerald-50 text-emerald-900" },
  CHANGES_REQUESTED: { label: "Changes requested", className: "border-red-300 bg-red-50 text-red-900" },
};

export const PROJECT_STATUS: Record<ProjectStatus, Meta> = {
  PLANNING: { label: "Planning", className: "border-slate-300 bg-slate-50 text-slate-800" },
  IN_DEVELOPMENT: { label: "In development", className: "border-indigo-300 bg-indigo-50 text-indigo-900" },
  IN_REVIEW: { label: "In review", className: "border-map-gold bg-map-gold-soft text-map-gold-deep" },
  LIVE: { label: "Live", className: "border-emerald-300 bg-emerald-50 text-emerald-900" },
  ARCHIVED: { label: "Archived", className: "border-stone-300 bg-stone-100 text-stone-600" },
};

export const CATEGORY: Record<ProjectCategory, { label: string; plural: string }> = {
  DASHBOARD: { label: "Dashboard", plural: "Dashboards" },
  GEOSPATIAL_TOOL: { label: "Geospatial tool", plural: "Geospatial tools" },
  RESEARCH_PAPER: { label: "Research paper", plural: "Research papers" },
  ABSTRACT: { label: "Abstract", plural: "Abstracts" },
};

export const TASK_STATUS: Record<TaskStatus, Meta & { bar: string }> = {
  TODO: { label: "To do", className: "border-slate-300 bg-slate-50 text-slate-800", bar: "bg-slate-400" },
  IN_PROGRESS: { label: "In progress", className: "border-sky-300 bg-sky-50 text-sky-900", bar: "bg-sky-600" },
  REVIEW: { label: "In review", className: "border-violet-300 bg-violet-50 text-violet-900", bar: "bg-violet-600" },
  DONE: { label: "Done", className: "border-emerald-300 bg-emerald-50 text-emerald-900", bar: "bg-emerald-600" },
};

export const MILESTONE_STATUS: Record<MilestoneStatus, Meta> = {
  PLANNED: { label: "Planned", className: "border-slate-300 bg-slate-50 text-slate-800" },
  IN_PROGRESS: { label: "In progress", className: "border-sky-300 bg-sky-50 text-sky-900" },
  COMPLETED: { label: "Completed", className: "border-emerald-300 bg-emerald-50 text-emerald-900" },
  AT_RISK: { label: "At risk", className: "border-red-300 bg-red-50 text-red-900" },
};

export const COMMENT_TYPE: Record<CommentType, Meta> = {
  COMMENT: { label: "Comment", className: "border-border bg-muted text-muted-foreground" },
  RECOMMENDATION: { label: "Recommendation", className: "border-map-gold bg-map-gold-soft text-map-gold-deep" },
  APPROVAL: { label: "Approved", className: "border-emerald-300 bg-emerald-50 text-emerald-900" },
  REVISION_REQUEST: { label: "Changes requested", className: "border-red-300 bg-red-50 text-red-900" },
};

export const ROLE: Record<Role, { label: string; description: string; className: string }> = {
  ADMIN: {
    label: "Admin",
    description: "Account owner: manages projects, versions, tasks, milestones and users.",
    className: "border-map-charcoal bg-map-charcoal text-white",
  },
  MEMBER: {
    label: "Full access",
    description: "Researchers & developers: see everything incl. task boards; update their own tasks.",
    className: "border-map-gold bg-map-gold-soft text-map-gold-deep",
  },
  REVIEWER: {
    label: "Senior reviewer",
    description: "Senior management: review, comment, recommend and approve versions.",
    className: "border-sky-300 bg-sky-50 text-sky-900",
  },
};

export const enumKeys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];
