"use client";

import { useActionState, useRef, useState } from "react";
import { KeyRound, Loader2, Pencil, Save } from "lucide-react";
import { changeOwnPassword, updateUserProfile } from "@/actions/users";
import type { FormState } from "@/actions/form-state";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/primitives";
import { PasswordInput } from "@/components/ui/password-input";
import { PASSWORD_HINT, PASSWORD_MIN } from "@/lib/password";
import { useFormSubmit } from "@/lib/use-form-submit";

export type EditableUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  jobTitle: string | null;
};

function FormStatus({ state }: { state: FormState }) {
  if (state?.message) return <span className="text-sm text-emerald-800">{state.message}</span>;
  if (state?.error && !state.fieldErrors) return <span className="text-sm text-destructive">{state.error}</span>;
  return null;
}

/**
 * Name, username, email and job title. With `adminMode`, also shows an
 * optional "New password" field so an admin can reset the password.
 */
export function ProfileForm({
  user,
  adminMode = false,
  onSaved,
}: {
  user: EditableUser;
  adminMode?: boolean;
  onSaved?: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await updateUserProfile(user.id, prev, fd);
    if (res?.ok) {
      const pw = formRef.current?.elements.namedItem("newPassword");
      if (pw instanceof HTMLInputElement) pw.value = "";
      onSaved?.();
    }
    return res;
  }, undefined);
  const onSubmit = useFormSubmit(action);
  const fe = state?.fieldErrors ?? {};
  const p = adminMode ? `edit-${user.id}-` : "me-";

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
      <Field label="Full name" htmlFor={`${p}name`} error={fe.name}>
        <Input id={`${p}name`} name="name" defaultValue={user.name} required />
      </Field>
      <Field label="Username" htmlFor={`${p}username`} error={fe.username} hint="Letters, numbers, dots or underscores.">
        <Input id={`${p}username`} name="username" defaultValue={user.username} required autoCapitalize="none" spellCheck={false} />
      </Field>
      <Field label="Work email" htmlFor={`${p}email`} error={fe.email}>
        <Input id={`${p}email`} name="email" type="email" defaultValue={user.email} required />
      </Field>
      <Field label="Job title" htmlFor={`${p}jobTitle`} error={fe.jobTitle}>
        <Input id={`${p}jobTitle`} name="jobTitle" defaultValue={user.jobTitle ?? ""} />
      </Field>
      {adminMode ? (
        <Field
          label="New password"
          htmlFor={`${p}newPassword`}
          error={fe.newPassword}
          hint={`Leave blank to keep the current password. ${PASSWORD_HINT}`}
          className="md:col-span-2"
        >
          <PasswordInput id={`${p}newPassword`} name="newPassword" minLength={PASSWORD_MIN} autoComplete="new-password" />
        </Field>
      ) : null}
      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />} Save changes
        </Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

/** Change your own password. Needs the current password. */
export function ChangePasswordForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await changeOwnPassword(prev, fd);
    if (res?.ok) formRef.current?.reset();
    return res;
  }, undefined);
  const onSubmit = useFormSubmit(action);
  const fe = state?.fieldErrors ?? {};

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4 md:grid-cols-3">
      <Field label="Current password" htmlFor="currentPassword" error={fe.currentPassword}>
        <PasswordInput id="currentPassword" name="currentPassword" autoComplete="current-password" required />
      </Field>
      <Field label="New password" htmlFor="newPassword" error={fe.newPassword} hint={PASSWORD_HINT}>
        <PasswordInput id="newPassword" name="newPassword" autoComplete="new-password" minLength={PASSWORD_MIN} required />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword" error={fe.confirmPassword}>
        <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" required />
      </Field>
      <div className="flex flex-wrap items-center gap-3 md:col-span-3">
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <KeyRound />} Change password
        </Button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

/** Admin: pencil button that opens the profile form for any user. */
export function EditUserButton({ user }: { user: EditableUser }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${user.name}`} title={`Edit ${user.name}`} className="text-muted-foreground">
          <Pencil />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit {user.name}</DialogTitle>
          <DialogDescription>Update profile details or set a new password.</DialogDescription>
        </DialogHeader>
        <ProfileForm user={user} adminMode />
      </DialogContent>
    </Dialog>
  );
}
