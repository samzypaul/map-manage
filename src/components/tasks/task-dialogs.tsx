"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Flag, Loader2, Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import {
  addCollaborator,
  createMilestone,
  createTask,
  deleteMilestone,
  deleteTask,
  removeCollaborator,
  updateMilestone,
  updateTask,
  updateTaskStatus,
} from "@/actions/tasks";
import type { FormState } from "@/actions/form-state";
import type { MilestoneStatus, TaskStatus } from "@/generated/prisma/enums";
import { MILESTONE_STATUS, TASK_STATUS, enumKeys } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Avatar, Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { cn, toDateInput } from "@/lib/utils";
import { useFormSubmit } from "@/lib/use-form-submit";

type Opt = { id: string; name: string };
/** A project version a task can be linked to, with its milestones (Tasks page). */
export type VersionOption = { id: string; label: string; milestones: Opt[] };
export type TaskDefaults = {
  id: string;
  title: string;
  description: string | null;
  versionId: string | null;
  assigneeId: string | null;
  collaboratorIds: string[];
  milestoneId: string | null;
  status: TaskStatus;
  startDate: Date;
  dueDate: Date;
};

function TaskForm({
  action,
  people,
  milestones,
  versionOptions,
  defaults,
  submitLabel,
  onDone,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  people: Opt[];
  /** Milestones of the fixed version (version task board) */
  milestones?: Opt[];
  /** Pick the project version (Tasks page). Omit on a version's own board. */
  versionOptions?: VersionOption[];
  defaults?: TaskDefaults;
  submitLabel: string;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const fe = state?.fieldErrors ?? {};
  const [{ today, inTwoWeeks }] = useState(() => ({
    today: toDateInput(new Date()),
    inTwoWeeks: toDateInput(new Date(Date.now() + 14 * 864e5)),
  }));
  const [versionId, setVersionId] = useState(defaults?.versionId ?? "");
  const [assigneeId, setAssigneeId] = useState(defaults?.assigneeId ?? "");
  const [collaborators, setCollaborators] = useState<string[]>(defaults?.collaboratorIds ?? []);
  const onSubmit = useFormSubmit(formAction);

  const milestoneOpts = versionOptions ? (versionOptions.find((v) => v.id === versionId)?.milestones ?? []) : (milestones ?? []);

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Title" htmlFor="t-title" error={fe.title} className="sm:col-span-2">
        <Input id="t-title" name="title" defaultValue={defaults?.title} required autoFocus />
      </Field>
      <Field label="Description" htmlFor="t-desc" className="sm:col-span-2">
        <Textarea id="t-desc" name="description" rows={3} defaultValue={defaults?.description ?? ""} />
      </Field>
      {versionOptions ? (
        <Field label="Project" htmlFor="t-version" className="sm:col-span-2" hint="Link the task to a project version, or keep it as a general team task.">
          <NativeSelect id="t-version" name="versionId" value={versionId} onChange={(e) => setVersionId(e.target.value)}>
            <option value="">General task (no project)</option>
            {versionOptions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      <Field label="Assignee (person responsible)" htmlFor="t-assignee">
        <NativeSelect
          id="t-assignee"
          name="assigneeId"
          value={assigneeId}
          onChange={(e) => {
            setAssigneeId(e.target.value);
            setCollaborators((c) => c.filter((id) => id !== e.target.value));
          }}
        >
          <option value="">Unassigned</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Milestone" htmlFor="t-milestone">
        <NativeSelect
          id="t-milestone"
          name="milestoneId"
          key={versionId}
          defaultValue={versionId === (defaults?.versionId ?? "") ? (defaults?.milestoneId ?? "") : ""}
          disabled={milestoneOpts.length === 0}
        >
          <option value="">{milestoneOpts.length ? "No milestone" : "No milestones available"}</option>
          {milestoneOpts.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium">Collaborators</legend>
        <p className="mb-2 text-xs text-muted-foreground">People helping on this task. They see it in My tasks and can update it.</p>
        <div className="grid max-h-40 gap-1.5 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">
          {people
            .filter((p) => p.id !== assigneeId)
            .map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-muted">
                <input
                  type="checkbox"
                  name="collaboratorIds"
                  value={p.id}
                  checked={collaborators.includes(p.id)}
                  onChange={(e) => setCollaborators((c) => (e.target.checked ? [...c, p.id] : c.filter((id) => id !== p.id)))}
                  className="size-4 accent-[var(--map-charcoal)]"
                />
                <span className="truncate">{p.name}</span>
              </label>
            ))}
        </div>
      </fieldset>
      <Field label="Start date" htmlFor="t-start" error={fe.startDate}>
        <Input id="t-start" type="date" name="startDate" defaultValue={defaults ? toDateInput(defaults.startDate) : today} required />
      </Field>
      <Field label="Due date" htmlFor="t-due" error={fe.dueDate}>
        <Input id="t-due" type="date" name="dueDate" defaultValue={defaults ? toDateInput(defaults.dueDate) : inTwoWeeks} required />
      </Field>
      <Field label="Status" htmlFor="t-status">
        <NativeSelect id="t-status" name="status" defaultValue={defaults?.status ?? "TODO"}>
          {enumKeys(TASK_STATUS).map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS[s].label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {state?.error && !state.fieldErrors ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * New or edit task dialog. Pass `versionId` on a version's task board, or
 * `versionOptions` on the Tasks page so people can pick a project (or none).
 */
export function TaskDialog({
  versionId = null,
  versionOptions,
  people,
  milestones,
  task,
}: {
  versionId?: string | null;
  versionOptions?: VersionOption[];
  people: Opt[];
  milestones?: Opt[];
  task?: TaskDefaults;
}) {
  const [open, setOpen] = useState(false);
  const action = task ? updateTask.bind(null, task.id) : createTask.bind(null, versionOptions ? null : versionId);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {task ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${task.title}`}>
            <Pencil />
          </Button>
        ) : (
          <Button size="sm">
            <Plus /> New task
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription>
            {versionOptions
              ? "Assign it to someone, invite collaborators, and optionally link it to a project."
              : "Tasks belong to this version and show on the timeline."}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <TaskForm
            action={action}
            people={people}
            milestones={milestones}
            versionOptions={versionOptions}
            defaults={task}
            submitLabel={task ? "Save task" : "Create task"}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Collaborator avatars for a task, with an "Invite" dialog to add or remove
 * people. `canEdit` controls who may change the list.
 */
export function TaskCollaborators({
  taskId,
  taskTitle,
  assigneeId,
  collaborators,
  people,
  canEdit,
  viewerId,
  canAddUsers,
}: {
  taskId: string;
  taskTitle: string;
  assigneeId: string | null;
  collaborators: Opt[];
  people: Opt[];
  canEdit: boolean;
  viewerId: string;
  canAddUsers: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const available = people.filter((p) => p.id !== assigneeId && !collaborators.some((c) => c.id === p.id));

  function run(fn: () => Promise<FormState>) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (res?.error) setError(res.error);
      else setPick("");
    });
  }

  return (
    <div className="flex items-center gap-1.5">
      {collaborators.length ? (
        <div className="flex -space-x-1.5" title={collaborators.map((c) => c.name).join(", ")}>
          {collaborators.slice(0, 4).map((c) => (
            <Avatar key={c.id} name={c.name} className="size-6 text-[10px] ring-2 ring-card" />
          ))}
          {collaborators.length > 4 ? (
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-medium ring-2 ring-card">
              +{collaborators.length - 4}
            </span>
          ) : null}
        </div>
      ) : null}
      {canEdit || collaborators.some((c) => c.id === viewerId) ? (
        <Dialog
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            setError(null);
          }}
        >
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Collaborators on ${taskTitle}`} title="Invite collaborators" className="text-muted-foreground">
              <UserPlus />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Collaborators</DialogTitle>
              <DialogDescription>People working on “{taskTitle}” alongside the assignee.</DialogDescription>
            </DialogHeader>
            {canEdit ? (
              <div className="flex gap-2">
                <NativeSelect aria-label="Person to invite" value={pick} onChange={(e) => setPick(e.target.value)} className="flex-1">
                  <option value="">{available.length ? "Choose a person…" : "Everyone is already on this task"}</option>
                  {available.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </NativeSelect>
                <Button disabled={!pick || pending} onClick={() => run(() => addCollaborator(taskId, pick))}>
                  {pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Invite
                </Button>
              </div>
            ) : null}
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <ul className="divide-y rounded-md border">
              {collaborators.length === 0 ? <li className="px-3 py-2.5 text-sm text-muted-foreground">No collaborators yet.</li> : null}
              {collaborators.map((c) => (
                <li key={c.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <Avatar name={c.name} className="size-6 text-[10px]" />
                  <span className="flex-1 truncate">
                    {c.name}
                    {c.id === viewerId ? <span className="text-muted-foreground"> (you)</span> : null}
                  </span>
                  {canEdit || c.id === viewerId ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={c.id === viewerId ? "Leave this task" : `Remove ${c.name}`}
                      title={c.id === viewerId ? "Leave this task" : "Remove"}
                      disabled={pending}
                      onClick={() => run(() => removeCollaborator(taskId, c.id))}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X />
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            {canAddUsers ? (
              <p className="text-xs text-muted-foreground">
                Someone new? Add them in{" "}
                <Link href="/admin/users" className="underline decoration-map-gold underline-offset-2">
                  Users &amp; roles
                </Link>{" "}
                first, then invite them here.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Someone new? Ask an admin to add them to the hub first.</p>
            )}
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

function MilestoneForm({
  action,
  defaults,
  onDone,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  defaults?: { title: string; description: string | null; targetDate: Date; status: MilestoneStatus };
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const fe = state?.fieldErrors ?? {};
  const [inAMonth] = useState(() => toDateInput(new Date(Date.now() + 30 * 864e5)));
  const onSubmit = useFormSubmit(formAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Milestone" htmlFor="m-title" error={fe.title} className="sm:col-span-2">
        <Input id="m-title" name="title" defaultValue={defaults?.title} placeholder="e.g. Partner preview & public launch" required autoFocus />
      </Field>
      <Field label="Description" htmlFor="m-desc" className="sm:col-span-2">
        <Textarea id="m-desc" name="description" rows={2} defaultValue={defaults?.description ?? ""} />
      </Field>
      <Field label="Target date" htmlFor="m-date" error={fe.targetDate}>
        <Input id="m-date" type="date" name="targetDate" defaultValue={defaults ? toDateInput(defaults.targetDate) : inAMonth} required />
      </Field>
      <Field label="Status" htmlFor="m-status">
        <NativeSelect id="m-status" name="status" defaultValue={defaults?.status ?? "PLANNED"}>
          {enumKeys(MILESTONE_STATUS).map((s) => (
            <option key={s} value={s}>
              {MILESTONE_STATUS[s].label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {state?.error && !state.fieldErrors ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          {defaults ? "Save milestone" : "Add milestone"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function MilestoneDialog({
  versionId,
  milestone,
}: {
  versionId: string;
  milestone?: { id: string; title: string; description: string | null; targetDate: Date; status: MilestoneStatus };
}) {
  const [open, setOpen] = useState(false);
  const action = milestone ? updateMilestone.bind(null, milestone.id) : createMilestone.bind(null, versionId);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {milestone ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Edit milestone ${milestone.title}`}>
            <Pencil />
          </Button>
        ) : (
          <Button size="sm" variant="outline">
            <Flag /> New milestone
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{milestone ? "Edit milestone" : "New milestone"}</DialogTitle>
          <DialogDescription>Milestones group tasks and appear as markers on the timeline.</DialogDescription>
        </DialogHeader>
        {open ? <MilestoneForm action={action} defaults={milestone} onDone={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

export function TaskStatusSelect({ taskId, status, disabled }: { taskId: string; status: TaskStatus; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useState(status);
  const [prevStatus, setPrevStatus] = useState(status);
  const [error, setError] = useState<string | null>(null);
  if (status !== prevStatus) {
    // server data changed (e.g. after revalidation) → follow it
    setPrevStatus(status);
    setValue(status);
  }
  return (
    <div className="flex items-center gap-1.5">
      <NativeSelect
        aria-label="Task status"
        value={value}
        disabled={disabled || pending}
        onChange={(e) => {
          const next = e.target.value as TaskStatus;
          const prev = value;
          setValue(next);
          setError(null);
          start(async () => {
            try {
              const res = await updateTaskStatus(taskId, next);
              if (res?.error) throw new Error(res.error);
            } catch (err) {
              setValue(prev);
              setError((err as Error).message || "Couldn’t update status.");
            }
          });
        }}
        className={cn("h-8 w-36 text-xs font-medium", TASK_STATUS[value].className)}
      >
        {enumKeys(TASK_STATUS).map((s) => (
          <option key={s} value={s}>
            {TASK_STATUS[s].label}
          </option>
        ))}
      </NativeSelect>
      {pending ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" /> : null}
      {error ? <span className="text-xs text-destructive" role="alert">{error}</span> : null}
    </div>
  );
}

export function DeleteButton({ kind, id, label }: { kind: "task" | "milestone"; id: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Delete ${label}`}
      disabled={pending}
      onClick={() => {
        const msg = kind === "milestone" ? `Delete milestone “${label}”? Its tasks will be kept but unlinked.` : `Delete task “${label}”?`;
        if (confirm(msg)) start(async () => void (kind === "task" ? await deleteTask(id) : await deleteMilestone(id)));
      }}
      className="text-muted-foreground hover:text-destructive"
    >
      {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
    </Button>
  );
}
