"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Flag, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { createMilestone, createTask, deleteMilestone, deleteTask, updateMilestone, updateTask, updateTaskStatus } from "@/actions/tasks";
import type { FormState } from "@/actions/form-state";
import type { MilestoneStatus, TaskStatus } from "@/generated/prisma/enums";
import { MILESTONE_STATUS, TASK_STATUS, enumKeys } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { cn, toDateInput } from "@/lib/utils";
import { useFormSubmit } from "@/lib/use-form-submit";

type Opt = { id: string; name: string };
type TaskDefaults = {
  id: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  milestoneId: string | null;
  status: TaskStatus;
  startDate: Date;
  dueDate: Date;
};

function TaskForm({
  action,
  people,
  milestones,
  defaults,
  submitLabel,
  onDone,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  people: Opt[];
  milestones: Opt[];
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
  const onSubmit = useFormSubmit(formAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Title" htmlFor="t-title" error={fe.title} className="sm:col-span-2">
        <Input id="t-title" name="title" defaultValue={defaults?.title} required autoFocus />
      </Field>
      <Field label="Description" htmlFor="t-desc" className="sm:col-span-2">
        <Textarea id="t-desc" name="description" rows={3} defaultValue={defaults?.description ?? ""} />
      </Field>
      <Field label="Assignee (person working on it)" htmlFor="t-assignee">
        <NativeSelect id="t-assignee" name="assigneeId" defaultValue={defaults?.assigneeId ?? ""}>
          <option value="">Unassigned</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Milestone" htmlFor="t-milestone">
        <NativeSelect id="t-milestone" name="milestoneId" defaultValue={defaults?.milestoneId ?? ""}>
          <option value="">No milestone</option>
          {milestones.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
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

export function TaskDialog({
  versionId,
  people,
  milestones,
  task,
}: {
  versionId: string;
  people: Opt[];
  milestones: Opt[];
  task?: TaskDefaults;
}) {
  const [open, setOpen] = useState(false);
  const action = task ? updateTask.bind(null, task.id) : createTask.bind(null, versionId);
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
          <DialogDescription>Tasks belong to this version and show on the timeline.</DialogDescription>
        </DialogHeader>
        {open ? (
          <TaskForm
            action={action}
            people={people}
            milestones={milestones}
            defaults={task}
            submitLabel={task ? "Save task" : "Create task"}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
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
