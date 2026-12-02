import type { Role } from "@/generated/prisma/enums";

export type Viewer = { id: string; role: Role; name: string; email: string };

/**
 * Role-based access control — single source of truth used by pages (to hide
 * UI) AND by server actions (to enforce). Never rely on hidden UI alone.
 *
 *  ADMIN     account owner: everything
 *  MEMBER    full access researcher/developer: all views incl. task boards,
 *            comment, create tasks, edit tasks they're on, add categories
 *  REVIEWER  senior management: view, comment/recommend, approve or request
 *            changes. No access to internal task boards.
 */
type TaskPeople = { assigneeId: string | null; creatorId?: string; collaboratorIds?: string[] };
const isOnTask = (v: Viewer, t: TaskPeople) =>
  t.assigneeId === v.id || t.creatorId === v.id || (t.collaboratorIds ?? []).includes(v.id);

export const can = {
  manageProjects: (v: Viewer) => v.role === "ADMIN",
  publishVersions: (v: Viewer) => v.role === "ADMIN",
  manageUsers: (v: Viewer) => v.role === "ADMIN",
  assignReviewers: (v: Viewer) => v.role === "ADMIN",

  comment: (v: Viewer) => !!v.id,
  decideApproval: (v: Viewer) => v.role === "ADMIN" || v.role === "REVIEWER",

  /** Admins and members (researchers/developers) can add, rename and delete categories. */
  manageCategories: (v: Viewer) => v.role === "ADMIN" || v.role === "MEMBER",

  viewTasks: (v: Viewer) => v.role === "ADMIN" || v.role === "MEMBER",
  /** Create tasks and milestones. */
  manageTasks: (v: Viewer) => v.role === "ADMIN" || v.role === "MEMBER",
  /** Edit a task's details and collaborators: admins, its creator, assignee or a collaborator. */
  editTask: (v: Viewer, task: TaskPeople) => v.role === "ADMIN" || (v.role === "MEMBER" && isOnTask(v, task)),
  /** Delete a task: admins or whoever created it. */
  deleteTask: (v: Viewer, task: { creatorId: string }) => v.role === "ADMIN" || task.creatorId === v.id,
  updateTaskStatus: (v: Viewer, task: TaskPeople) => v.role === "ADMIN" || (v.role === "MEMBER" && isOnTask(v, task)),

  /** Comments written in Google Docs are managed in Google, not here. */
  deleteComment: (v: Viewer, c: { authorId: string | null; source?: "HUB" | "GOOGLE" }) =>
    c.source !== "GOOGLE" && (v.role === "ADMIN" || (!!c.authorId && c.authorId === v.id)),
};
