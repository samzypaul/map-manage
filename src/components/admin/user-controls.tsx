"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Loader2, Trash2, UserPlus } from "lucide-react";
import { createUser, deleteUser, setUserActive, setUserRole } from "@/actions/users";
import type { FormState } from "@/actions/form-state";
import type { Role } from "@/generated/prisma/enums";
import { ROLE, enumKeys } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, NativeSelect } from "@/components/ui/primitives";
import { PasswordInput } from "@/components/ui/password-input";
import { PASSWORD_HINT, PASSWORD_MIN } from "@/lib/password";
import { useFormSubmit } from "@/lib/use-form-submit";

export function RoleSelect({ userId, role }: { userId: string; role: Role }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useState(role);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2">
      <NativeSelect
        aria-label="Role"
        value={value}
        disabled={pending}
        className="h-8 w-44 text-xs"
        onChange={(e) => {
          const next = e.target.value as Role;
          const prev = value;
          setValue(next);
          setError(null);
          start(async () => {
            const res = await setUserRole(userId, next);
            if (res?.error) {
              setValue(prev);
              setError(res.error);
            }
          });
        }}
      >
        {enumKeys(ROLE).map((r) => (
          <option key={r} value={r}>
            {ROLE[r].label}
          </option>
        ))}
      </NativeSelect>
      {pending ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" /> : null}
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </div>
  );
}

export function ActiveToggle({ userId, isActive, isSelf }: { userId: string; isActive: boolean; isSelf: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant={isActive ? "outline" : "secondary"}
        disabled={pending || isSelf}
        onClick={() =>
          start(async () => {
            const res = await setUserActive(userId, !isActive);
            setError(res?.error ?? null);
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" /> : null}
        {isActive ? "Deactivate" : "Reactivate"}
      </Button>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </div>
  );
}

export function DeleteUserButton({
  userId,
  name,
  isSelf,
  ownedProjects,
  hasReviewHistory,
}: {
  userId: string;
  name: string;
  isSelf: boolean;
  ownedProjects: number;
  hasReviewHistory: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const blocked = isSelf || hasReviewHistory;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete ${name}`}
          title={isSelf ? "You can’t delete your own account" : `Delete ${name}`}
          disabled={isSelf}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>
            {hasReviewHistory
              ? "This person has review comments or sign off decisions. Those are part of the audit trail, so the account can’t be deleted. Deactivate it instead to block sign in."
              : "This permanently removes the account. It can’t be undone."}
          </DialogDescription>
        </DialogHeader>
        {!blocked ? (
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {ownedProjects > 0 ? (
              <li>
                {ownedProjects} project{ownedProjects === 1 ? "" : "s"} they own will be transferred to you.
              </li>
            ) : null}
            <li>Tasks assigned to them become unassigned.</li>
            <li>They are removed as a project lead and from any review requests.</li>
          </ul>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          {!blocked ? (
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await deleteUser(userId);
                  if (res?.error) setError(res.error);
                  else setOpen(false);
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : <Trash2 />} Delete account
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AddUserForm() {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await createUser(prev, fd);
    if (res?.ok) ref.current?.reset();
    return res;
  }, undefined);
  const onSubmit = useFormSubmit(action);
  const fe = state?.fieldErrors ?? {};
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:items-end">
      <Field label="Full name" htmlFor="u-name" error={fe.name}>
        <Input id="u-name" name="name" required />
      </Field>
      <Field label="Work email" htmlFor="u-email" error={fe.email}>
        <Input id="u-email" name="email" type="email" required />
      </Field>
      <Field label="Username" htmlFor="u-username" error={fe.username}>
        <Input id="u-username" name="username" required autoCapitalize="none" spellCheck={false} placeholder="jsmith" />
      </Field>
      <Field label="Job title" htmlFor="u-title">
        <Input id="u-title" name="jobTitle" />
      </Field>
      <Field label="Role" htmlFor="u-role">
        <NativeSelect id="u-role" name="role" defaultValue="REVIEWER">
          {enumKeys(ROLE).map((r) => (
            <option key={r} value={r}>
              {ROLE[r].label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Temporary password" htmlFor="u-pw" error={fe.password} hint={PASSWORD_HINT}>
        <PasswordInput id="u-pw" name="password" minLength={PASSWORD_MIN} required autoComplete="new-password" />
      </Field>
      <div className="flex items-center gap-3 md:col-span-2 xl:col-span-3">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Add user
        </Button>
        {state?.message ? <span className="text-sm text-emerald-800">{state.message}</span> : null}
        {state?.error && !state.fieldErrors ? <span className="text-sm text-destructive">{state.error}</span> : null}
      </div>
    </form>
  );
}
