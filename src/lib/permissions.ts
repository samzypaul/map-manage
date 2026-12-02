import type { Role } from "@/generated/prisma/enums";

export type Viewer = { id: string; role: Role; name: string; email: string };

/**
 * Role-based access control — single source of truth used by pages (to hide
 * UI) AND by server actions (to enforce). Never rely on hidden UI alone.
 *
 *  ADMIN     account owner: everything
 *  MEMBER    full-access researcher/developer: all views incl. task boards,
 *            comment, update status of tasks assigned to them
 *  REVIEWER  senior management: view, comment/recommend, approve or request
 *            changes. No access to internal task boards.
 */
export const can = {
  manageProjects: (v: Viewer) => v.role === "ADMIN",
  publishVersions: (v: Viewer) => v.role === "ADMIN",
  manageUsers: (v: Viewer) => v.role === "ADMIN",
  assignReviewers: (v: Viewer) => v.role === "ADMIN",

  comment: (v: Viewer) => !!v.id,
  decideApproval: (v: Viewer) => v.role === "ADMIN" || v.role === "REVIEWER",

  viewTasks: (v: Viewer) => v.role === "ADMIN" || v.role === "MEMBER",
  manageTasks: (v: Viewer) => v.role === "ADMIN",
  updateTaskStatus: (v: Viewer, task: { assigneeId: string | null }) =>
    v.role === "ADMIN" || (v.role === "MEMBER" && task.assigneeId === v.id),

  /** Comments written in Google Docs are managed in Google, not here. */
  deleteComment: (v: Viewer, c: { authorId: string | null; source?: "HUB" | "GOOGLE" }) =>
    c.source !== "GOOGLE" && (v.role === "ADMIN" || (!!c.authorId && c.authorId === v.id)),
};
